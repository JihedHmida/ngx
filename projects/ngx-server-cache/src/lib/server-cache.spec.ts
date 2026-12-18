// @vitest-environment node
import type { AngularNodeAppEngine } from '@angular/ssr/node';
import express from 'express';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { ServerCache } from './server-cache';

const ADMIN_TOKEN = 'test-admin-token';

describe('ServerCache', () => {
  let server: Server;
  let baseUrl: string;
  let renderCount: number;

  beforeEach(async () => {
    renderCount = 0;
    const fakeAngularApp = {
      handle: async () => new Response(`<html>render ${++renderCount}</html>`, { headers: { 'content-type': 'text/html' } }),
    } as unknown as AngularNodeAppEngine;
    const serverCache = new ServerCache({ adminToken: ADMIN_TOKEN, cacheTimeToLiveSeconds: 60, initialCacheablePaths: ['/'] });
    const app = express();
    serverCache.registerAdminRoutes(app, express.json());
    app.use(serverCache.createRenderHandler(fakeAngularApp));
    await new Promise<void>((resolve) => (server = app.listen(0, () => resolve())));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterEach(() => new Promise<void>((resolve) => server.close(() => resolve())));

  const admin = (path: string, method: string, body?: unknown) =>
    fetch(baseUrl + path, {
      method,
      headers: { 'x-admin-token': ADMIN_TOKEN, 'content-type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });

  it('rejects admin calls without the token', async () => {
    expect((await fetch(`${baseUrl}/__cache/purge`, { method: 'POST' })).status).toBe(403);
  });

  it('serves the second request from cache until purged', async () => {
    expect((await fetch(baseUrl)).headers.get('x-page-cache')).toBe('MISS');
    expect((await fetch(baseUrl)).headers.get('x-page-cache')).toBe('HIT');
    expect((await admin('/__cache/purge', 'POST')).status).toBe(204);
    expect((await fetch(baseUrl)).headers.get('x-page-cache')).toBe('MISS');
  });

  it('does not cache paths that are not listed', async () => {
    await fetch(`${baseUrl}/other`);
    await fetch(`${baseUrl}/other`);
    expect(renderCount).toBe(2);
  });

  it('warms the pages it is given', async () => {
    const results = await (await admin('/__cache/warm', 'POST', { paths: ['/about'] })).json();
    expect(results).toEqual([{ path: '/about', statusCode: 200 }]);
    expect((await fetch(`${baseUrl}/about`)).headers.get('x-page-cache')).toBe('HIT');
  });

  it('answers 503 in maintenance mode and lets the preview token through', async () => {
    await admin('/__cache/maintenance', 'PUT', { isEnabled: true, retryAfterSeconds: 120, previewBypassToken: 'secret' });
    const blocked = await fetch(baseUrl);
    expect(blocked.status).toBe(503);
    expect(blocked.headers.get('retry-after')).toBe('120');
    const preview = await fetch(`${baseUrl}/?maintenance-preview=secret`);
    expect(preview.status).toBe(200);
    expect(preview.headers.get('set-cookie')).toBeNull();
    expect((await fetch(baseUrl, { headers: { cookie: 'ngx_maintenance_preview=secret' } })).status).toBe(503);
  });

  it('can have its maintenance state set by the server itself, without the admin route', async () => {
    const serverCache = new ServerCache({ adminToken: ADMIN_TOKEN, cacheTimeToLiveSeconds: 60 });
    const app = express();
    app.use(serverCache.createRenderHandler({ handle: async () => new Response('<html>ok</html>') } as unknown as AngularNodeAppEngine));
    const localServer = await new Promise<Server>((resolve) => { const started = app.listen(0, () => resolve(started)); });
    const localUrl = `http://127.0.0.1:${(localServer.address() as AddressInfo).port}`;
    expect((await fetch(localUrl)).status).toBe(200);
    serverCache.setMaintenance({ isEnabled: true });
    expect((await fetch(localUrl)).status).toBe(503);
    serverCache.setMaintenance({ isEnabled: false });
    expect((await fetch(localUrl)).status).toBe(200);
    await new Promise<void>((resolve) => localServer.close(() => resolve()));
  });

  describe('when the render fails', () => {
    let failingServer: Server;
    let failingUrl: string;
    let shouldFail: boolean;

    beforeEach(async () => {
      shouldFail = false;
      const failingApp = {
        handle: async () => {
          if (shouldFail) throw new Error('web-init is down');
          return new Response('<html>fresh</html>', { headers: { 'content-type': 'text/html' } });
        },
      } as unknown as AngularNodeAppEngine;
      const cache = new ServerCache({ adminToken: ADMIN_TOKEN, cacheTimeToLiveSeconds: 0.05, initialCacheablePaths: ['/'], unavailablePageHtml: '<p>custom unavailable</p>' });
      const app = express();
      app.use(cache.createRenderHandler(failingApp));
      await new Promise<void>((resolve) => (failingServer = app.listen(0, () => resolve())));
      failingUrl = `http://127.0.0.1:${(failingServer.address() as AddressInfo).port}`;
    });

    afterEach(() => new Promise<void>((resolve) => failingServer.close(() => resolve())));

    it('answers 503 with the unavailable page when nothing is cached', async () => {
      shouldFail = true;
      const answer = await fetch(failingUrl + '/other');
      expect(answer.status).toBe(503);
      expect(answer.headers.get('retry-after')).toBe('30');
      expect(await answer.text()).toBe('<p>custom unavailable</p>');
    });

    it('serves the older copy of a cached page instead', async () => {
      await fetch(failingUrl);
      await new Promise((resolve) => setTimeout(resolve, 100));
      shouldFail = true;
      const answer = await fetch(failingUrl);
      expect(answer.status).toBe(200);
      expect(answer.headers.get('x-page-cache')).toBe('STALE');
      expect(await answer.text()).toBe('<html>fresh</html>');
    });
  });
});
