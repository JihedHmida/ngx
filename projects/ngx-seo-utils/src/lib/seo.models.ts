export type TwitterCardType = 'summary' | 'summary_large_image' | 'product';
export type OpenGraphType = 'website' | 'article' | 'blog' | 'profile' | 'product' | 'place';

export interface SeoImage {
  url: string;
  width?: number;
  height?: number;
  mimeType?: string;
  alternativeText?: string;
}

export interface SeoAlternateLanguage {
  languageCode: string;
  url: string;
}

/** Site wide values used when a page does not provide its own. */
export interface SeoSiteDefaults {
  siteName: string;
  siteUrl: string;
  defaultTitle: string;
  defaultDescription: string;
  defaultImage?: SeoImage;
  locale: string;
  titleSeparator: string;
  openGraphType: OpenGraphType;
  twitterCardType: TwitterCardType;
  twitterSiteHandle?: string;
  /** When true the service reads `seo` from the primary route data after each navigation. */
  updateOnRouteChange: boolean;
}

/** Everything a single page may override. All fields are optional. */
export interface PageSeo {
  title?: string;
  description?: string;
  /** Absolute canonical url, or a path that is resolved against `siteUrl`. */
  canonicalUrl?: string;
  image?: SeoImage;
  keywords?: string | string[];
  openGraphType?: OpenGraphType;
  twitterCardType?: TwitterCardType;
  /** Adds `noindex, nofollow`. */
  isHiddenFromSearchEngines?: boolean;
  alternateLanguages?: SeoAlternateLanguage[];
  /** One or several schema.org objects, rendered as application/ld+json. */
  structuredData?: Record<string, unknown> | Record<string, unknown>[];
}
