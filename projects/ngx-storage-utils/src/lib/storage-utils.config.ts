import { EnvironmentProviders, InjectionToken, makeEnvironmentProviders } from '@angular/core';

export interface StorageUtilsConfiguration {
  /**
   * Values are AES-encrypted with it when set. This only hides values from casual inspection:
   * the key ships to the browser, so never rely on it to protect secrets.
   */
  encryptionKey: string;
  isVerbose: boolean;
}

export const STORAGE_UTILS_CONFIGURATION = new InjectionToken<StorageUtilsConfiguration>('STORAGE_UTILS_CONFIGURATION', {
  factory: () => ({ encryptionKey: '', isVerbose: false }),
});

export function provideStorageUtils(configuration: Partial<StorageUtilsConfiguration> = {}): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: STORAGE_UTILS_CONFIGURATION, useValue: { encryptionKey: '', isVerbose: false, ...configuration } },
  ]);
}
