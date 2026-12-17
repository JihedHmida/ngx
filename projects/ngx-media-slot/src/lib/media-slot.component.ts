import { ChangeDetectionStrategy, Component, ElementRef, booleanAttribute, computed, effect, inject, input } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { MediaSlotKind } from './media-slot.models';
import { MediaSlotStore } from './media-slot.store';

const YOUTUBE_IDENTIFIER_PATTERN = /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{11})/;

export function extractYoutubeVideoId(urlOrIdentifier: string): string | undefined {
  if (/^[\w-]{11}$/.test(urlOrIdentifier)) return urlOrIdentifier;
  return YOUTUBE_IDENTIFIER_PATTERN.exec(urlOrIdentifier)?.[1];
}

/**
 * An image, video file, YouTube video or external video the back-office can replace.
 * The template gives a fallback; a slot with a file wins over it, a slot without a file only restyles.
 */
@Component({
  selector: 'lib-media-slot',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents', '[attr.data-slot-key]': 'slotKey()' },
  template: `
    @let mediaUrl = resolvedUrl();
    @if (mediaUrl) {
      @switch (resolvedKind()) {
        @case ('YOUTUBE') {
          @if (youtubeEmbedUrl(); as embedUrl) {
            <iframe [src]="embedUrl" [title]="alternativeText() || 'Video'" [class]="cssClasses()" [style]="inlineStyle()"
              loading="lazy" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>
          }
        }
        @case ('IMAGE') {
          <img [src]="mediaUrl" [alt]="alternativeText()" [attr.width]="width()" [attr.height]="height()"
            [attr.loading]="hasPriority() ? 'eager' : 'lazy'" [attr.fetchpriority]="hasPriority() ? 'high' : null" decoding="async"
            [class]="cssClasses()" [style]="inlineStyle()" [style.background-image]="placeholderBackground()" [style.background-size]="'cover'" />
        }
        @default {
          <video [src]="mediaUrl" controls playsinline preload="metadata" [attr.poster]="resolvedPosterUrl()"
            [class]="cssClasses()" [style]="inlineStyle()"></video>
        }
      }
    }
  `,
})
export class MediaSlotComponent {
  private readonly store = inject(MediaSlotStore);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly hostElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  readonly slotKey = input.required<string>();
  readonly fallbackKind = input<MediaSlotKind>('IMAGE');
  readonly fallbackUrl = input<string | null>();
  readonly fallbackLowQualityImagePlaceholder = input<string | null>();
  readonly fallbackPosterUrl = input<string | null>();
  readonly fallbackCssClasses = input('');
  readonly fallbackInlineStyle = input('');
  readonly alternativeText = input('');
  readonly width = input<number>();
  readonly height = input<number>();
  readonly hasPriority = input(false, { transform: booleanAttribute });

  private readonly slot = computed(() => this.store.getSlot(this.slotKey()));
  /** The slot replaces the media only when it carries a file or link. */
  private readonly overridingSlot = computed(() => (this.slot()?.url ? this.slot() : undefined));

  protected readonly resolvedKind = computed(() => this.overridingSlot()?.kind ?? this.fallbackKind());
  protected readonly resolvedUrl = computed(() => this.overridingSlot()?.url || this.fallbackUrl() || '');
  protected readonly resolvedPosterUrl = computed(() =>
    this.overridingSlot() ? this.overridingSlot()?.posterUrl : this.fallbackPosterUrl(),
  );
  protected readonly placeholderBackground = computed(() => {
    const placeholder = this.overridingSlot()
      ? this.overridingSlot()?.lowQualityImagePlaceholder
      : this.fallbackLowQualityImagePlaceholder();
    return placeholder ? `url("${placeholder}")` : null;
  });
  protected readonly cssClasses = computed(() => [this.fallbackCssClasses(), this.slot()?.cssClasses].filter(Boolean).join(' '));
  protected readonly inlineStyle = computed(() => [this.fallbackInlineStyle(), this.slot()?.inlineStyle].filter(Boolean).join(';'));
  protected readonly youtubeEmbedUrl = computed(() => {
    const videoId = extractYoutubeVideoId(this.resolvedUrl());
    return videoId
      ? this.sanitizer.bypassSecurityTrustResourceUrl(`https://www.youtube-nocookie.com/embed/${videoId}`)
      : null;
  });

  constructor() {
    effect((onCleanup) => {
      const slotKey = this.slotKey();
      try {
        this.store.registerMountedElement(slotKey, this.hostElement);
      } catch (error) {
        console.error(error);
      }
      onCleanup(() => this.store.unregisterMountedElement(slotKey, this.hostElement));
    });
  }
}
