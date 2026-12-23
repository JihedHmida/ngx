export enum CloseState {
  EXITED = 'EXITED',
  BACKDROP_DISMISS = 'BACKDROP_DISMISS',
  CLOSE_BUTTON = 'CLOSE_BUTTON',
  ESCAPE = 'ESCAPE',
  SUBMITTED = 'SUBMITTED',
  CANCELLED = 'CANCELLED',
}

export interface CloseResult<ResultData = unknown> {
  state: CloseState;
  data?: ResultData;
}

/** Close states caused by the visitor leaving the modal without answering it. */
export const USER_DISMISS_STATES: readonly CloseState[] = [CloseState.BACKDROP_DISMISS, CloseState.ESCAPE, CloseState.CLOSE_BUTTON];
