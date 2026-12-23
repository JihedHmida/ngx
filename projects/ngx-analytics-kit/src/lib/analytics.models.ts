export type ConsentState = 'granted' | 'denied';

/** Google Consent Mode v2 signals. */
export interface ConsentSettings {
  analyticsStorage: ConsentState;
  adStorage: ConsentState;
  adUserData: ConsentState;
  adPersonalization: ConsentState;
}

export interface BehaviorTrackingSettings {
  isPageViewTrackingEnabled: boolean;
  isClickTrackingEnabled: boolean;
  isSectionTrackingEnabled: boolean;
  isScrollDepthTrackingEnabled: boolean;
  /** CSS selector of the elements treated as page sections. */
  sectionSelector: string;
  scrollDepthPercentSteps: number[];
  minimumSectionViewMilliseconds: number;
  minimumSectionEngagementSeconds: number;
  linkAttributionWindowMilliseconds: number;
}

export interface AnalyticsConfiguration {
  /** Tracking is fully disabled when the identifier is missing or malformed. */
  googleTagManagerId?: string;
  /** Name of the dataLayer array. */
  dataLayerName: string;
  /** Defaults applied before the container loads. Denied everything unless overridden. */
  defaultConsent: ConsentSettings;
  behavior: BehaviorTrackingSettings;
}

/** What brought the visitor to the current page: the internal link clicked on the previous one. */
export interface PageAttribution {
  fromLinkText?: string;
  fromSection?: string;
  fromPage?: string;
}

export type DataLayerEntry = Record<string, unknown>;
