import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, input } from '@angular/core';
import { TextSlotStore } from './text-slot.store';

/**
 * Text the back-office can replace.
 * `<lib-text-slot slotKey="home.hero.title" fallbackContent="Welcome" />`
 * The slot content wins when it exists, otherwise the fallback is shown.
 */
@Component({
  selector: 'lib-text-slot',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents', '[attr.data-slot-key]': 'slotKey()' },
  template: `<span [class]="cssClasses()" [style]="inlineStyle()" [innerHTML]="displayedContent()"></span>`,
})
export class TextSlotComponent {
  private readonly store = inject(TextSlotStore);
  private readonly hostElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  readonly slotKey = input.required<string>();
  readonly fallbackContent = input('');
  readonly fallbackCssClasses = input('');
  readonly fallbackInlineStyle = input('');

  private readonly slot = computed(() => this.store.getSlot(this.slotKey()));
  protected readonly displayedContent = computed(() => this.slot()?.content || this.fallbackContent());
  protected readonly cssClasses = computed(() => [this.fallbackCssClasses(), this.slot()?.cssClasses].filter(Boolean).join(' '));
  protected readonly inlineStyle = computed(() => [this.fallbackInlineStyle(), this.slot()?.inlineStyle].filter(Boolean).join(';'));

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
