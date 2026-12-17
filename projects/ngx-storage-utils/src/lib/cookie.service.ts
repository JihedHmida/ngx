import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, REQUEST, inject } from '@angular/core';
import { decryptText, encryptText } from './crypto.utils';
import { STORAGE_UTILS_CONFIGURATION } from './storage-utils.config';
import { CookieSetOptions } from './storage.models';

const ENCRYPTED_VALUE_PREFIX = 'enc:';

/** Reads cookies in the browser and, on the server, from the incoming request. Writes only in the browser. */
@Injectable({ providedIn: 'root' })
export class CookieService {
  private readonly configuration = inject(STORAGE_UTILS_CONFIGURATION);
  private readonly document = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly serverRequest = inject(REQUEST, { optional: true });

  getAll(): Record<string, string> {
    const cookieHeader = this.isBrowser ? this.document.cookie : (this.serverRequest?.headers.get('cookie') ?? '');
    return Object.fromEntries(
      cookieHeader
        .split(';')
        .map((pair) => pair.trim())
        .filter(Boolean)
        .map((pair) => {
          const separatorIndex = pair.indexOf('=');
          return [this.safeDecode(pair.slice(0, separatorIndex)), this.safeDecode(pair.slice(separatorIndex + 1))];
        }),
    );
  }

  has(name: string): boolean {
    return name in this.getAll();
  }

  get(name: string, encryptionKey: string = this.configuration.encryptionKey): string {
    const storedValue = this.getAll()[name] ?? '';
    if (!storedValue.startsWith(ENCRYPTED_VALUE_PREFIX)) return storedValue;
    return encryptionKey ? decryptText(storedValue.slice(ENCRYPTED_VALUE_PREFIX.length), encryptionKey) : '';
  }

  set(name: string, value: string, options: CookieSetOptions = {}): void {
    if (!this.isBrowser) return;
    const encryptionKey = options.encryptionKey ?? this.configuration.encryptionKey;
    const storedValue = encryptionKey ? ENCRYPTED_VALUE_PREFIX + encryptText(value, encryptionKey) : value;
    const sameSite = options.sameSite ?? 'Lax';
    const attributes = [
      `${encodeURIComponent(name)}=${encodeURIComponent(storedValue)}`,
      `Path=${options.path ?? '/'}`,
      `SameSite=${sameSite}`,
    ];
    if (options.domain) attributes.push(`Domain=${options.domain}`);
    if (options.maxAgeSeconds !== undefined) attributes.push(`Max-Age=${Math.floor(options.maxAgeSeconds)}`);
    if (options.expiresAt) attributes.push(`Expires=${options.expiresAt.toUTCString()}`);
    if (options.secure || sameSite === 'None' || options.partitioned) attributes.push('Secure');
    if (options.partitioned) attributes.push('Partitioned');
    this.document.cookie = attributes.join('; ');
  }

  /** The path and domain must match the ones used when the cookie was set. */
  delete(name: string, options: Pick<CookieSetOptions, 'path' | 'domain' | 'secure' | 'sameSite'> = {}): void {
    this.set(name, '', { ...options, expiresAt: new Date(0), encryptionKey: '' });
  }

  deleteAll(options: Pick<CookieSetOptions, 'path' | 'domain' | 'secure' | 'sameSite'> = {}): void {
    Object.keys(this.getAll()).forEach((name) => this.delete(name, options));
  }

  private safeDecode(encodedText: string): string {
    try {
      return decodeURIComponent(encodedText);
    } catch {
      return encodedText;
    }
  }
}
