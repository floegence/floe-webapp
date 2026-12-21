import { createEffect, createMemo, createSignal, onCleanup, untrack, type Accessor, type JSX } from 'solid-js';
import { cn } from '../../utils/cn';
import {
  DEFAULT_CANVAS_WHEEL_INTERACTIVE_SELECTOR,
  type SurfaceInteractionTargetRole,
  type SurfaceWheelRoutingDecision,
  resolveSurfaceInteractionTargetRole,
  resolveSurfaceWheelRouting,
} from './localInteractionSurface';
import { startPointerSession, type PointerSessionController } from './pointerSession';
import {
  clientToCanvasLocal,
  createViewportFromZoomAnchor,
  localToCanvasWorld,
} from './canvasGeometry';
import { SURFACE_PORTAL_LAYER_ATTR } from './surfacePortalScope';

const DEFAULT_SCALE = 1;
const DEFAULT_MIN_SCALE = 0.45;
const DEFAULT_MAX_SCALE = 2.2;
const DEFAULT_WHEEL_ZOOM_SPEED = 0.0014;
const DEFAULT_PAN_SURFACE_SELECTOR = '[data-floe-canvas-pan-surface="true"]';
const PAN_START_THRESHOLD = 3;

export interface InfiniteCanvasPoint {
  x: number;
  y: number;
  scale: number;
}

export interface InfiniteCanvasContextMenuEvent {
  clientX: number;
  clientY: number;
  localX: number;
  localY: number;
  worldX: number;
  worldY: number;
}

export interface InfiniteCanvasProps {
  children: JSX.Element | ((viewport: Accessor<InfiniteCanvasPoint>) => JSX.Element);
  overlay?: (viewport: Accessor<InfiniteCanvasPoint>) => JSX.Element;
  viewport: InfiniteCanvasPoint;
  onViewportChange?: (viewport: InfiniteCanvasPoint) => void;
  onViewportInteractionStart?: (kind: 'wheel' | 'pan') => void;
  onCanvasContextMenu?: (event: InfiniteCanvasContextMenuEvent) => void;
  onCanvasPointerDown?: (event: PointerEvent) => void;
  ariaLabel?: string;
  class?: string;
  contentClass?: string;
  interactiveSelector?: string;
  panSurfaceSelector?: string;
  wheelInteractiveSelector?: string;
  resolveTargetRole?: (args: {
    target: EventTarget | null;
    interactiveSelector: string;
    panSurfaceSelector: string;
  }) => SurfaceInteractionTargetRole;
  resolveWheelRouting?: (args: {
    target: EventTarget | null;
    disablePanZoom: boolean;
    wheelInteractiveSelector: string;
  }) =>
    | SurfaceWheelRoutingDecision
    | {
        kind: 'local_surface';
        reason: string;
      }
    | {
        kind: 'ignore';
        reason: string;
      };
  minScale?: number;
  maxScale?: number;
  wheelZoomSpeed?: number;
  /** When true, wheel zoom and pan are suppressed. Widgets inside remain interactive. */
  disablePanZoom?: boolean;
}

interface DragState {
  pointerId: number;
  startClientX: number;
  startClientY: number;
  startViewport: InfiniteCanvasPoint;
  moved: boolean;
  startedFromPanSurface: boolean;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function sanitizeViewport(viewport: InfiniteCanvasPoint): InfiniteCanvasPoint {
  return {
    x: Number.isFinite(viewport.x) ? viewport.x : 0,
    y: Number.isFinite(viewport.y) ? viewport.y : 0,
    scale: Number.isFinite(viewport.scale) && viewport.scale > 0 ? viewport.scale : DEFAULT_SCALE,
  };
}

function resolveWheelDelta(event: WheelEvent, root: HTMLDivElement | undefined): number {
  if (event.deltaMode === 1) return event.deltaY * 16;
  if (event.deltaMode === 2) return event.deltaY * (root?.clientHeight ?? window.innerHeight);
  return event.deltaY;
}

export function InfiniteCanvas(props: InfiniteCanvasProps) {
  let spaceHeld = false;
  const [liveViewport, setLiveViewport] = createSignal<InfiniteCanvasPoint>(
    untrack(() => sanitizeViewport(props.viewport))
  );
  const [dragState, setDragState] = createSignal<DragState | null>(null);
  const content = createMemo(() => {
    const value = props.children;
    return typeof value === 'function' ? value(liveViewport) : value;
  });
  let rootRef: HTMLDivElement | undefined;
  let dragSession: PointerSessionController | undefined;
  let pendingPan: InfiniteCanvasPoint | undefined;
  let panFrame: number | undefined;
  const flushPan = () => {
    panFrame = undefined;
    if (pendingPan) setLiveViewport(pendingPan);
    pendingPan = undefined;
  };
  let wheelCommitTimer: number | undefined;
  let pendingWheel: InfiniteCanvasPoint | undefined;
  let wheelFrame: number | undefined;
  const flushWheel = () => {
    if (wheelFrame !== undefined) window.cancelAnimationFrame(wheelFrame);
    wheelFrame = undefined;
    const next = pendingWheel;
    pendingWheel = undefined;
    if (next) setLiveViewport(next);
  };
  const cancelWheel = () => {
    clearWheelCommitTimer();
    pendingWheel = undefined;
    flushWheel();
  };
  let suppressPanSurfaceClick = false;
  let clearPanSurfaceClickTimer: number | undefined;

  const interactiveSelector = () =>
    props.interactiveSelector ?? '[data-floe-canvas-interactive="true"]';
  const panSurfaceSelector = () => props.panSurfaceSelector ?? DEFAULT_PAN_SURFACE_SELECTOR;
  const wheelInteractiveSelector = () =>
    props.wheelInteractiveSelector ?? DEFAULT_CANVAS_WHEEL_INTERACTIVE_SELECTOR;
  const minScale = () => props.minScale ?? DEFAULT_MIN_SCALE;
  const maxScale = () => props.maxScale ?? DEFAULT_MAX_SCALE;
  const wheelZoomSpeed = () => props.wheelZoomSpeed ?? DEFAULT_WHEEL_ZOOM_SPEED;
  const isPanning = () => {
    const current = dragState();
    if (!current) return false;
    if (!current.startedFromPanSurface) return true;
    return current.moved;
  };

  const clearWheelCommitTimer = () => {
    if (wheelCommitTimer === undefined) return;
    window.clearTimeout(wheelCommitTimer);
    wheelCommitTimer = undefined;
  };

  const clearPanSurfaceClickSuppression = () => {
    suppressPanSurfaceClick = false;

    if (clearPanSurfaceClickTimer === undefined) return;
    window.clearTimeout(clearPanSurfaceClickTimer);
    clearPanSurfaceClickTimer = undefined;
  };

  const schedulePanSurfaceClickSuppressionReset = () => {
    if (typeof window === 'undefined') {
      suppressPanSurfaceClick = false;
      return;
    }

    if (clearPanSurfaceClickTimer !== undefined) {
      window.clearTimeout(clearPanSurfaceClickTimer);
    }

    clearPanSurfaceClickTimer = window.setTimeout(() => {
      clearPanSurfaceClickTimer = undefined;
      suppressPanSurfaceClick = false;
    }, 0);
  };

  const commitViewport = (next: InfiniteCanvasPoint) => {
    untrack(() => props.onViewportChange?.(next));
  };

  const scheduleViewportCommit = (next: InfiniteCanvasPoint) => {
    if (typeof window === 'undefined') {
      commitViewport(next);
      return;
    }

    clearWheelCommitTimer();
    wheelCommitTimer = window.setTimeout(() => {
      wheelCommitTimer = undefined;
      flushWheel();
      commitViewport(next);
    }, 90);
  };

  const resolveTargetRole = (target: EventTarget | null) => {
    return (props.resolveTargetRole ?? resolveSurfaceInteractionTargetRole)({
      target,
      interactiveSelector: interactiveSelector(),
      panSurfaceSelector: panSurfaceSelector(),
    });
  };

  const releaseDrag = () => {
    const current = dragState();
    if (!current) return;

    if (panFrame !== undefined) window.cancelAnimationFrame(panFrame);
    flushPan();
    const next = liveViewport();
    setDragState(null);
    dragSession = undefined;

    if (current.startedFromPanSurface && current.moved) {
      suppressPanSurfaceClick = true;
      schedulePanSurfaceClickSuppressionReset();
    }

    commitViewport(next);
  };

  createEffect(() => {
    if (dragState()) return;
    const next = sanitizeViewport(props.viewport);
    // An explicit camera command takes precedence over a deferred wheel commit.
    cancelWheel();
    setLiveViewport(next);
  });

  createEffect(() => {
    const root = rootRef;
    if (!root) return;

    const handleClickCapture = (event: MouseEvent) => {
      if (!suppressPanSurfaceClick || resolveTargetRole(event.target) !== 'pan_surface') return;

      clearPanSurfaceClickSuppression();
      event.preventDefault();
      event.stopPropagation();
    };

    const keyDown = (event: KeyboardEvent) => {
      if (event.code !== 'Space' || event.isComposing) return;
      if (
        event.target instanceof Element &&
        event.target.closest(
          'input, textarea, select, [contenteditable="true"], [contenteditable="plaintext-only"]'
        )
      )
        return;
      spaceHeld = true;
      if (root.contains(event.target as Node)) event.preventDefault();
    };
    const releaseSpace = () => {
      spaceHeld = false;
    };
    document.addEventListener('keydown', keyDown);
    document.addEventListener('keyup', releaseSpace);
    window.addEventListener('blur', releaseSpace);
    const capturePointer = (event: PointerEvent) => {
      if (event.button === 1 || (event.button === 0 && spaceHeld))
        handlePointerDown(event as Parameters<typeof handlePointerDown>[0]);
    };
    root.addEventListener('pointerdown', capturePointer, true);
    root.addEventListener('click', handleClickCapture, true);
    // Explicit `passive: false` — wheel zoom calls preventDefault() to stop
    // the page from scrolling while the user is zooming. Attaching this
    // manually avoids Chrome's "non-passive scroll-blocking listener"
    // violation warning that fires on implicit onWheel JSX bindings.
    root.addEventListener('wheel', handleWheel, { passive: false });

    onCleanup(() => {
      document.removeEventListener('keydown', keyDown);
      document.removeEventListener('keyup', releaseSpace);
      window.removeEventListener('blur', releaseSpace);
      root.removeEventListener('pointerdown', capturePointer, true);
      root.removeEventListener('click', handleClickCapture, true);
      root.removeEventListener('wheel', handleWheel);
    });
  });

  onCleanup(() => {
    cancelWheel();
    dragSession?.stop({ reason: 'manual_stop', commit: true });
    dragSession = undefined;
    clearPanSurfaceClickSuppression();
  });

  const handlePointerDown: JSX.EventHandler<HTMLDivElement, PointerEvent> = (event) => {
    const explicitPan = event.button === 1 || (event.button === 0 && spaceHeld);
    if (event.button !== 0 && event.button !== 1) return;
    flushWheel();

    const targetRole = explicitPan ? 'canvas' : resolveTargetRole(event.target);
    if (targetRole === 'canvas') {
      props.onCanvasPointerDown?.(event);
    }

    if (props.disablePanZoom) return;
    if (explicitPan) event.stopPropagation();

    const startedFromPanSurface = targetRole === 'pan_surface';
    if (targetRole === 'local_surface') return;

    clearWheelCommitTimer();
    clearPanSurfaceClickSuppression();
    if (!startedFromPanSurface) {
      props.onViewportInteractionStart?.('pan');
      event.preventDefault();
    }

    dragSession?.stop({ reason: 'manual_stop', commit: true });
    setDragState({
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startViewport: liveViewport(),
      moved: false,
      startedFromPanSurface,
    });

    dragSession = startPointerSession({
      pointerEvent: event,
      captureEl: rootRef ?? null,
      capturePointer: !startedFromPanSurface,
      onMove: handlePointerMove,
      onEnd: () => {
        releaseDrag();
      },
    });
  };

  const handlePointerMove = (event: PointerEvent) => {
    const current = dragState();
    if (!current || current.pointerId !== event.pointerId) return;

    const deltaX = event.clientX - current.startClientX;
    const deltaY = event.clientY - current.startClientY;
    const moved =
      current.moved ||
      Math.abs(deltaX) > PAN_START_THRESHOLD ||
      Math.abs(deltaY) > PAN_START_THRESHOLD;

    if (!moved) return;

    if (!current.moved) {
      event.preventDefault();

      if (
        !rootRef ||
        typeof rootRef.hasPointerCapture !== 'function' ||
        !rootRef.hasPointerCapture(event.pointerId)
      ) {
        dragSession?.capturePointer();
      }
    }

    const next = {
      ...current.startViewport,
      x: current.startViewport.x + deltaX,
      y: current.startViewport.y + deltaY,
    };

    if (!current.moved) {
      setDragState({
        ...current,
        moved: true,
      });
      setLiveViewport(next);
      return;
    }

    pendingPan = next;
    panFrame ??= window.requestAnimationFrame(flushPan);
  };

  // Plain-function signature (not a JSX.EventHandler) because this listener
  // is attached manually below with `{ passive: false }` — the browser warns
  // about implicit non-passive wheel listeners otherwise, since it can't tell
  // whether a JSX-bound handler plans to call preventDefault.
  const handleWheel = (event: WheelEvent) => {
    const routing = (props.resolveWheelRouting ?? resolveSurfaceWheelRouting)({
      target: event.target,
      disablePanZoom: !!props.disablePanZoom,
      wheelInteractiveSelector: wheelInteractiveSelector(),
    });
    if (routing.kind !== 'canvas_zoom') return;
    const rect = rootRef?.getBoundingClientRect();
    if (!rect) return;

    event.preventDefault();
    props.onViewportInteractionStart?.('wheel');

    // Integrate every tick at its own pointer position, publish once per frame.
    const current = pendingWheel ?? liveViewport();
    const localPoint = clientToCanvasLocal(rect, {
      clientX: event.clientX,
      clientY: event.clientY,
    });
    const rawDelta = resolveWheelDelta(event, rootRef);
    const nextScale = clamp(
      current.scale * Math.exp(-rawDelta * wheelZoomSpeed()),
      minScale(),
      maxScale()
    );

    if (Math.abs(nextScale - current.scale) < 0.0001) return;

    const next = createViewportFromZoomAnchor({
      viewport: current,
      localPoint,
      nextScale,
    });

    pendingWheel = next;
    wheelFrame ??= window.requestAnimationFrame(flushWheel);
    scheduleViewportCommit(next);
  };

  const handleContextMenu: JSX.EventHandler<HTMLDivElement, MouseEvent> = (event) => {
    if (resolveTargetRole(event.target) !== 'canvas') return;

    const rect = rootRef?.getBoundingClientRect();
    if (!rect) return;

    event.preventDefault();

    const localPoint = clientToCanvasLocal(rect, {
      clientX: event.clientX,
      clientY: event.clientY,
    });
    const viewport = liveViewport();
    const worldPoint = localToCanvasWorld(viewport, localPoint);

    props.onCanvasContextMenu?.({
      clientX: event.clientX,
      clientY: event.clientY,
      localX: localPoint.localX,
      localY: localPoint.localY,
      worldX: worldPoint.worldX,
      worldY: worldPoint.worldY,
    });
  };

  return (
    <div
      ref={rootRef}
      class={cn(
        'floe-infinite-canvas',
        isPanning() && 'is-panning',
        props.disablePanZoom && 'is-locked',
        props.class
      )}
      {...{ [SURFACE_PORTAL_LAYER_ATTR]: 'true' }}
      onPointerDown={handlePointerDown}
      onContextMenu={handleContextMenu}
      aria-label={props.ariaLabel ?? 'Infinite canvas'}
    >
      <div
        class={cn('floe-infinite-canvas__viewport', props.contentClass)}
        style={{
          transform: `translate(${liveViewport().x}px, ${liveViewport().y}px) scale(${liveViewport().scale})`,
          'transform-origin': '0 0',
        }}
      >
        {content()}
      </div>
      {props.overlay?.(liveViewport)}
    </div>
  );
}
