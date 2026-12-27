import { batch, createMemo, createSignal, onCleanup } from 'solid-js';
import type { Accessor } from 'solid-js';

export interface VirtualRange {
  start: number;
  end: number;
}

export interface UseVirtualWindowOptions {
  count: Accessor<number>;
  /** Fixed item size in pixels */
  itemSize: Accessor<number>;
  /** Extra items to render before/after the visible window */
  overscan?: number;
  /** Opt into directional buffering. Total extra rows, with overscan as the minimum per side. */
  directionalOverscanLimit?: Accessor<number>;
}

export interface UseVirtualWindowReturn {
  /** Attach to the scroll container element */
  scrollRef: (el: HTMLElement | null) => void;
  /** Call this from the scroll container's onScroll handler */
  onScroll: () => void;
  /** Last offset read from a visible scrollport, before any subsequent layout change. */
  scrollOffset: Accessor<number>;
  /** Keep the painted origin and mounted rows in sync when a filter shortens the collection. */
  effectiveOffset: Accessor<number>;
  /** Read a deliberate layout correction before the browser's next paint. */
  refresh: () => void;
  range: Accessor<VirtualRange>;
  paddingTop: Accessor<number>;
  paddingBottom: Accessor<number>;
  totalSize: Accessor<number>;
}

/**
 * Lightweight fixed-size virtual window.
 *
 * Unlike the chat virtual list (variable-height), this keeps O(1) math per scroll update and
 * is intended for very large collections (e.g. 10k items in FileBrowser).
 */
export function useVirtualWindow(options: UseVirtualWindowOptions): UseVirtualWindowReturn {
  const overscan = options.overscan ?? 8;

  let scrollEl: HTMLElement | null = null;
  let resizeObserver: ResizeObserver | null = null;
  let rafId: number | null = null;

  const [scrollTop, setScrollTop] = createSignal(0);
  const [viewportSize, setViewportSize] = createSignal(0);

  const readScroll = () => {
    // Preserve the last rendered range while an ancestor hides the retained view.
    // Reading zero here would discard its visible rows and scroll anchor on every switch.
    if (!scrollEl || scrollEl.getClientRects().length === 0) return;
    const { scrollTop, clientHeight } = scrollEl;
    batch(() => {
      setScrollTop(scrollTop);
      setViewportSize(clientHeight);
    });
  };

  const onScroll = () => {
    if (!scrollEl) return;
    if (rafId !== null) return;

    if (typeof requestAnimationFrame === 'undefined') {
      readScroll();
      return;
    }

    rafId = requestAnimationFrame(() => {
      rafId = null;
      readScroll();
    });
  };

  // A scroll can arrive before the compositor has received the next set of rows.
  // Keep a reserve on both sides and move the window in steps. Derive direction
  // from the last refill so tiny reversals do not swap the two buffers.
  let anchor = 0;
  const geometry = createMemo(() => ({
    count: options.count(),
    size: options.itemSize(),
    viewport: viewportSize(),
    limit: options.directionalOverscanLimit?.(),
  }));
  let lastGeometry: ReturnType<typeof geometry> | undefined;
  const effectiveOffset = createMemo(() => {
    const { count, size, viewport, limit } = geometry();
    return limit === undefined ? scrollTop() : Math.max(0, Math.min(scrollTop(), count * size - viewport));
  });
  const range = createMemo<VirtualRange>((previous) => {
    const current = geometry();
    const { count, size, viewport, limit } = current;
    const unchanged = current === lastGeometry;
    lastGeometry = current;

    if (count <= 0 || size <= 0) return { start: 0, end: 0 };

    const top = effectiveOffset();
    const first = Math.floor(top / size);
    const last = Math.ceil((top + viewport) / size);
    if (limit === undefined || viewport <= 0) {
      return { start: Math.max(0, first - overscan), end: Math.min(count, last + overscan) };
    }

    const budget = Math.max(2 * overscan, Math.floor(limit));
    const rows = viewport / size;
    const trailingScreens = 1.25;
    const leadingScreens = 2.75;
    const trailingLimit = Math.floor(budget * trailingScreens / (trailingScreens + leadingScreens));
    const behind = Math.max(overscan, Math.min(Math.ceil(trailingScreens * rows), trailingLimit));
    const ahead = Math.max(overscan, Math.min(Math.ceil(leadingScreens * rows), budget - behind));
    const step = Math.min(viewport / 2, behind * size / 2);
    if (unchanged && previous && Math.abs(top - anchor) < step) return previous;

    const forward = top >= anchor;
    anchor = top;
    const start = Math.max(0, first - (forward ? behind : ahead));
    const end = Math.min(count, last + (forward ? ahead : behind));
    if (previous?.start === start && previous.end === end) return previous;
    return { start, end };
  });

  const paddingTop = createMemo(() => range().start * options.itemSize());
  const paddingBottom = createMemo(() => {
    const count = options.count();
    return Math.max(0, count - range().end) * options.itemSize();
  });

  const totalSize = createMemo(() => options.count() * options.itemSize());

  const scrollRef = (el: HTMLElement | null) => {
    if (scrollEl === el) return;

    resizeObserver?.disconnect();
    resizeObserver = null;

    scrollEl = el;
    if (!scrollEl) return;
    readScroll();
    if (typeof ResizeObserver === 'undefined') return;

    resizeObserver = new ResizeObserver(() => readScroll());
    resizeObserver.observe(scrollEl);
  };

  onCleanup(() => {
    resizeObserver?.disconnect();
    if (rafId !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  });

  return { scrollRef, onScroll, scrollOffset: scrollTop, effectiveOffset, refresh: readScroll, range, paddingTop, paddingBottom, totalSize };
}
