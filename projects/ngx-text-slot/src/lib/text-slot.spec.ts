import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TextSlotComponent } from './text-slot.component';
import { TextSlotStore } from './text-slot.store';

@Component({ imports: [TextSlotComponent], template: `<lib-text-slot slotKey="home.title" fallbackContent="Fallback" />` })
class HostComponent {}

describe('TextSlotComponent', () => {
  it('shows the fallback when the slot is unknown', async () => {
    const fixture = TestBed.createComponent(HostComponent);
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Fallback');
  });

  it('shows the slot content once the store has it', async () => {
    const fixture = TestBed.createComponent(HostComponent);
    TestBed.inject(TextSlotStore).setSlots([{ slotKey: 'home.title', content: 'From back-office' }]);
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('From back-office');
  });

  it('rejects a second element with the same key', () => {
    const store = TestBed.inject(TextSlotStore);
    store.registerMountedElement('same', document.body.appendChild(document.createElement('div')));
    expect(() => store.registerMountedElement('same', document.body.appendChild(document.createElement('div')))).toThrow();
  });
});
