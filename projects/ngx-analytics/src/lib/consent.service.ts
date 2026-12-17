import { Injectable, inject } from '@angular/core';
import { ConsentSettings } from './analytics.models';
import { DataLayerService } from './data-layer.service';

@Injectable({ providedIn: 'root' })
export class ConsentService {
  private readonly dataLayer = inject(DataLayerService);

  setDefault(consent: ConsentSettings): void {
    this.dataLayer.pushGtagCommand('consent', 'default', this.toGtagConsent(consent));
  }

  /** Call when the visitor answers the cookie banner. */
  update(consent: Partial<ConsentSettings>): void {
    this.dataLayer.pushGtagCommand('consent', 'update', this.toGtagConsent(consent));
  }

  grantAll(): void {
    this.update({ analyticsStorage: 'granted', adStorage: 'granted', adUserData: 'granted', adPersonalization: 'granted' });
  }

  denyAll(): void {
    this.update({ analyticsStorage: 'denied', adStorage: 'denied', adUserData: 'denied', adPersonalization: 'denied' });
  }

  private toGtagConsent(consent: Partial<ConsentSettings>): Record<string, string> {
    const names: Record<keyof ConsentSettings, string> = {
      analyticsStorage: 'analytics_storage',
      adStorage: 'ad_storage',
      adUserData: 'ad_user_data',
      adPersonalization: 'ad_personalization',
    };
    return Object.fromEntries(
      (Object.keys(consent) as (keyof ConsentSettings)[]).map((key) => [names[key], consent[key] as string]),
    );
  }
}
