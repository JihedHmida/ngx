export interface TextSlot {
  /** Stable key written in the template, unique per page, edited in the back-office. */
  slotKey: string;
  /** Plain text or sanitized html. */
  content?: string | null;
  inlineStyle?: string | null;
  cssClasses?: string | null;
}
