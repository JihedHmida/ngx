import { EnvironmentProviders, inject, makeEnvironmentProviders, provideAppInitializer } from '@angular/core';
import { SeoSiteDefaults } from './seo.models';
import { SeoService } from './seo.service';
import { DEFAULT_SEO_SITE_DEFAULTS, SEO_SITE_DEFAULTS } from './seo.tokens';

export function provideSeo(siteDefaults: Partial<SeoSiteDefaults>): EnvironmentProviders {
  const mergedDefaults = { ...DEFAULT_SEO_SITE_DEFAULTS, ...siteDefaults };
  return makeEnvironmentProviders([
    { provide: SEO_SITE_DEFAULTS, useValue: mergedDefaults },
    // Instantiating the service at startup is what makes it listen to route changes.
    ...(mergedDefaults.updateOnRouteChange ? [provideAppInitializer(() => void inject(SeoService))] : []),
  ]);
}
