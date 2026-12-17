import { TestBed } from '@angular/core/testing';
import { CookieService } from './cookie.service';
import { provideStorageUtils } from './storage-utils.config';
import { StorageService } from './storage.service';

describe('StorageService', () => {
  beforeEach(() => localStorage.clear());

  it('round-trips encrypted JSON and never stores the plain text', () => {
    TestBed.configureTestingModule({ providers: [provideStorageUtils({ encryptionKey: 'secret-key' })] });
    const storageService = TestBed.inject(StorageService);
    storageService.setJson('profile', { name: 'Ada' });
    expect(localStorage.getItem('profile')).not.toContain('Ada');
    expect(storageService.getJson<{ name: string }>('profile')).toEqual({ name: 'Ada' });
  });

  it('drops an expired item when it is read', () => {
    TestBed.configureTestingModule({ providers: [provideStorageUtils()] });
    const storageService = TestBed.inject(StorageService);
    storageService.setItem('token', 'abc', { expiresAt: new Date(Date.now() - 1000) });
    expect(storageService.getItem('token')).toBeNull();
    expect(localStorage.getItem('token')).toBeNull();
  });

  it('removes only the expired items in bulk', () => {
    TestBed.configureTestingModule({ providers: [provideStorageUtils()] });
    const storageService = TestBed.inject(StorageService);
    storageService.setItem('old', '1', { expiresAt: new Date(Date.now() - 1000) });
    storageService.setItem('fresh', '2', { maxAgeSeconds: 60 });
    storageService.removeExpiredItems();
    expect(storageService.getKeys()).toEqual(['fresh']);
  });
});

describe('CookieService', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideStorageUtils({ encryptionKey: 'secret-key' })] }));
  afterEach(() => TestBed.inject(CookieService).deleteAll());

  it('stores values encrypted and returns them decrypted', () => {
    const cookieService = TestBed.inject(CookieService);
    cookieService.set('visitor', 'Ada Lovelace; id=1');
    expect(document.cookie).not.toContain('Ada');
    expect(cookieService.get('visitor')).toBe('Ada Lovelace; id=1');
  });

  it('deletes a cookie', () => {
    const cookieService = TestBed.inject(CookieService);
    cookieService.set('temporary', 'x');
    cookieService.delete('temporary');
    expect(cookieService.has('temporary')).toBe(false);
  });
});
