import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { extractYoutubeVideoId, MediaSlotComponent } from './media-slot.component';
import { MediaSlotStore } from './media-slot.store';

@Component({ imports: [MediaSlotComponent], template: `<lib-media-slot slotKey="hero" fallbackUrl="/fallback.jpg" alternativeText="hero" />` })
class HostComponent {}

describe('MediaSlotComponent', () => {
  it('renders the fallback image when the slot is unknown', async () => {
    const fixture = TestBed.createComponent(HostComponent);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('img').getAttribute('src')).toBe('/fallback.jpg');
  });

  it('lets a slot with a url override the fallback', async () => {
    const fixture = TestBed.createComponent(HostComponent);
    TestBed.inject(MediaSlotStore).setSlots([{ slotKey: 'hero', kind: 'IMAGE', url: '/uploaded.jpg' }]);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('img').getAttribute('src')).toBe('/uploaded.jpg');
  });

  it('extracts a youtube identifier from common urls', () => {
    expect(extractYoutubeVideoId('https://youtu.be/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(extractYoutubeVideoId('dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
  });
});
