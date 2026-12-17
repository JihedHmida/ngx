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
    expect((await fetch(`${baseUrl}/?maintenance-preview=secret`)).status).toBe(200);
  });
});
