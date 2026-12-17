export interface ModalConfig {
  hasBackdrop?: boolean;
  closesOnBackdropClick?: boolean;
  hasCloseButton?: boolean;
  closesOnEscapeKey?: boolean;
  /** Prevents the page behind the modal from scrolling. */
  locksBodyScroll?: boolean;
  backdropClass?: string;
  modalClass?: string;
  /** Accessible name of the dialog; use it when the content has no visible heading. */
  accessibleLabel?: string;
  /** Accessible name of the close button. */
  closeButtonLabel?: string;
}

export const DEFAULT_MODAL_CONFIG: Required<ModalConfig> = {
  hasBackdrop: true,
  closesOnBackdropClick: true,
  hasCloseButton: true,
  closesOnEscapeKey: true,
  locksBodyScroll: true,
  backdropClass: '',
  modalClass: '',
  accessibleLabel: '',
  closeButtonLabel: 'Close',
};
