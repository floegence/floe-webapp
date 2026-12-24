import { createEffect, createSignal, onCleanup, untrack, type Accessor } from 'solid-js';
import { deferAfterPaint, deferNonBlocking } from './defer';

export type UIFirstSelectionPhase =
  | 'requested'
  | 'intent_presented'
  | 'commit_started'
  | 'committed'
  | 'content_presented'
  | 'cancelled';

export interface UIFirstSelectionEvent<T, M = undefined> {
  phase: UIFirstSelectionPhase;
  value: T;
  metadata: M | undefined;
  transactionId: number;
  startedAt: number;
  timestamp: number;
  elapsedMs: number;
}

export interface CreateUIFirstSelectionOptions<T, M = undefined> {
  committed: Accessor<T>;
  commit: (value: T, metadata: M | undefined) => void;
  equals?: (left: T, right: T) => boolean;
  /** Run the deferred commit even when the requested value already equals canonical state. */
  commitEqualRequests?: boolean;
  onEvent?: (event: UIFirstSelectionEvent<T, M>) => void;
  /** Coalesce reusable targets into the frame that paints the selected control. */
  commitBeforePaint?: (value: T, metadata: M | undefined) => boolean;
  scheduleAfterPaint?: (callback: () => void) => void;
}

export interface UIFirstSelectionController<T, M = undefined> {
  visual: Accessor<T>;
  committed: Accessor<T>;
  pending: Accessor<boolean>;
  preview: (value: T) => void;
  resetPreview: () => void;
  request: (value: T, metadata?: M) => void;
  commitNow: (value: T, metadata?: M) => void;
  cancel: () => void;
}

type SelectionTransaction<T, M> = {
  id: number;
  value: T;
  metadata: M | undefined;
  startedAt: number;
  committing: boolean;
};

function now(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

export function createUIFirstSelection<T, M = undefined>(
  options: CreateUIFirstSelectionOptions<T, M>,
): UIFirstSelectionController<T, M> {
  const equals = options.equals ?? Object.is;
  const scheduleAfterPaint = options.scheduleAfterPaint ?? deferAfterPaint;
  let observedCanonical = untrack(options.committed);
  const [visual, setVisual] = createSignal<T>(observedCanonical, { equals });
  const [pending, setPending] = createSignal(false);
  let transaction: SelectionTransaction<T, M> | null = null;
  let nextTransactionId = 1;
  let revision = 0;
  let disposed = false;
  let previewed = false;

  const emit = (phase: UIFirstSelectionPhase, current: SelectionTransaction<T, M>) => {
    const timestamp = now();
    options.onEvent?.({
      phase,
      value: current.value,
      metadata: current.metadata,
      transactionId: current.id,
      startedAt: current.startedAt,
      timestamp,
      elapsedMs: Math.max(0, timestamp - current.startedAt),
    });
  };

  const cancelTransaction = (resetVisual: boolean) => {
    // Cancellation observers can synchronously issue a newer request, even
    // one for the canonical value that has no pending transaction.
    const token = ++revision;
    const current = transaction;
    transaction = null;
    previewed = false;
    setPending(false);
    if (current) emit('cancelled', current);
    if (resetVisual && !disposed && token === revision) setVisual(() => options.committed());
    return token;
  };

  const request = (value: T, metadata?: M) => {
    if (disposed) return;
    const token = transaction ? cancelTransaction(false) : ++revision;
    if (disposed || token !== revision) return;
    previewed = false;
    setVisual(() => value);
    if (disposed || token !== revision) return;

    if (equals(value, options.committed()) && !options.commitEqualRequests) {
      setPending(false);
      return;
    }

    const current: SelectionTransaction<T, M> = {
      id: nextTransactionId,
      value,
      metadata,
      startedAt: now(),
      committing: false,
    };
    nextTransactionId += 1;
    transaction = current;
    setPending(true);
    if (disposed || token !== revision) return;
    emit('requested', current);

    const isCurrent = () => !disposed && transaction === current;
    const commit = (joint: boolean) => {
      if (!isCurrent()) return;
      if (!joint) emit('intent_presented', current);
      if (!isCurrent()) return;
      emit('commit_started', current);
      if (!isCurrent()) return;
      current.committing = true;
      options.commit(current.value, current.metadata);
      current.committing = false;
      if (!isCurrent()) return;
      emit('committed', current);

      if (!isCurrent()) return;
      // Joint commits already run inside rAF. Report the next paint opportunity
      // after this callback, without waiting through another animation frame.
      const after = joint && !options.scheduleAfterPaint ? deferNonBlocking : scheduleAfterPaint;
      after(() => {
        if (!isCurrent()) return;
        if (joint) emit('intent_presented', current);
        if (!isCurrent()) return;
        emit('content_presented', current);
        if (!isCurrent()) return;
        transaction = null;
        setPending(false);
        if (token === revision && !disposed) setVisual(() => options.committed());
      });
    };
    if (typeof requestAnimationFrame !== 'undefined' && options.commitBeforePaint?.(value, metadata)) {
      requestAnimationFrame(() => {
        if (!isCurrent()) return;
        // A retained view may have been removed or the shell may have changed mode.
        if (!options.commitBeforePaint?.(value, metadata)) return cancelTransaction(true);
        commit(true);
      });
    } else {
      scheduleAfterPaint(() => commit(false));
    }
  };

  const commitNow = (value: T, metadata?: M) => {
    if (disposed) return;
    const token = cancelTransaction(false);
    if (disposed || token !== revision) return;
    setVisual(() => value);
    if (disposed || token !== revision) return;
    if (!equals(value, options.committed())) options.commit(value, metadata);
    if (token === revision && !disposed) setVisual(() => options.committed());
  };

  createEffect(() => {
    const canonical = options.committed();
    const canonicalChanged = !equals(canonical, observedCanonical);
    observedCanonical = canonical;
    const current = transaction;
    if (current && current.committing && equals(canonical, current.value)) return;
    if (current && canonicalChanged && !equals(canonical, current.value)) {
      if (cancelTransaction(false) !== revision) return;
    }
    if (!transaction || !equals(canonical, transaction.value)) {
      previewed = false;
      setVisual(() => canonical);
    }
  });

  onCleanup(() => {
    disposed = true;
    cancelTransaction(false);
  });

  return {
    visual,
    committed: options.committed,
    pending,
    preview: (value: T) => {
      if (disposed || transaction) return;
      previewed = true;
      setVisual(() => value);
    },
    resetPreview: () => {
      if (disposed || !previewed || transaction) return;
      previewed = false;
      setVisual(() => options.committed());
    },
    request,
    commitNow,
    cancel: () => cancelTransaction(true),
  };
}
