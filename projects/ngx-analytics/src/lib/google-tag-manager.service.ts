import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { ANALYTICS_CONFIGURATION } from './analytics.tokens';
import { ConsentService } from './consent.service';
import { DataLayerService } from './data-layer.service';

const CONTAINER_IDENTIFIER_PATTERN = /^GTM-[A-Z0-9]+$/;
const CONTAINER_SCRIPT_ELEMENT_ID = 'ngx-google-tag-manager-script';

@Injectable({ providedIn: 'root' })
export class GoogleTagManagerService {
  private readonly configuration = inject(ANALYTICS_CONFIGURATION);
  private readonly document = inject(DOCUMENT);
  private readonly dataLayer = inject(DataLayerService);
  private readonly consent = inject(ConsentService);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  /**
   * Sets the default consent, then loads the container. Safe to call again with another identifier,
   * for example once the runtime configuration has been fetched.
   */
  start(containerIdentifier: string | undefined = this.configuration.googleTagManagerId): void {
    if (!this.isBrowser || !containerIdentifier || !CONTAINER_IDENTIFIER_PATTERN.test(containerIdentifier)) return;
    if (this.document.getElementById(CONTAINER_SCRIPT_ELEMENT_ID)) return;

    this.dataLayer.isEnabled = true;
    this.consent.setDefault(this.configuration.defaultConsent);
    this.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });

    const containerScript = this.document.createElement('script');
    containerScript.id = CONTAINER_SCRIPT_ELEMENT_ID;
    containerScript.async = true;
    const dataLayerQuery = this.configuration.dataLayerName === 'dataLayer' ? '' : `&l=${this.configuration.dataLayerName}`;
    containerScript.src = `https://www.googletagmanager.com/gtm.js?id=${containerIdentifier}${dataLayerQuery}`;
    this.document.head.appendChild(containerScript);
  }
}
