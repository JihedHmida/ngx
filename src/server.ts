import { AngularNodeAppEngine, createNodeRequestHandler, isMainModule } from '@angular/ssr/node';
import express from 'express';
import { ServerCache } from 'ngx-server-cache';
import { join } from 'node:path';

const browserDistFolder = join(import.meta.dirname, '../browser');
const app = express();
const angularApp = new AngularNodeAppEngine();

const serverCache = new ServerCache({
  adminToken: process.env['CACHE_ADMIN_TOKEN'] ?? '',
  cacheTimeToLiveSeconds: Number(process.env['PAGE_CACHE_SECONDS'] ?? 300),
});
serverCache.registerAdminRoutes(app, express.json());

app.use(express.static(browserDistFolder, { maxAge: '1y', index: false, redirect: false, dotfiles: 'allow' }));
app.use(serverCache.createRenderHandler(angularApp));

if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = process.env['PORT'] || 4000;
  app.listen(port, (error) => {
    if (error) throw error;
    console.log(`Server listening on http://localhost:${port}`);
  });
}

export const reqHandler = createNodeRequestHandler(app);
