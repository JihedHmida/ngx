import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject, isDevMode, signal } from '@angular/core';
import { TextSlot } from './text-slot.models';

export class DuplicateTextSlotKeyError extends Error {
  constructor(slotKey: string) {
    super(
      `[lib-text-slot] slotKey "${slotKey}" is already used on this page. ` +
        `Each slotKey must be unique because it maps to a single slot in the back-office.`,
    );
    this.name = 'DuplicateTextSlotKeyError';
  }
}

/** Holds the slots of the current site. The app fills it once at startup (for example from web-init). */
@Injectable({ providedIn: 'root' })
export class TextSlotStore {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly slotsByKey = signal<ReadonlyMap<string, TextSlot>>(new Map());
  private readonly mountedElementsByKey = new Map<string, Set<HTMLElement>>();

  setSlots(slots: readonly TextSlot[] | null | undefined): void {
    this.slotsByKey.set(new Map((slots ?? []).map((slot) => [slot.slotKey, slot])));
  }

  /** Reactive: reading it inside a computed or template tracks later `setSlots` calls. */
  getSlot(slotKey: string): TextSlot | undefined {
    return this.slotsByKey().get(slotKey);
  }

  getSlotKeys(): string[] {
    return [...this.slotsByKey().keys()];
  }

  registerMountedElement(slotKey: string, element: HTMLElement): void {
    const elements = this.mountedElementsByKey.get(slotKey) ?? new Set<HTMLElement>();
    if (this.isBrowser) elements.forEach((other) => !other.isConnected && elements.delete(other));
    const isDuplicate = isDevMode() && this.isBrowser && elements.size > 0;
    elements.add(element);
    this.mountedElementsByKey.set(slotKey, elements);
    if (isDuplicate) throw new DuplicateTextSlotKeyError(slotKey);
  }

  unregisterMountedElement(slotKey: string, element: HTMLElement): void {
    this.mountedElementsByKey.get(slotKey)?.delete(element);
  }
}
