import { Component, inject, input } from '@angular/core';
import { ModalService } from 'ngx-light-modal';

@Component({
  selector: 'app-modal-content',
  template: `<h2>{{ title() }}</h2>
    <p>Press Escape, Tab or click outside.</p>`,
})
export class ModalContentComponent {
  readonly title = input('Modal');
}

@Component({
  selector: 'app-modal-demo',
  template: `<button type="button" (click)="open()">Open modal</button>`,
})
export class ModalDemoComponent {
  private readonly modalService = inject(ModalService);

  open(): void {
    this.modalService.open(ModalContentComponent, { title: 'Hello' }, { accessibleLabel: 'Demo modal' });
  }
}
