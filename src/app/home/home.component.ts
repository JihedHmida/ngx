import { Component, inject } from '@angular/core';
import { MediaSlotComponent, MediaSlotStore } from 'ngx-media-slot';
import { TextSlotComponent, TextSlotStore } from 'ngx-text-slot';

@Component({
  selector: 'app-home',
  imports: [TextSlotComponent, MediaSlotComponent],
  template: `
    <section id="hero">
      <h1><lib-text-slot slotKey="home.title" fallbackContent="Fallback title" /></h1>
      <lib-media-slot slotKey="home.hero" fallbackUrl="/favicon.ico" alternativeText="Hero" />
    </section>
  `,
})
export class HomeComponent {
  constructor() {
    inject(TextSlotStore).setSlots([{ slotKey: 'home.title', content: 'Title from a text slot' }]);
    inject(MediaSlotStore).setSlots([]);
  }
}
