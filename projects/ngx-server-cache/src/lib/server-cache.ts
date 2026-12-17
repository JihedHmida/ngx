import type { AngularNodeAppEngine } from '@angular/ssr/node';
import { writeResponseToNodeResponse } from '@angular/ssr/node';
import { timingSafeEqual } from 'node:crypto';
import type { Express, RequestHandler } from 'express';
import { InMemoryPageCacheStore } from './in-memory-page-cache-store';
import { CachedPage, MaintenanceState, PageCacheStore, ServerCacheOptions, WarmResult } from './server-cache.models';

const ADMIN_TOKEN_HEADER = 'x-admin-token';
const CACHE_REFRESH_HEADER = 'x-cache-refresh';
const MAINTENANCE_PREVIEW_COOKIE = 'ngx_maintenance_preview';
const MAINTENANCE_PREVIEW_QUERY = 'maintenance-preview';
const HEADERS_NOT_STORED = /^(content-length|content-encoding|transfer-encoding|set-cookie)$/i;
const DEFAULT_MAINTENANCE_PAGE =
  '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex">' +
  '<title>Maintenance</title></head><body style="font-family:sans-serif;text-align:center;padding:4rem">' +
  '<h1>We will be back soon</h1><p>The site is under maintenance.</p></body></html>';

const DEFAULT_UNAVAILABLE_PAGE =
  '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex">' +
  '<title>Temporarily unavailable</title></head><body style="font-family:sans-serif;text-align:center;padding:4rem">' +
  '<h1>We will be back soon</h1><p>The site is temporarily unavailable. Please try again in a moment.</p></body></html>';

function tokensMatch(expectedToken: string, receivedToken: string | undefined): boolean {
  if (!expectedToken || !receivedToken) return false;
  const expectedBytes = Buffer.from(expectedToken);
  const receivedBytes = Buffer.from(receivedToken);
  return expectedBytes.length === receivedBytes.length && timingSafeEqual(expectedBytes, receivedBytes);
}

function readCookie(cookieHeader: string | undefined, cookieName: string): string | undefined {
  return cookieHeader
    ?.split(';')
    .map((part) => part.trim().split('='))
    .find(([name]) => name === cookieName)?.[1];
}

export class ServerCache {
  private readonly store: PageCacheStore;
  private readonly timeToLiveMilliseconds: number;
  private cacheablePaths: Set<string>;
  private maintenance: MaintenanceState;

  constructor(private readonly options: ServerCacheOptions) {
    if (!options.adminToken) console.warn('[ServerCache] adminToken is empty: admin routes and cache refresh are disabled');
    this.store = options.store ?? new InMemoryPageCacheStore(options.maxCachedPages);
    this.timeToLiveMilliseconds = options.cacheTimeToLiveSeconds * 1000;
    this.cacheablePaths = new Set(options.initialCacheablePaths ?? []);
    this.maintenance = { isEnabled: false, retryAfterSeconds: 3600, ...options.initialMaintenance };
  }

  /** Admin routes, all protected by the `x-admin-token` header. Call before body-less static handlers. */
  registerAdminRoutes(app: Express, jsonBodyParser: RequestHandler): void {
    app.set('trust proxy', true);
    const requireAdmin: RequestHandler = (request, response, next) =>
      tokensMatch(this.options.adminToken, request.get(ADMIN_TOKEN_HEADER)) ? next() : void response.sendStatus(403);

    app.get('/__cache/status', requireAdmin, async (_request, response) => {
      response.json({
        cachedPaths: await this.store.listPaths(),
        cacheablePaths: [...this.cacheablePaths],
        maintenance: { isEnabled: this.maintenance.isEnabled, retryAfterSeconds: this.maintenance.retryAfterSeconds },
      });
    });

    app.post('/__cache/purge', requireAdmin, jsonBodyParser, async (request, response) => {
      const paths: string[] | undefined = request.body?.paths;
      if (paths?.length) await Promise.all(paths.map((path) => this.store.delete(path)));
      else await this.store.clear();
      response.sendStatus(204);
    });

    app.post('/__cache/warm', requireAdmin, jsonBodyParser, async (request, response) => {
      const paths: string[] = request.body?.paths ?? [...this.cacheablePaths];
      this.cacheablePaths = new Set(paths);
      const origin = this.options.internalOrigin ?? `${request.protocol}://${request.get('host')}`;
      response.json(await this.warm(origin, paths));
    });

    app.put('/__cache/maintenance', requireAdmin, jsonBodyParser, (request, response) => {
      this.setMaintenance(request.body ?? {});
      response.sendStatus(204);
    });
  }

  /** Replaces the maintenance state. Called by the admin route and by servers that read the state from their own backend. */
  setMaintenance(state: Partial<MaintenanceState>): void {
    this.maintenance = {
      isEnabled: Boolean(state.isEnabled),
      retryAfterSeconds: Number(state.retryAfterSeconds) > 0 ? Number(state.retryAfterSeconds) : 3600,
      previewBypassToken: state.previewBypassToken || undefined,
      pageHtml: state.pageHtml || undefined,
    };
  }

  /** Handles every page request: maintenance first, then cache, then the Angular render. */
  createRenderHandler(angularApp: AngularNodeAppEngine): RequestHandler {
    return async (request, response, next) => {
      try {
        if (this.maintenance.isEnabled && !this.hasMaintenanceBypass(request, response)) {
          response
            .status(503)
            .set({ 'Retry-After': String(this.maintenance.retryAfterSeconds), 'Cache-Control': 'no-store' })
            .type('html')
            .send(this.maintenance.pageHtml ?? DEFAULT_MAINTENANCE_PAGE);
          return;
        }

        const path = request.path;
        const isCacheable = this.timeToLiveMilliseconds > 0 && request.method === 'GET' && this.cacheablePaths.has(path);
        const isRefreshRequest = tokensMatch(this.options.adminToken, request.get(CACHE_REFRESH_HEADER));
        const cachedPage = isCacheable && !isRefreshRequest ? await this.store.get(path) : undefined;

        if (cachedPage && Date.now() - cachedPage.cachedAtTimestamp < this.timeToLiveMilliseconds) {
          response.status(cachedPage.statusCode).set(Object.fromEntries(cachedPage.headers)).set('x-page-cache', 'HIT').send(cachedPage.body);
          return;
        }

        let renderedResponse: Response | null;
        try {
          renderedResponse = await angularApp.handle(request);
        } catch (error) {
          console.error('[ServerCache] render failed', error);
          return this.sendUnavailable(response, isRefreshRequest ? undefined : cachedPage);
        }
        if (!renderedResponse) return next();
        if (renderedResponse.status >= 500) {
          console.error(`[ServerCache] render answered ${renderedResponse.status} for ${path}`);
          return this.sendUnavailable(response, isRefreshRequest ? undefined : cachedPage);
        }
        if (!isCacheable || renderedResponse.status !== 200) return writeResponseToNodeResponse(renderedResponse, response);

        const body = await renderedResponse.text();
        const headers = [...renderedResponse.headers].filter(([name]) => !HEADERS_NOT_STORED.test(name));
        await this.store.set(path, { cachedAtTimestamp: Date.now(), statusCode: renderedResponse.status, headers, body });
        response.status(renderedResponse.status).set(Object.fromEntries(headers)).set('x-page-cache', 'MISS').send(body);
      } catch (error) {
        next(error);
      }
    };
  }

  /** A failed render never reaches the visitor as a raw error: an older copy of the page if we have one, else the unavailable page. */
  private sendUnavailable(response: Parameters<RequestHandler>[1], olderCopy: CachedPage | undefined): void {
    if (olderCopy) {
      response.status(olderCopy.statusCode).set(Object.fromEntries(olderCopy.headers)).set('x-page-cache', 'STALE').send(olderCopy.body);
      return;
    }
    response
      .status(503)
      .set({ 'Retry-After': String(this.options.unavailableRetryAfterSeconds ?? 30), 'Cache-Control': 'no-store' })
      .type('html')
      .send(this.options.unavailablePageHtml ?? DEFAULT_UNAVAILABLE_PAGE);
  }

  private hasMaintenanceBypass(request: Parameters<RequestHandler>[0], response: Parameters<RequestHandler>[1]): boolean {
    const bypassToken = this.maintenance.previewBypassToken;
    if (!bypassToken) return false;
    const queryToken = request.query[MAINTENANCE_PREVIEW_QUERY];
    if (typeof queryToken === 'string' && tokensMatch(bypassToken, queryToken)) {
      response.cookie(MAINTENANCE_PREVIEW_COOKIE, queryToken, { httpOnly: true, sameSite: 'lax', secure: request.secure });
      return true;
    }
    return tokensMatch(bypassToken, readCookie(request.get('cookie'), MAINTENANCE_PREVIEW_COOKIE));
  }

  private async warm(origin: string, paths: string[]): Promise<WarmResult[]> {
    const results: WarmResult[] = [];
    for (const path of paths) {
      try {
        const response = await fetch(origin + path, { headers: { [CACHE_REFRESH_HEADER]: this.options.adminToken } });
        results.push({ path, statusCode: response.status });
      } catch {
        results.push({ path, statusCode: 0 });
      }
    }
    return results;
  }
}
