import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import {
  ApplicationRef,
  ComponentRef,
  EnvironmentInjector,
  Injectable,
  PLATFORM_ID,
  Type,
  createComponent,
  inject,
  reflectComponentType,
} from '@angular/core';
import { Observable, Subject, filter } from 'rxjs';
import { CloseResult, CloseState } from './close-state';
import { DEFAULT_MODAL_CONFIG, ModalConfig } from './modal-config';
import { ModalContainerComponent } from './modal-container/modal-container.component';
import { AnyModalRef, ModalRef } from './modal-ref';

const BASE_Z_INDEX = 1000;
const Z_INDEX_STEP = 100;

interface OpenModal {
  containerRef: ComponentRef<ModalContainerComponent>;
  modalRef: AnyModalRef;
  config: Required<ModalConfig>;
  elementFocusedBeforeOpening: HTMLElement | null;
}

@Injectable({ providedIn: 'root' })
export class ModalService {
  private readonly applicationRef = inject(ApplicationRef);
  private readonly environmentInjector = inject(EnvironmentInjector);
  private readonly document = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  private readonly openModals: OpenModal[] = [];
  private readonly modalRefByContentInstance = new WeakMap<object, AnyModalRef>();
  private readonly closedSubject = new Subject<CloseResult>();
  private nextModalId = 1;
  private previousBodyOverflow = '';

  /** Every modal that closes, whatever the reason. */
  readonly closed$: Observable<CloseResult> = this.closedSubject.asObservable();

  /**
   * Opens `component` in a modal. `inputValues` that are declared inputs are set through `setInput` (so signal inputs work);
   * any other key is assigned as a plain property of the content instance.
   * On the server nothing is rendered and the returned reference is already closed.
   */
  open<ContentComponent, ResultData = unknown>(
    component: Type<ContentComponent>,
    inputValues: Partial<Record<keyof ContentComponent, unknown>> = {},
    modalConfig: ModalConfig = {},
  ): ModalRef<ContentComponent, ResultData> {
    const config = { ...DEFAULT_MODAL_CONFIG, ...modalConfig };
    const containerRef = createComponent(ModalContainerComponent, { environmentInjector: this.environmentInjector });
    const contentRef = containerRef.instance.attachContent(component);
    const declaredInputNames = new Set(reflectComponentType(component)?.inputs.map((input) => input.propName));
    Object.entries(inputValues).forEach(([propertyName, propertyValue]) => {
      if (declaredInputNames.has(propertyName)) contentRef.setInput(propertyName, propertyValue);
      else Object.assign(contentRef.instance as object, { [propertyName]: propertyValue });
    });

    const modalRef = new ModalRef<ContentComponent, ResultData>(this.nextModalId++, contentRef);
    this.modalRefByContentInstance.set(contentRef.instance as object, modalRef);
    if (!this.isBrowser) {
      modalRef.close(undefined, CloseState.EXITED);
      containerRef.destroy();
      return modalRef;
    }

    const stackLevel = this.openModals.length + 1;
    containerRef.instance.configure({
      config,
      modalRef,
      zIndex: BASE_Z_INDEX + stackLevel * Z_INDEX_STEP,
      isTopModal: () => this.isTopModal(modalRef),
    });
    this.openModals.push({
      containerRef,
      modalRef,
      config,
      elementFocusedBeforeOpening: this.document.activeElement as HTMLElement | null,
    });
    this.applicationRef.attachView(containerRef.hostView);
    this.document.body.appendChild(containerRef.location.nativeElement);
    containerRef.changeDetectorRef.detectChanges();
    this.updateBodyScrollLock();
    containerRef.instance.focusFirstElement();

    modalRef.afterClosed$.subscribe((result) => {
      this.removeModal(modalRef.id);
      this.closedSubject.next(result);
    });
    queueMicrotask(() => modalRef.notifyAfterOpened());
    return modalRef;
  }

  /** Lets a content component find the reference of the modal it is shown in, for example to close itself: `getModalRef(this)?.submit(value)`. */
  getModalRef<ContentComponent extends object>(contentInstance: ContentComponent): ModalRef<ContentComponent> | undefined {
    return this.modalRefByContentInstance.get(contentInstance) as ModalRef<ContentComponent> | undefined;
  }

  getTopModal(): AnyModalRef | undefined {
    return this.openModals.at(-1)?.modalRef;
  }

  isTopModal(modalRef: AnyModalRef): boolean {
    return this.getTopModal()?.id === modalRef.id;
  }

  closeAll(state: CloseState = CloseState.EXITED): void {
    [...this.openModals].reverse().forEach((openModal) => openModal.modalRef.close(undefined, state));
  }

  onState$(state: CloseState): Observable<CloseResult> {
    return this.closed$.pipe(filter((result) => result.state === state));
  }

  private removeModal(modalId: number): void {
    const index = this.openModals.findIndex((openModal) => openModal.modalRef.id === modalId);
    if (index === -1) return;
    const [removed] = this.openModals.splice(index, 1);
    this.modalRefByContentInstance.delete(removed.modalRef.componentInstance as object);
    this.applicationRef.detachView(removed.containerRef.hostView);
    removed.containerRef.destroy();
    this.updateBodyScrollLock();
    if (this.openModals.length === 0) removed.elementFocusedBeforeOpening?.focus?.();
    else this.openModals.at(-1)?.containerRef.instance.focusFirstElement();
  }

  private updateBodyScrollLock(): void {
    const shouldLock = this.openModals.some((openModal) => openModal.config.locksBodyScroll);
    const bodyStyle = this.document.body.style;
    if (shouldLock && bodyStyle.overflow !== 'hidden') {
      this.previousBodyOverflow = bodyStyle.overflow;
      bodyStyle.overflow = 'hidden';
    } else if (!shouldLock && bodyStyle.overflow === 'hidden') {
      bodyStyle.overflow = this.previousBodyOverflow;
    }
  }
}
