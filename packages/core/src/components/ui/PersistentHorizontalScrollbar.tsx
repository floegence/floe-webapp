import {
  Show,
  createEffect,
  createMemo,
  createSignal,
  createUniqueId,
  onCleanup,
  splitProps,
  untrack,
  type JSX,
} from 'solid-js';
import { cn } from '../../utils/cn';
import { LOCAL_INTERACTION_SURFACE_ATTR } from './localInteractionSurface';

type ScrollbarAttributes = Omit<
  JSX.HTMLAttributes<HTMLDivElement>,
  'children' | 'onScroll' | 'onKeyDown' | 'onPointerDown'
>;

export interface PersistentHorizontalScrollbarProps extends ScrollbarAttributes {
  /** The real, constrained left-to-right scroll viewport. Native scrolling remains authoritative. */
  viewport: HTMLElement | undefined;
  'aria-label': string;
}

export interface OverlayScrollbarsProps extends ScrollbarAttributes {
  /** Render as the first child of this native block scroll container. */
  viewport: HTMLElement | undefined;
  /** Omit for a vertical-only viewport with clipped horizontal content. */
  horizontalLabel?: string;
  verticalLabel: string;
}

const emptyAxis = { size: 0, maximum: 0, offset: 0 };
type Axis = typeof emptyAxis;

function axis(size: number, extent: number, offset: number): Axis {
  const maximum = Math.max(0, extent - size);
  return { size, maximum, offset: Math.min(maximum, Math.max(0, offset)) };
}

function createScrollMetrics(viewport: () => HTMLElement | undefined, marker: string) {
  const generatedId = createUniqueId();
  const [horizontal, setHorizontal] = createSignal(emptyAxis);
  const [vertical, setVertical] = createSignal(emptyAxis);
  const [height, setHeight] = createSignal(0);
  const sync = () => {
    const el = viewport();
    const x = el ? axis(el.clientWidth, el.scrollWidth, el.scrollLeft) : emptyAxis;
    const y = el ? axis(el.clientHeight, el.scrollHeight, el.scrollTop) : emptyAxis;
    setHorizontal(x);
    setVertical(y);
  };
  createEffect(() => {
    const el = viewport();
    if (!el) return sync();
    // Leave native controls intact when the viewport cannot be observed.
    if (typeof ResizeObserver === 'undefined') return;
    const previous = el.getAttribute(marker);
    if (!el.id) el.id = generatedId;
    el.setAttribute(marker, 'true');
    let frame: number | undefined;
    const schedule = () => {
      if (frame !== undefined) return;
      frame = requestAnimationFrame(() => {
        frame = undefined;
        sync();
      });
    };
    const resize = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === el) setHeight(entry.contentRect.height);
      }
      schedule();
    });
    const observeContent = () => {
      resize.disconnect();
      resize.observe(el);
      for (const child of el.children) resize.observe(child);
      schedule();
    };
    const mutations = new MutationObserver((records) => {
      if (records.some((record) => record.target === el)) observeContent();
      else schedule();
    });
    mutations.observe(el, { childList: true, subtree: true, characterData: true });
    el.addEventListener('scroll', sync, { passive: true });
    observeContent();
    onCleanup(() => {
      if (frame !== undefined) cancelAnimationFrame(frame);
      resize.disconnect();
      mutations.disconnect();
      el.removeEventListener('scroll', sync);
      if (el.id === generatedId) el.removeAttribute('id');
      if (previous === null) el.removeAttribute(marker);
      else el.setAttribute(marker, previous);
    });
  });
  return { horizontal, vertical, height, sync };
}

function Scrollbar(props: {
  viewport: HTMLElement;
  metrics: Axis;
  sync: () => void;
  vertical?: boolean;
  attributes?: ScrollbarAttributes;
  label: string;
}) {
  const vertical = untrack(() => props.vertical);
  const orientation = vertical ? 'vertical' : 'horizontal';
  let track!: HTMLDivElement;
  let thumb!: HTMLDivElement;
  const [length, setLength] = createSignal(0);
  createEffect(() => {
    const resize = new ResizeObserver(() =>
      setLength(vertical ? track.clientHeight : track.clientWidth)
    );
    resize.observe(track);
    onCleanup(() => resize.disconnect());
  });
  const size = createMemo(() => {
    const { size, maximum } = props.metrics;
    const minimum = Math.min(0.8, 28 / Math.max(1, length()));
    return 100 * Math.max(minimum, size / (size + maximum));
  });
  const start = () => (props.metrics.offset / props.metrics.maximum) * (100 - size());
  const scrollTo = (offset: number) => {
    const value = Math.max(0, Math.min(props.metrics.maximum, offset));
    if (vertical) props.viewport.scrollTop = value;
    else props.viewport.scrollLeft = value;
    props.sync();
  };
  const coordinate = (event: PointerEvent) => (vertical ? event.clientY : event.clientX);
  const dimension = vertical ? 'height' : 'width';
  const origin = vertical ? 'top' : 'left';
  // Pointer deltas and travel are both in rendered pixels, even on a scaled canvas.
  const travel = () =>
    Math.max(
      1,
      track.getBoundingClientRect()[dimension] - thumb.getBoundingClientRect()[dimension]
    );
  let drag: { pointer: number; start: number; offset: number } | undefined;
  const press = (event: PointerEvent) => {
    if (event.button !== 0 || drag) return;
    event.preventDefault();
    event.stopPropagation();
    track.focus({ preventScroll: true });
    if (event.target === thumb) {
      thumb.setPointerCapture(event.pointerId);
      drag = { pointer: event.pointerId, start: coordinate(event), offset: props.metrics.offset };
      track.dataset.dragging = 'true';
    } else {
      const position =
        coordinate(event) -
        track.getBoundingClientRect()[origin] -
        thumb.getBoundingClientRect()[dimension] / 2;
      scrollTo((position / travel()) * props.metrics.maximum);
    }
  };
  const move = (event: PointerEvent) => {
    if (drag?.pointer !== event.pointerId) return;
    scrollTo(drag.offset + ((coordinate(event) - drag.start) / travel()) * props.metrics.maximum);
  };
  const release = (event: PointerEvent) => {
    if (drag?.pointer !== event.pointerId) return;
    drag = undefined;
    delete track.dataset.dragging;
    if (thumb.hasPointerCapture(event.pointerId)) thumb.releasePointerCapture(event.pointerId);
  };
  const keyDown = (event: KeyboardEvent) => {
    const { offset, maximum, size } = props.metrics;
    const positions: Record<string, number> = {
      [vertical ? 'ArrowUp' : 'ArrowLeft']: offset - 48,
      [vertical ? 'ArrowDown' : 'ArrowRight']: offset + 48,
      Home: 0,
      End: maximum,
      PageUp: offset - size,
      PageDown: offset + size,
    };
    if (!Object.hasOwn(positions, event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    scrollTo(positions[event.key]);
  };
  return (
    <div
      ref={track}
      {...{ [LOCAL_INTERACTION_SURFACE_ATTR]: 'true' }}
      {...props.attributes}
      aria-label={props.label}
      aria-controls={props.viewport.id}
      aria-orientation={orientation}
      aria-valuemax={Math.round(props.metrics.maximum)}
      aria-valuemin="0"
      aria-valuenow={Math.round(props.metrics.offset)}
      data-floe-horizontal-scrollbar={!vertical ? 'true' : undefined}
      data-floe-vertical-scrollbar={vertical ? 'true' : undefined}
      role="scrollbar"
      tabIndex={0}
      class={cn('floe-scrollbar', `floe-${orientation}-scrollbar`, props.attributes?.class)}
      onKeyDown={keyDown}
      onPointerDown={press}
    >
      <div
        ref={thumb}
        aria-hidden="true"
        data-floe-horizontal-scrollbar-thumb={!vertical ? 'true' : undefined}
        data-floe-vertical-scrollbar-thumb={vertical ? 'true' : undefined}
        class={`floe-scrollbar-thumb floe-${orientation}-scrollbar-thumb`}
        onPointerMove={move}
        onPointerUp={release}
        onPointerCancel={release}
        onLostPointerCapture={release}
        style={{ [origin]: `${start()}%`, [dimension]: `${size()}%` }}
      />
    </div>
  );
}

/** Standalone horizontal control for existing flex-column layouts. */
export function PersistentHorizontalScrollbar(allProps: PersistentHorizontalScrollbarProps) {
  const [props, attributes] = splitProps(allProps, ['viewport', 'aria-label']);
  const metrics = createScrollMetrics(() => props.viewport, 'data-floe-horizontal-scroll-viewport');
  return (
    <Show when={metrics.horizontal().maximum > 1 && props.viewport}>
      {(viewport) => (
        <Scrollbar
          viewport={viewport()}
          metrics={metrics.horizontal()}
          sync={metrics.sync}
          label={props['aria-label']}
          attributes={attributes}
        />
      )}
    </Show>
  );
}

/** A zero-height sticky layer keeps both controls inside the native wheel and touch owner. */
export function OverlayScrollbars(allProps: OverlayScrollbarsProps) {
  const [props, rest] = splitProps(allProps, [
    'viewport',
    'horizontalLabel',
    'verticalLabel',
    'class',
  ]);
  const metrics = createScrollMetrics(() => props.viewport, 'data-floe-overlay-scroll-viewport');
  const wide = () => metrics.horizontal().maximum > 0 && props.horizontalLabel;
  const tall = () => metrics.vertical().maximum > 0;
  return (
    <Show when={(Boolean(wide()) || tall()) && props.viewport}>
      {(viewport) => (
        <div
          {...rest}
          class={cn('floe-scrollbar-overlay', props.class)}
          data-both={(wide() && tall()) || undefined}
        >
          <div style={{ height: `${metrics.height()}px` }}>
            <Show when={wide()}>
              {(label) => (
                <Scrollbar
                  viewport={viewport()}
                  metrics={metrics.horizontal()}
                  sync={metrics.sync}
                  label={label()}
                />
              )}
            </Show>
            <Show when={tall()}>
              <Scrollbar
                viewport={viewport()}
                metrics={metrics.vertical()}
                sync={metrics.sync}
                label={props.verticalLabel}
                vertical
              />
            </Show>
          </div>
        </div>
      )}
    </Show>
  );
}
