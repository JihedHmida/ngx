export interface StorageSetOptions {
  /** Lifetime in seconds. */
  maxAgeSeconds?: number;
  expiresAt?: Date;
  /** Overrides the configured key for this item. */
  encryptionKey?: string;
}

/** What is actually written to localStorage. */
export interface StoredItem {
  value: string;
  isEncrypted?: boolean;
  expiresAtTimestamp?: number;
}

export type SameSiteMode = 'Lax' | 'Strict' | 'None';

export interface CookieSetOptions {
  maxAgeSeconds?: number;
  expiresAt?: Date;
  path?: string;
  domain?: string;
  secure?: boolean;
  /** Defaults to Lax. None forces the secure flag. */
  sameSite?: SameSiteMode;
  partitioned?: boolean;
  encryptionKey?: string;
}
