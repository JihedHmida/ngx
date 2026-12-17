import {
  ChangeDetectionStrategy,
  Component,
  ComponentRef,
  ElementRef,
  Type,
  ViewContainerRef,
  signal,
  viewChild,
} from '@angular/core';
import { CloseState } from '../close-state';
import { DEFAULT_MODAL_CONFIG, ModalConfig } from '../modal-config';
import { AnyModalRef } from '../modal-ref';

const FOCUSABLE_ELEMENTS_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export interface ModalContainerSetup {
  config: Required<ModalConfig>;
  modalRef: AnyModalRef;
  zIndex: number;
  isTopModal: () => boolean;
}

@Component({
  selector: 'lib-modal-container',
  templateUrl: './modal-container.component.html',
  styleUrl: './modal-container.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown)': 'handleKeydown($event)',
  },
})
export class ModalContainerComponent {
  private readonly contentHost = viewChild.required('contentHost', { read: ViewContainerRef });
  private readonly dialogElement = viewChild.required<ElementRef<HTMLElement>>('dialog');
  private modalRef?: AnyModalRef;
  private isTopModal: () => boolean = () => true;

  protected readonly config = signal<Required<ModalConfig>>(DEFAULT_MODAL_CONFIG);
  protected readonly zIndex = signal(1000);

  attachContent<ContentComponent>(component: Type<ContentComponent>): ComponentRef<ContentComponent> {
    return this.contentHost().createComponent(component);
  }

  configure(setup: ModalContainerSetup): void {
    this.config.set(setup.config);
    this.zIndex.set(setup.zIndex);
    this.modalRef = setup.modalRef;
    this.isTopModal = setup.isTopModal;
  }

  focusFirstElement(): void {
    const dialog = this.dialogElement().nativeElement;
    (dialog.querySelector<HTMLElement>(FOCUSABLE_ELEMENTS_SELECTOR) ?? dialog).focus();
  }

  protected handleBackdropClick(clickEvent: MouseEvent): void {
    if (this.config().closesOnBackdropClick && clickEvent.target === clickEvent.currentTarget) {
      this.modalRef?.close(undefined, CloseState.BACKDROP_DISMISS);
    }
  }

  protected closeWithButton(): void {
    this.modalRef?.close(undefined, CloseState.CLOSE_BUTTON);
  }

  protected handleKeydown(keyboardEvent: KeyboardEvent): void {
    if (!this.isTopModal()) return;
    if (keyboardEvent.key === 'Escape' && this.config().closesOnEscapeKey) {
      this.modalRef?.close(undefined, CloseState.ESCAPE);
    } else if (keyboardEvent.key === 'Tab') {
      this.keepFocusInside(keyboardEvent);
    }
  }

  private keepFocusInside(keyboardEvent: KeyboardEvent): void {
    const dialog = this.dialogElement().nativeElement;
    const focusableElements = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE_ELEMENTS_SELECTOR)];
    if (focusableElements.length === 0) {
      keyboardEvent.preventDefault();
      return;
    }
    const firstElement = focusableElements[0];
    const lastElement = focusableElements[focusableElements.length - 1];
    const activeElement = document.activeElement;
    if (keyboardEvent.shiftKey && (activeElement === firstElement || activeElement === dialog)) {
      keyboardEvent.preventDefault();
      lastElement.focus();
    } else if (!keyboardEvent.shiftKey && activeElement === lastElement) {
      keyboardEvent.preventDefault();
      firstElement.focus();
    }
  }
}
