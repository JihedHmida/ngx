import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { createSlug } from './behavior-tracker.service';
import { DataLayerService } from './data-layer.service';
import { GoogleTagManagerService } from './google-tag-manager.service';
import { provideAnalytics } from './analytics.tokens';

describe('analytics', () => {
  beforeEach(() => {
    document.getElementById('ngx-google-tag-manager-script')?.remove();
    (window as unknown as Record<string, unknown>)['dataLayer'] = undefined;
  });

  it('ignores a malformed container identifier', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideAnalytics({})] });
    TestBed.inject(GoogleTagManagerService).start('not-a-container');
    expect(document.getElementById('ngx-google-tag-manager-script')).toBeNull();
    expect(TestBed.inject(DataLayerService).isEnabled).toBe(false);
  });

  it('loads the container once and sets default consent before it', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideAnalytics({})] });
    const manager = TestBed.inject(GoogleTagManagerService);
    manager.start('GTM-ABC123');
    manager.start('GTM-ABC123');
    expect(document.querySelectorAll('#ngx-google-tag-manager-script').length).toBe(1);
    const layer = (window as unknown as { dataLayer: ArrayLike<unknown>[] }).dataLayer;
    expect(layer[0][0]).toBe('consent');
    expect(layer[0][1]).toBe('default');
  });

  it('creates readable slugs without accents', () => {
    expect(createSlug('Équipe & Contact !')).toBe('equipe-contact');
  });
});
