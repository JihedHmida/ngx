import { ComponentRef } from '@angular/core';
import { Observable, ReplaySubject, Subject } from 'rxjs';
import { filter } from 'rxjs/operators';
import { CloseResult, CloseState, USER_DISMISS_STATES } from './close-state';

export class ModalRef<ContentComponent = unknown, ResultData = unknown> {
  private readonly afterOpenedSubject = new ReplaySubject<void>(1);
  private readonly beforeClosedSubject = new Subject<void>();
  private readonly afterClosedSubject = new ReplaySubject<CloseResult<ResultData>>(1);
  private hasClosed = false;

  readonly afterOpened$ = this.afterOpenedSubject.asObservable();
  readonly beforeClosed$ = this.beforeClosedSubject.asObservable();
  readonly afterClosed$ = this.afterClosedSubject.asObservable();

  constructor(
    readonly id: number,
    readonly contentRef: ComponentRef<ContentComponent>,
  ) {}

  get componentInstance(): ContentComponent {
    return this.contentRef.instance;
  }

  get isClosed(): boolean {
    return this.hasClosed;
  }

  close(data?: ResultData, state: CloseState = CloseState.EXITED): void {
    if (this.hasClosed) return;
    this.hasClosed = true;
    this.beforeClosedSubject.next();
    this.beforeClosedSubject.complete();
    this.afterClosedSubject.next({ state, data });
    this.afterClosedSubject.complete();
  }

  submit(data?: ResultData): void {
    this.close(data, CloseState.SUBMITTED);
  }

  cancel(data?: ResultData): void {
    this.close(data, CloseState.CANCELLED);
  }

  notifyAfterOpened(): void {
    this.afterOpenedSubject.next();
    this.afterOpenedSubject.complete();
  }

  onState(state: CloseState): Observable<CloseResult<ResultData>> {
    return this.afterClosed$.pipe(filter((result) => result.state === state));
  }

  onSubmitted(): Observable<CloseResult<ResultData>> {
    return this.onState(CloseState.SUBMITTED);
  }

  onCancelled(): Observable<CloseResult<ResultData>> {
    return this.onState(CloseState.CANCELLED);
  }

  onEscaped(): Observable<CloseResult<ResultData>> {
    return this.onState(CloseState.ESCAPE);
  }

  onBackdropDismiss(): Observable<CloseResult<ResultData>> {
    return this.onState(CloseState.BACKDROP_DISMISS);
  }

  onUserDismissed(): Observable<CloseResult<ResultData>> {
    return this.afterClosed$.pipe(filter((result) => USER_DISMISS_STATES.includes(result.state)));
  }
}

/** Variance-free reference used inside the library, where the content and result types are unknown. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyModalRef = ModalRef<any, any>;
