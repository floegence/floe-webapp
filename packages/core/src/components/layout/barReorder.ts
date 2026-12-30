import { createEffect, createMemo, createSignal, onCleanup, untrack } from 'solid-js';
import { startPointerSession, type PointerSessionController } from '../ui/pointerSession';

const RAIL_HOLD_MS = 200;
const RAIL_DRAG_THRESHOLD_PX = 10;
const RAIL_CLICK_SLOP_PX = 12;
const sameBarOrder = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((key, index) => key === b[index]);

export type BarDropPosition = Readonly<{ key: string; edge: 'before' | 'after'; order: string[] }>;
export type BarDragTranslation = Readonly<{ key: string; x: number; y: number }>;
export const sameBarDropPosition = (a: BarDropPosition | undefined, b: BarDropPosition | undefined) =>
  a === b || Boolean(a && b && a.key === b.key && a.edge === b.edge && sameBarOrder(a.order, b.order));

/** Read untransformed slots once per gesture, never from animated neighbors on each move. */
export function measureBarSlots(elements: ReadonlyMap<string, HTMLElement>, axis: 'x' | 'y'): ReadonlyMap<string, number> {
  return new Map([...elements].map(([key, element]) => {
    const rect = element.getBoundingClientRect();
    const transform = getComputedStyle(element).transform;
    const matrix = typeof DOMMatrix === 'function' ? new DOMMatrix(transform === 'none' ? undefined : transform) : undefined;
    return [key, axis === 'x' ? rect.left - (matrix?.m41 ?? 0) + rect.width / 2 : rect.top - (matrix?.m42 ?? 0) + rect.height / 2];
  }));
}

/** A placement proposal only; owners commit order after a completed gesture. */
export function barDropPosition(
  keys: readonly string[], source: string, elements: ReadonlyMap<string, HTMLElement>,
  axis: 'x' | 'y', coordinate: number,
  slots?: ReadonlyMap<string, number>,
): BarDropPosition | undefined {
  const remaining = keys.filter(key => key !== source && elements.has(key));
  if (!keys.includes(source) || !remaining.length) return undefined;
  let index = remaining.findIndex(key => {
    if (slots?.has(key)) return coordinate < slots.get(key)!;
    const element = elements.get(key)!;
    const bounds = element.getBoundingClientRect();
    const transform = getComputedStyle(element).transform;
    const matrix = typeof DOMMatrix === 'function' ? new DOMMatrix(transform === 'none' ? undefined : transform) : undefined;
    return coordinate < (axis === 'x' ? bounds.left - (matrix?.m41 ?? 0) + bounds.width / 2 : bounds.top - (matrix?.m42 ?? 0) + bounds.height / 2);
  });
  if (index < 0) index = remaining.length;
  const order = [...remaining]; order.splice(index, 0, source);
  return { key: remaining[Math.min(index, remaining.length - 1)], edge: index === remaining.length ? 'after' : 'before', order };
}

export function keyboardBarOrder(keys: readonly string[], source: string, event: KeyboardEvent, axis: 'x' | 'y'): string[] | undefined {
  if (!event.altKey || !event.shiftKey || event.ctrlKey || event.metaKey || event.isComposing) return;
  const direction = event.key === (axis === 'x' ? 'ArrowLeft' : 'ArrowUp') ? -1
    : event.key === (axis === 'x' ? 'ArrowRight' : 'ArrowDown') ? 1 : 0;
  const index = keys.indexOf(source);
  if (!direction || index < 0) return;
  event.preventDefault(); event.stopPropagation();
  const next = Math.max(0, Math.min(keys.length - 1, index + direction));
  if (index === next) return;
  const order = [...keys]; order.splice(index, 1); order.splice(next, 0, source);
  return order;
}

/** Activity rails own their pointer session; Dock shares the proposal with its canvas gesture. */
export function createBarReorder(options: {
  keys: () => readonly string[];
  elements: Map<string, HTMLElement>;
  onReorder: () => ((keys: string[]) => void) | undefined;
  container: () => HTMLElement | undefined;
}) {
  // Refreshing labels or badges must not cancel a press on the same keyed button.
  const keys = createMemo(options.keys, undefined, { equals: sameBarOrder });
  const [pressed, setPressed] = createSignal<string>();
  const [held, setHeld] = createSignal<string>();
  const [dragging, setDragging] = createSignal<string>();
  const [position, setPosition] = createSignal<BarDropPosition | undefined>(undefined, { equals: sameBarDropPosition });
  const [translation, setTranslation] = createSignal<BarDragTranslation>();
  let session: PointerSessionController | undefined;
  let press: { owner: HTMLElement; reorderable: boolean } | undefined;
  let suppressClick = false;
  const cancel = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || !session) return;
    event.preventDefault(); event.stopPropagation(); session.stop({ commit: false });
  };
  createEffect(() => {
    keys(); options.onReorder();
    // Fixed controls retain native targeting across unrelated rail updates.
    if (press?.reorderable) session?.stop({ commit: false });
  });
  onCleanup(() => session?.stop({ commit: false }));
  const commit = (key: string, order: string[]) => {
    options.onReorder()?.(order);
    options.elements.get(key)?.focus({ preventScroll: true });
  };
  return {
    pressed, held, dragging, position, translation,
    keyDown(key: string, event: KeyboardEvent) {
      if (!options.onReorder()) return;
      const order = keyboardBarOrder(keys(), key, event, 'y');
      if (order) commit(key, order);
    },
    consumeClick(event: MouseEvent) {
      const suppressed = suppressClick && event.detail !== 0;
      suppressClick = false;
      return suppressed;
    },
    clearFeedback(owner: HTMLElement) {
      if (press?.owner === owner) setPressed(undefined);
    },
    release(owner: HTMLElement) {
      if (press?.owner === owner) session?.stop({ commit: false });
    },
    begin(key: string, event: PointerEvent, reorderable: boolean) {
      if (event.button !== 0 || event.isPrimary === false) return;
      session?.stop({ commit: false });
      suppressClick = false;
      const owner = event.currentTarget as HTMLElement;
      press = { owner, reorderable };
      setPressed(key);
      const finish = () => {
        session = undefined;
        press = undefined;
        owner.ownerDocument.removeEventListener('keydown', cancel, true);
        setPressed(undefined);
      };
      const inside = (x: number, y: number, slop = 0) => {
        const rect = owner.getBoundingClientRect();
        if (slop) return x >= rect.left - slop && x <= rect.right + slop && y >= rect.top - slop && y <= rect.bottom + slop;
        return x >= rect.left && x < rect.right && y >= rect.top && y < rect.bottom;
      };
      // Fixed buttons keep native click targeting. Only a sortable rail captures the pointer.
      owner.ownerDocument.addEventListener('keydown', cancel, true);
      if (!reorderable) {
        session = startPointerSession({
          pointerEvent: event, ownerDocument: owner.ownerDocument,
          onMove: point => setPressed(inside(point.clientX, point.clientY) ? key : undefined),
          onEnd: ({ reason }) => {
            finish();
            suppressClick = reason !== 'pointer_up' && reason !== 'buttons_released';
          },
        });
        return;
      }
      const startX = event.clientX, startY = event.clientY;
      // Only a stationary hold arms sorting. Navigation never waits for this timer.
      const hold = setTimeout(() => setHeld(key), RAIL_HOLD_MS);
      const rail = options.container();
      const measureDrag = (ownerRect: DOMRect) => {
        const transform = getComputedStyle(owner).transform;
        const initial = typeof DOMMatrix === 'function' ? new DOMMatrix(transform === 'none' ? undefined : transform) : undefined;
        return {
          ownerRect, initialY: initial?.m42 ?? 0,
          slots: measureBarSlots(options.elements, 'y'), startScroll: rail?.scrollTop ?? 0,
        };
      };
      let pointerX = startX, pointerY = startY;
      let drag: ReturnType<typeof measureDrag> | undefined;
      let scrollFrame = 0;
      const update = (x: number, y: number) => {
        pointerX = x; pointerY = y;
        if (!drag) {
          if (held() !== key) {
            if (Math.max(Math.abs(x - startX), Math.abs(y - startY)) >= RAIL_DRAG_THRESHOLD_PX) clearTimeout(hold);
            return;
          }
          if (Math.abs(y - startY) < RAIL_DRAG_THRESHOLD_PX) return;
          drag = measureDrag(owner.getBoundingClientRect());
          setHeld(undefined);
          setDragging(key);
          scrollFrame = requestAnimationFrame(scroll);
        }
        const { ownerRect, initialY, slots, startScroll } = drag;
        const rect = rail?.getBoundingClientRect();
        const scrollDelta = (rail?.scrollTop ?? 0) - startScroll;
        const top = rect ? Math.max(rect.top, Math.min(rect.bottom - ownerRect.height, ownerRect.top + y - startY)) : ownerRect.top + y - startY;
        setTranslation({ key, x: 0, y: top - ownerRect.top + initialY + scrollDelta });
        setPosition(rect && x >= rect.left - 24 && x <= rect.right + 24 && y >= rect.top && y <= rect.bottom
          ? barDropPosition(keys(), key, options.elements, 'y', y + scrollDelta, slots) : undefined);
      };
      const scroll = () => {
        if (rail) {
          const rect = rail.getBoundingClientRect();
          const distance = pointerY < rect.top + 28 ? pointerY - rect.top - 28
            : pointerY > rect.bottom - 28 ? pointerY - rect.bottom + 28 : 0;
          if (pointerX >= rect.left - 24 && pointerX <= rect.right + 24 && pointerY >= rect.top - 24 && pointerY <= rect.bottom + 24 && distance) {
            const before = rail.scrollTop;
            rail.scrollTop += Math.sign(distance) * Math.min(10, Math.abs(distance) / 3);
            if (rail.scrollTop !== before) update(pointerX, pointerY);
          }
        }
        scrollFrame = requestAnimationFrame(scroll);
      };
      session = startPointerSession({ pointerEvent: event, captureEl: owner,
        onMove: point => {
          update(point.clientX, point.clientY);
          setPressed(!drag && inside(point.clientX, point.clientY) ? key : undefined);
        },
        onEnd: ({ commit: accepted, snapshot, reason }) => {
          accepted &&= reason === 'pointer_up' || reason === 'buttons_released';
          clearTimeout(hold);
          setHeld(undefined);
          // Release may refine a drop, but it can never initiate one.
          if (accepted && drag) update(snapshot.latestClientX, snapshot.latestClientY);
          const proposal = position();
          cancelAnimationFrame(scrollFrame);
          finish();
          setDragging(undefined); setTranslation(undefined); setPosition(undefined);
          // Capture also delivers clicks when the pointer was released outside.
          suppressClick = !accepted || Boolean(drag) || !inside(snapshot.latestClientX, snapshot.latestClientY, RAIL_CLICK_SLOP_PX);
          if (accepted && proposal && !sameBarOrder(keys(), proposal.order)) commit(key, proposal.order);
        },
      });
    },
  };
}

/** Keyed layout motion survives pin/unpin, reorder and interrupted previews. */
export function createBarLayoutMotion(options: {
  keys: () => readonly string[];
  elements: Map<string, HTMLElement>;
  preview: () => readonly string[] | undefined;
  axis: 'x' | 'y';
  drag?: () => BarDragTranslation | undefined;
}) {
  const previous = new Map<string, { left: number; top: number; scrollX: number; scrollY: number }>();
  const animations = new Map<string, Animation>();
  const readScroll = (element: HTMLElement) => {
    let scrollX = 0, scrollY = 0;
    for (let parent = element.parentElement; parent; parent = parent.parentElement) {
      scrollX += parent.scrollLeft; scrollY += parent.scrollTop;
    }
    return { scrollX, scrollY };
  };
  // Remember the last presented scroll offset. Layout may synchronously clamp it
  // when a row disappears; that clamp must not teleport retained icons first.
  const rememberScroll = (event: Event) => {
    for (const [key, before] of previous) {
      const element = options.elements.get(key);
      if (element && event.target instanceof Node && event.target.contains(element))
        previous.set(key, { ...before, ...readScroll(element) });
    }
  };
  if (typeof document !== 'undefined') {
    document.addEventListener('scroll', rememberScroll, true);
    onCleanup(() => document.removeEventListener('scroll', rememberScroll, true));
  }
  let initialized = false;
  let revision = 0;
  const dragKey = createMemo(() => options.drag?.()?.key);
  createEffect(() => {
    const key = dragKey();
    const element = key ? options.elements.get(key) : undefined;
    if (!element) return;
    const previousZIndex = element.style.zIndex, previousCursor = element.style.cursor;
    element.style.zIndex = '1';
    element.style.cursor = 'grabbing';
    onCleanup(() => {
      element.style.zIndex = previousZIndex;
      element.style.cursor = previousCursor;
    });
  });
  createEffect(() => {
    const drag = options.drag?.();
    if (!drag) return;
    const element = options.elements.get(drag.key);
    animations.get(drag.key)?.cancel(); animations.delete(drag.key);
    if (element) element.style.transform = `translate3d(${drag.x}px, ${drag.y}px, 0)`;
  });
  createEffect(() => {
    const keys = [...options.keys()];
    const preview = options.preview();
    const dragging = dragKey();
    const currentRevision = ++revision;
    // Child trigger refs settle after parent effects; sample after that boundary.
    queueMicrotask(() => {
      if (revision !== currentRevision) return;
      const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
      const positions = new Map(keys.flatMap(key => {
        const element = options.elements.get(key);
        if (!element) return [];
        const rect = element.getBoundingClientRect();
        const transform = getComputedStyle(element).transform;
        const matrix = typeof DOMMatrix === 'function' ? new DOMMatrix(transform === 'none' ? undefined : transform) : undefined;
        // Scroll is viewport movement, not a layout change to animate.
        const { scrollX, scrollY } = readScroll(element);
        return [[key, { left: rect.left + scrollX - (matrix?.m41 ?? 0), top: rect.top + scrollY - (matrix?.m42 ?? 0), scrollX, scrollY, dx: matrix?.m41 ?? 0, dy: matrix?.m42 ?? 0 }] as const];
      }));
      for (const key of keys) {
        const element = options.elements.get(key), position = positions.get(key);
        if (!element || !position) continue;
        const before = previous.get(key);
        if (dragging === key) {
          previous.set(key, position);
          const drag = untrack(() => options.drag?.());
          if (drag) element.style.transform = `translate3d(${drag.x}px, ${drag.y}px, 0)`;
          continue;
        }
        const slotKey = preview ? keys[preview.indexOf(key)] : key;
        const slot = positions.get(slotKey) ?? position;
        const dx = options.axis === 'x' ? slot.left - position.left : 0;
        const dy = options.axis === 'y' ? slot.top - position.top : 0;
        animations.get(key)?.cancel(); animations.delete(key);
        element.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
        if (!reduced && initialized && typeof element.animate === 'function') {
          const fromX = before ? before.left - before.scrollX - position.left + position.scrollX + position.dx : dx;
          const fromY = before ? before.top - before.scrollY - position.top + position.scrollY + position.dy : dy;
          if (!before || Math.abs(fromX - dx) + Math.abs(fromY - dy) > .5) {
            const animation = element.animate([
              { transform: `translate3d(${fromX}px, ${fromY}px, 0)`, ...(!before ? { opacity: 0 } : {}) },
              { transform: `translate3d(${dx}px, ${dy}px, 0)`, ...(!before ? { opacity: 1 } : {}) },
            ], { duration: 180, easing: 'cubic-bezier(0.33, 1, 0.68, 1)' });
            animations.set(key, animation);
            animation.onfinish = () => { if (animations.get(key) === animation) animations.delete(key); };
          }
        }
        previous.set(key, position);
      }
      for (const key of previous.keys()) if (!keys.includes(key)) {
        previous.delete(key); animations.get(key)?.cancel(); animations.delete(key);
      }
      initialized = true;
    });
  });
  onCleanup(() => { revision += 1; for (const animation of animations.values()) animation.cancel(); });
}
