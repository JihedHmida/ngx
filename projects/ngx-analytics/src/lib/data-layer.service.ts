import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { ANALYTICS_CONFIGURATION } from './analytics.tokens';
import { DataLayerEntry } from './analytics.models';

@Injectable({ providedIn: 'root' })
export class DataLayerService {
  private readonly configuration = inject(ANALYTICS_CONFIGURATION);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  /** Set by the container service once a valid container identifier is configured. */
  isEnabled = false;

  push(entry: DataLayerEntry): void {
    if (!this.isBrowser) return;
    const browserWindow = window as unknown as Record<string, DataLayerEntry[] | undefined>;
    (browserWindow[this.configuration.dataLayerName] ??= []).push(entry);
  }

  /** `gtag()` style entries must be pushed as the `arguments` object for Google to read them. */
  pushGtagCommand(...commandArguments: unknown[]): void {
    if (!this.isBrowser) return;
    const browserWindow = window as unknown as Record<string, unknown[] | undefined>;
    const layer = (browserWindow[this.configuration.dataLayerName] ??= []);
    layer.push(createArgumentsObject(...commandArguments));
  }
}

/** Google reads gtag commands only when they are an Arguments object, not a plain array. */
function createArgumentsObject(...forwardedArguments: unknown[]): IArguments {
  return (function (this: unknown) {
    return arguments;
  } as (...commandArguments: unknown[]) => IArguments)(...forwardedArguments);
}
