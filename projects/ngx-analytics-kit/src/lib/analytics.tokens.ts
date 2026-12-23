import { EnvironmentProviders, InjectionToken, makeEnvironmentProviders, provideAppInitializer, inject } from '@angular/core';
import { AnalyticsConfiguration } from './analytics.models';
import { BehaviorTrackerService } from './behavior-tracker.service';
import { GoogleTagManagerService } from './google-tag-manager.service';

export const DEFAULT_ANALYTICS_CONFIGURATION: AnalyticsConfiguration = {
  dataLayerName: 'dataLayer',
  defaultConsent: { analyticsStorage: 'denied', adStorage: 'denied', adUserData: 'denied', adPersonalization: 'denied' },
  behavior: {
    isPageViewTrackingEnabled: true,
    isClickTrackingEnabled: true,
    isSectionTrackingEnabled: true,
    isScrollDepthTrackingEnabled: true,
    sectionSelector: 'main section',
    scrollDepthPercentSteps: [25, 50, 75, 100],
    minimumSectionViewMilliseconds: 1000,
    minimumSectionEngagementSeconds: 2,
    linkAttributionWindowMilliseconds: 15000,
  },
};

export const ANALYTICS_CONFIGURATION = new InjectionToken<AnalyticsConfiguration>('ANALYTICS_CONFIGURATION', {
  factory: () => DEFAULT_ANALYTICS_CONFIGURATION,
});

export type AnalyticsConfigurationOverrides = Partial<Omit<AnalyticsConfiguration, 'behavior'>> & {
  behavior?: Partial<AnalyticsConfiguration['behavior']>;
};

/** Registers the configuration and starts the container and the behaviour tracker at app start. */
export function provideAnalytics(overrides: AnalyticsConfigurationOverrides = {}): EnvironmentProviders {
  const configuration: AnalyticsConfiguration = {
    ...DEFAULT_ANALYTICS_CONFIGURATION,
    ...overrides,
    behavior: { ...DEFAULT_ANALYTICS_CONFIGURATION.behavior, ...overrides.behavior },
  };
  return makeEnvironmentProviders([
    { provide: ANALYTICS_CONFIGURATION, useValue: configuration },
    provideAppInitializer(() => {
      inject(GoogleTagManagerService).start();
      inject(BehaviorTrackerService).start();
    }),
  ]);
}
