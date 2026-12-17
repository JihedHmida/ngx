import { InjectionToken } from '@angular/core';
import { SeoSiteDefaults } from './seo.models';

export const DEFAULT_SEO_SITE_DEFAULTS: SeoSiteDefaults = {
  siteName: 'Website',
  siteUrl: '',
  defaultTitle: '',
  defaultDescription: '',
  locale: 'en_US',
  titleSeparator: '|',
  openGraphType: 'website',
  twitterCardType: 'summary_large_image',
  updateOnRouteChange: true,
};

export const SEO_SITE_DEFAULTS = new InjectionToken<SeoSiteDefaults>('SEO_SITE_DEFAULTS', {
  factory: () => DEFAULT_SEO_SITE_DEFAULTS,
});
