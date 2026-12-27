import { createEffect, createMemo, untrack, type Accessor, type JSX } from 'solid-js';
import type { UseVirtualWindowReturn } from '../../hooks/useVirtualWindow';

// The browser can clamp scrollTop as soon as rows reflow. Map the offset from
// the last measured layout, retaining the same file and fractional row position.
export function createFileScrollAnchor(
  viewport: () => HTMLElement | null,
  window: UseVirtualWindowReturn,
  pitch: Accessor<number>,
  columns: Accessor<number> = () => 1
) {
  let priorPitch = untrack(pitch);
  let priorColumns = untrack(columns);
  createEffect(() => {
    const nextPitch = pitch();
    const nextColumns = columns();
    const el = viewport();
    if (el && (priorPitch !== nextPitch || priorColumns !== nextColumns)) {
      const position = untrack(window.scrollOffset) / priorPitch;
      const row = Math.floor(position);
      const nextRow = Math.floor((row * priorColumns) / nextColumns);
      el.scrollTop = (nextRow + position - row) * nextPitch;
      window.onScroll();
    }
    priorPitch = nextPitch;
    priorColumns = nextColumns;
  });
}

// Let native scrolling advance within a painted band. During a larger fling,
// sticky bounds stop the compositor exposing unpainted space before the next
// commit. The spacer and inverse translation cancel at every settled offset.
// Keep one set of buttons in the native scrollport for focus, reveal and drag.
const TRAVEL_PX = 120;

export function FileVirtualContent(props: {
  window: UseVirtualWindowReturn;
  gap?: number;
  children: JSX.Element;
}) {
  const height = () => Math.max(0, props.window.totalSize() - (props.gap ?? 0));
  const anchor = createMemo<number>(previous => {
    const top = Math.max(0, Math.min(height(), props.window.scrollOffset()));
    return previous <= height() && Math.abs(previous - top) < TRAVEL_PX / 2 ? previous : top;
  }, 0);
  return (
    <div style={{
      height: `${height()}px`,
      overflow: 'clip',
      'overflow-anchor': 'none',
      // Preserve the keyboard ring in the grid's existing outer padding.
      'overflow-clip-margin': props.gap ? '4px' : undefined,
    }}>
      <div aria-hidden="true" style={{ height: `${anchor()}px` }} />
      <div style={{ position: 'sticky', height: '0', top: `-${TRAVEL_PX}px`, bottom: `calc(100% - ${TRAVEL_PX}px)` }}>
        <div style={{ transform: `translateY(${-anchor()}px)` }}>{props.children}</div>
      </div>
    </div>
  );
}
