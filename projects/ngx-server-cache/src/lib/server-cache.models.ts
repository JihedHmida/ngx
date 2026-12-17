export interface CachedPage {
  cachedAtTimestamp: number;
  statusCode: number;
  headers: [string, string][];
  body: string;
}

/** Where rendered pages are kept. The default is in memory; a Redis implementation can replace it later. */
export interface PageCacheStore {
  get(path: string): CachedPage | undefined | Promise<CachedPage | undefined>;
  set(path: string, page: CachedPage): void | Promise<void>;
  delete(path: string): void | Promise<void>;
  clear(): void | Promise<void>;
  listPaths(): string[] | Promise<string[]>;
}

export interface MaintenanceState {
  isEnabled: boolean;
  retryAfterSeconds: number;
  /** Visitors presenting this token (header, or `?maintenance-preview=` once, then a cookie) see the real site. */
  previewBypassToken?: string;
  /** Full html page returned with status 503. A neutral page is used when omitted. */
  pageHtml?: string;
}

export interface ServerCacheOptions {
  /** Shared secret the back-office sends in the `x-admin-token` header. When empty, admin routes reject every call. */
  adminToken: string;
  cacheTimeToLiveSeconds: number;
  /** Paths cacheable before the first warm request (Spring sends the full list when warming). */
  initialCacheablePaths?: string[];
  /** Base url used when warming; defaults to the origin of the admin request. */
  internalOrigin?: string;
  maxCachedPages?: number;
  store?: PageCacheStore;
  initialMaintenance?: Partial<MaintenanceState>;
  /** Full html page sent with status 503 when the render fails and no older copy of the page exists. A neutral page is used when omitted. */
  unavailablePageHtml?: string;
  /** Retry-After of that 503 answer. Default 30. */
  unavailableRetryAfterSeconds?: number;
}

export interface WarmResult {
  path: string;
  statusCode: number;
}
