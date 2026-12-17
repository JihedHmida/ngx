import { Component, inject, input } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CloseState } from './close-state';
import { ModalService } from './modal.service';

@Component({
  selector: 'lib-test-content',
  template: `<p>{{ message() }}</p>
    <button>inside</button>`,
})
class TestContentComponent {
  readonly message = input('default');
}

@Component({ selector: 'lib-self-closing-content', template: `<p>{{ plainMessage }}</p>` })
class SelfClosingContentComponent {
  plainMessage = '';
  private readonly modalService = inject(ModalService);

  submitFromInside(): void {
    this.modalService.getModalRef(this)?.submit('from inside');
  }
}

describe('ModalService', () => {
  let modalService: ModalService;

  beforeEach(() => {
    modalService = TestBed.inject(ModalService);
  });
  afterEach(() => modalService.closeAll());

  it('sets signal inputs and renders a dialog', () => {
    modalService.open(TestContentComponent, { message: 'hello' });
    const dialog = document.body.querySelector('[role="dialog"]');
    expect(dialog?.getAttribute('aria-modal')).toBe('true');
    expect(dialog?.textContent).toContain('hello');
  });

  it('resolves the submitted result and removes the dialog', async () => {
    const modalRef = modalService.open<TestContentComponent, string>(TestContentComponent);
    const submitted = new Promise((resolve) => modalRef.onSubmitted().subscribe(resolve));
    modalRef.submit('done');
    expect(await submitted).toEqual({ state: CloseState.SUBMITTED, data: 'done' });
    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
  });

  it('only the top modal closes on escape, and the page scroll is restored', () => {
    const lower = modalService.open(TestContentComponent);
    const upper = modalService.open(TestContentComponent);
    expect(document.body.style.overflow).toBe('hidden');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(upper.isClosed).toBe(true);
    expect(lower.isClosed).toBe(false);
    lower.close();
    expect(document.body.style.overflow).toBe('');
  });

  it('ignores a backdrop click when it is disabled', () => {
    const modalRef = modalService.open(TestContentComponent, {}, { closesOnBackdropClick: false });
    (document.body.querySelector('.lib-modal-backdrop') as HTMLElement).click();
    expect(modalRef.isClosed).toBe(false);
  });

  it('assigns keys that are not declared inputs as plain properties', () => {
    modalService.open(SelfClosingContentComponent, { plainMessage: 'plain' });
    expect(document.body.querySelector('[role="dialog"]')?.textContent).toContain('plain');
  });

  it('lets the content component close its own modal through getModalRef', async () => {
    const modalRef = modalService.open<SelfClosingContentComponent, string>(SelfClosingContentComponent);
    const submitted = new Promise((resolve) => modalRef.onSubmitted().subscribe(resolve));
    modalRef.componentInstance.submitFromInside();
    expect(await submitted).toEqual({ state: CloseState.SUBMITTED, data: 'from inside' });
    expect(modalService.getModalRef(modalRef.componentInstance)).toBeUndefined();
  });
});
