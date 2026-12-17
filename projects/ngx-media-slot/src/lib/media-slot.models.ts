export type MediaSlotKind = 'IMAGE' | 'VIDEO' | 'YOUTUBE' | 'EXTERNAL_VIDEO';

export interface MediaSlot {
  /** Stable key written in the template, unique per page, edited in the back-office. */
  slotKey: string;
  kind: MediaSlotKind;
  url?: string | null;
  /** Tiny base64 placeholder shown while the image loads. */
  lowQualityImagePlaceholder?: string | null;
  posterUrl?: string | null;
  inlineStyle?: string | null;
  cssClasses?: string | null;
}
