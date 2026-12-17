import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { decryptText, encryptText } from './crypto.utils';
import { STORAGE_UTILS_CONFIGURATION } from './storage-utils.config';
import { StorageSetOptions, StoredItem } from './storage.models';

/** localStorage with expiry, optional encryption and typed JSON. Does nothing on the server. */
@Injectable({ providedIn: 'root' })
export class StorageService {
  private readonly configuration = inject(STORAGE_UTILS_CONFIGURATION);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  get length(): number {
    return this.isBrowser ? localStorage.length : 0;
  }

  getItem(key: string, encryptionKey: string = this.configuration.encryptionKey): string | null {
    const storedItem = this.readStoredItem(key);
    if (!storedItem) return null;
    if (storedItem.expiresAtTimestamp !== undefined && storedItem.expiresAtTimestamp <= Date.now()) {
      this.removeItem(key);
      return null;
    }
    if (!storedItem.isEncrypted) return storedItem.value;
    if (!encryptionKey) {
      this.logVerbose(`Storage item "${key}" is encrypted but no encryption key is configured.`);
      return null;
    }
    return decryptText(storedItem.value, encryptionKey) || null;
  }

  setItem(key: string, value: string, options: StorageSetOptions = {}): void {
    if (!this.isBrowser) return;
    const encryptionKey = options.encryptionKey ?? this.configuration.encryptionKey;
    const storedItem: StoredItem = encryptionKey
      ? { value: encryptText(value, encryptionKey), isEncrypted: true }
      : { value };
    const expiresAtTimestamp = options.expiresAt?.getTime() ?? (options.maxAgeSeconds ? Date.now() + options.maxAgeSeconds * 1000 : undefined);
    if (expiresAtTimestamp !== undefined) storedItem.expiresAtTimestamp = expiresAtTimestamp;
    try {
      localStorage.setItem(key, JSON.stringify(storedItem));
    } catch (error) {
      // Quota exceeded or storage disabled (private mode): the app keeps working without persistence.
      this.logVerbose(`Could not store "${key}"`, error);
    }
  }

  getJson<StoredValue>(key: string, encryptionKey?: string): StoredValue | null {
    const text = this.getItem(key, encryptionKey);
    if (text === null) return null;
    try {
      return JSON.parse(text) as StoredValue;
    } catch {
      this.logVerbose(`Storage item "${key}" is not valid JSON.`);
      return null;
    }
  }

  setJson(key: string, value: unknown, options?: StorageSetOptions): void {
    this.setItem(key, JSON.stringify(value), options);
  }

  removeItem(key: string): void {
    if (this.isBrowser) localStorage.removeItem(key);
  }

  clear(): void {
    if (this.isBrowser) localStorage.clear();
  }

  getKeys(): string[] {
    return this.isBrowser ? Object.keys(localStorage) : [];
  }

  /** Deletes every expired item. Call it once at startup. */
  removeExpiredItems(): void {
    this.getKeys().forEach((key) => {
      const storedItem = this.readStoredItem(key);
      if (storedItem?.expiresAtTimestamp !== undefined && storedItem.expiresAtTimestamp <= Date.now()) this.removeItem(key);
    });
  }

  private readStoredItem(key: string): StoredItem | null {
    if (!this.isBrowser) return null;
    const rawText = localStorage.getItem(key);
    if (!rawText) return null;
    try {
      const parsed = JSON.parse(rawText) as StoredItem;
      return typeof parsed?.value === 'string' ? parsed : null;
    } catch {
      return null;
    }
  }

  private logVerbose(message: string, error?: unknown): void {
    if (this.configuration.isVerbose) console.warn(`[ngx-storage] ${message}`, error ?? '');
  }
}
