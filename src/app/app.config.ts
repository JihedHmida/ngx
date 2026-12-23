import { provideHttpClient } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners, provideZonelessChangeDetection } from '@angular/core';
import { provideClientHydration, withEventReplay, withHttpTransferCacheOptions } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { provideAnalytics } from 'ngx-analytics-kit';
import { provideSeo } from 'ngx-seo-utils';
import { provideStorageUtils } from 'ngx-storage-utils';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    provideRouter(routes),
    provideClientHydration(withHttpTransferCacheOptions({ includePostRequests: true }), withEventReplay()),
    provideHttpClient(),
    provideSeo({ siteName: 'ngx playground', siteUrl: 'http://localhost:4000', defaultDescription: 'Playground for the ngx packages' }),
    provideAnalytics({ googleTagManagerId: undefined }),
    provideStorageUtils(),
  ],
};
