import {
  Show,
  batch,
  createUniqueId,
  type JSX,
  createSignal,
  createEffect,
  onCleanup,
  onMount,
  untrack,
} from 'solid-js';
import { Portal } from 'solid-js/web';
import { cn } from '../../utils/cn';
import { useOptionalLayout } from '../../context/LayoutContext';
import { useResolvedFloeConfig } from '../../context/FloeConfigContext';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { Button } from './Button';
import { X, Maximize, Restore } from '../icons';
import { startHotInteraction } from '../../utils/hotInteraction';
import { startPointerSession, type PointerSessionController } from './pointerSession';
import {
  normalizeFloatingWindowRect,
  resolveFloatingWindowViewport,
  resolveFloatingWindowRect,
  type FloatingWindowRect,
  type FloatingWindowResizeHandle,
  type FloatingWindowViewportInsets,
} from './floatingWindowGeometry';
import { observeViewport, type ViewportSnapshot } from '../../viewport';
import { createFloatingPresence } from './floatingPresence';
import { LOCAL_INTERACTION_SURFACE_ATTR } from './localInteractionSurface';
import { SURFACE_PORTAL_LAYER_ATTR, resolveSurfacePortalHost } from './surfacePortalScope';
import { resolveFloatingBoundary, type SurfaceFloatingBoundary } from './surfaceFloatingBoundary';

export interface FloatingWindowProps {
  /** Whether the window is open */
  open: boolean;
  /** Callback when window open state changes */
  onOpenChange: (open: boolean) => void;
  /** Release retained presentation after a completed exit. Reopening cancels it. */
  onExitComplete?: () => void;
  /** Window title */
  title?: string;
  /** Decorative identity icon beside the title; excluded from the accessible name. */
  titleIcon?: JSX.Element;
  /** Interactive identity content replacing the visible title. Keep title set for accessibility. */
  titleContent?: JSX.Element;
  /** Compact actions at the right of the title bar, before the window controls. */
  headerActions?: JSX.Element;
  /** Window content */
  children: JSX.Element;
  /** Optional footer content */
  footer?: JSX.Element;
  /** Default position (centered if not provided) */
  defaultPosition?: { x: number; y: number };
  /** Default size */
  defaultSize?: { width: number; height: number };
  /** Minimum window size */
  minSize?: { width: number; height: number };
  /** Maximum window size */
  maxSize?: { width: number; height: number };
  /** Safe area inside the browser viewport that the floating window should avoid */
  viewportInsets?: FloatingWindowViewportInsets;
  /** Optional visible content boundary, measured in client coordinates by Floe. */
  boundary?: SurfaceFloatingBoundary;
  /** Fill the available boundary below this width, without drag/resize controls. Disabled by default. */
  compactBelow?: number;
  /** Localized native window control labels. */
  labels?: { close: string; maximize: string; restore: string };
  /** Whether the window can be resized */
  resizable?: boolean;
  /** Allow the maximize control and titlebar double-click (defaults to true, independently of resizing). */
  maximizable?: boolean;
  /** Whether the window can be dragged */
  draggable?: boolean;
  /** Additional CSS class */
  class?: string;
  /** z-index for the window */
  zIndex?: number;
}

/**
 * Floating window component with drag, resize, maximize/restore functionality.
 *
 * Hot-path geometry updates are applied imperatively to the DOM and only committed
 * back into reactive state when the interaction ends. This keeps drag/resize smooth
 * even when the window body hosts a large subtree.
 */
export function FloatingWindow(props: FloatingWindowProps) {
  const resizable = () => props.resizable ?? true;
  const maximizable = () => props.maximizable ?? true;
  const draggable = () => props.draggable ?? true;
  const minSize = () => props.minSize ?? { width: 200, height: 150 };
  const maxSize = () => props.maxSize ?? { width: Infinity, height: Infinity };
  let anchor: HTMLSpanElement | undefined;
  const [viewport, setViewport] = createSignal<ViewportSnapshot>();
  const [boundary, setBoundary] = createSignal<FloatingWindowRect>({ x: 0, y: 0, width: 0, height: 0 }, {
    equals: (a, b) => a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height,
  });
  const [boundaryVisible, setBoundaryVisible] = createSignal(true);
  const compact = () => Boolean(props.compactBelow && boundary().width < props.compactBelow);
  const viewportInsets = () => props.viewportInsets;
  const fixedScale = () => viewport()?.fixedScale ?? 1;
  const fixedPosition = (rect: { x: number; y: number }) => ({
    x: (rect.x + (viewport()?.fixedOffset.left ?? 0)) / fixedScale(),
    y: (rect.y + (viewport()?.fixedOffset.top ?? 0)) / fixedScale(),
  });
  const zIndex = () => props.zIndex ?? 100;
  const baseId = createUniqueId();

  const layout = useOptionalLayout();
  const floe = useResolvedFloeConfig();
  const isMobile = layout?.isMobile ?? useMediaQuery(() => floe.config.layout.mobileQuery);
  const MOBILE_PADDING = 16;
  const titleId = () => `floating-window-${baseId}-title`;

  const [position, setPosition] = createSignal(props.defaultPosition ?? { x: 0, y: 0 });
  const [size, setSize] = createSignal(props.defaultSize ?? { width: 400, height: 300 });
  const [isMaximized, setIsMaximized] = createSignal(false);
  const [isDragging, setIsDragging] = createSignal(false);
  const [isResizing, setIsResizing] = createSignal(false);
  const [isActive, setIsActive] = createSignal(false);
  const windowPresence = createFloatingPresence({
    open: () => props.open,
    element: () => windowPanelRef,
  });
  createEffect((wasMounted: boolean) => {
    const mounted = windowPresence.mounted();
    if (wasMounted && !mounted) untrack(() => props.onExitComplete?.());
    return mounted;
  }, false);
  let dragStartPos = { x: 0, y: 0 };
  let dragStartRect: FloatingWindowRect = { x: 0, y: 0, width: 0, height: 0 };
  let dragTitlebarHeight = 32;
  let resizeStartPos = { x: 0, y: 0 };
  let resizeStartRect: FloatingWindowRect = { x: 0, y: 0, width: 0, height: 0 };
  let resizeHandle: FloatingWindowResizeHandle = 'se';

  let windowRef: HTMLDivElement | undefined;
  let windowPanelRef: HTMLDivElement | undefined;
  let titlebarRef: HTMLDivElement | undefined;
  let activePointerId: number | null = null;
  let pointerSession: PointerSessionController | undefined;
  let mode: 'drag' | 'resize' | null = null;
  let lastPointerPos = { x: 0, y: 0 };
  let rafId: number | null = null;
  let stopHotInteraction: (() => void) | null = null;
  let settleAnimation: Animation | undefined;
  let hasOpenedOnce = false;
  let liveRect: FloatingWindowRect = {
    x: props.defaultPosition?.x ?? 0,
    y: props.defaultPosition?.y ?? 0,
    width: props.defaultSize?.width ?? 400,
    height: props.defaultSize?.height ?? 300,
  };

  // Viewport constraints are a rendering projection, never the user's preferred geometry.
  let preferredRect = { ...liveRect };
  let preferredPlacement: { x: number; y: number } | undefined;
  const rememberPreference = (rect: FloatingWindowRect) => {
    preferredRect = { ...rect };
    const bounds = resolveFloatingWindowViewport(boundary(), viewportInsets());
    preferredPlacement = {
      x: bounds.width > rect.width ? (rect.x - bounds.x) / (bounds.width - rect.width) : (preferredPlacement?.x ?? 0.5),
      y: bounds.height > rect.height ? (rect.y - bounds.y) / (bounds.height - rect.height) : (preferredPlacement?.y ?? 0.5),
    };
  };

  const RESIZE_CURSORS: Record<FloatingWindowResizeHandle, string> = {
    n: 'ns-resize',
    s: 'ns-resize',
    e: 'ew-resize',
    w: 'ew-resize',
    ne: 'nesw-resize',
    nw: 'nwse-resize',
    se: 'nwse-resize',
    sw: 'nesw-resize',
  };

  const beginInteractionStyles = (kind: 'drag' | 'resize', cursor: string) => {
    stopHotInteraction?.();
    const stop = startHotInteraction({ kind, cursor, lockDocumentStyles: false });
    if (kind === 'drag') {
      stopHotInteraction = stop;
      return;
    }

    // The pointer can leave the narrow handle at a size limit or cross an iframe.
    // Cover hit testing for this gesture without restyling the document subtree.
    const shield = document.createElement('div');
    shield.setAttribute('aria-hidden', 'true');
    Object.assign(shield.style, {
      position: 'fixed', inset: '0', zIndex: '2147483647', cursor,
      userSelect: 'none', webkitUserSelect: 'none', pointerEvents: 'auto',
    });
    document.body.append(shield);
    stopHotInteraction = () => {
      shield.remove();
      stop();
    };
  };

  const applyWindowRect = (rect: FloatingWindowRect) => {
    if (rect.x !== liveRect.x || rect.y !== liveRect.y
      || rect.width !== liveRect.width || rect.height !== liveRect.height) {
      settleAnimation?.cancel();
      settleAnimation = undefined;
    }
    liveRect = rect;
    if (!windowRef) return;
    const fixed = fixedPosition(rect);
    windowRef.style.transform = `translate3d(${fixed.x}px, ${fixed.y}px, 0)`;
    windowRef.style.width = `${rect.width / fixedScale()}px`;
    windowRef.style.height = `${rect.height / fixedScale()}px`;
  };

  const readCommittedRect = (): FloatingWindowRect => {
    const nextPosition = position();
    const nextSize = size();
    return {
      x: nextPosition.x,
      y: nextPosition.y,
      width: nextSize.width,
      height: nextSize.height,
    };
  };

  const setCommittedRect = (rect: FloatingWindowRect) => {
    if (rect.x !== liveRect.x || rect.y !== liveRect.y
      || rect.width !== liveRect.width || rect.height !== liveRect.height) {
      settleAnimation?.cancel();
      settleAnimation = undefined;
    }
    liveRect = rect;
    setPosition((current) => (
      current.x === rect.x && current.y === rect.y
        ? current
        : { x: rect.x, y: rect.y }
    ));
    setSize((current) => (
      current.width === rect.width && current.height === rect.height
        ? current
        : { width: rect.width, height: rect.height }
    ));
  };

  const focusWindowRoot = () => {
    try {
      windowRef?.focus({ preventScroll: true });
    } catch {
      // Ignore focus failures (e.g. detached node).
    }
  };

  const shouldFocusWindowRootFromPointer = (event: PointerEvent) => {
    // A menu may be inside a ShadowRoot. Its composed event reaches this
    // window with a retargeted host; closest() cannot cross that boundary.
    // Stealing focus on pointerdown cancels the menu before a real mouseup.
    for (const target of event.composedPath()) {
      if (target === windowRef) break;
      if (target instanceof Element && target.matches(
        'button, input, select, textarea, a, [role="button"], [role="menu"], [role="menuitem"], [contenteditable="true"], [tabindex]:not([tabindex="-1"])'
      )) return false;
    }
    return true;
  };

  const isTargetInsideWindow = (target: EventTarget | null) =>
    !!windowRef && target instanceof Node && windowRef.contains(target);

  const isTargetInsideNestedOverlay = (target: EventTarget | null) => {
    const element = target instanceof Element ? target : null;
    const overlay = element?.closest('[role="menu"], [role="dialog"]');
    const overlayOwner = overlay?.closest('[data-floe-surface-floating-layer="true"], [data-floe-dropdown]');
    return Boolean(overlayOwner && windowRef?.contains(overlayOwner));
  };

  const readLiveRectFromDom = (): FloatingWindowRect | null => {
    if (!windowRef) return null;
    const rect = windowRef.getBoundingClientRect();
    return {
      x: rect.left,
      y: rect.top,
      width: rect.width,
      height: rect.height,
    };
  };

  const applyLatestPointerRect = () => {
    if (!props.open) return;
    if (activePointerId === null || mode === null) return;
    if (typeof window === 'undefined') return;

    if (mode === 'drag' && isMaximized()) {
      // A click, double-click, or small pointer tremor must keep maximization.
      if (Math.hypot(lastPointerPos.x - dragStartPos.x, lastPointerPos.y - dragStartPos.y) < 4) return;
      const restored = normalizeFloatingWindowRect({
        rect: preferredRect, minSize: minSize(), maxSize: maxSize(),
        viewport: boundary(), viewportInsets: viewportInsets(),
        mobile: props.boundary === undefined && isMobile(), mobilePadding: MOBILE_PADDING,
      });
      const anchorX = Math.max(0, Math.min(1, (dragStartPos.x - dragStartRect.x) / Math.max(1, dragStartRect.width)));
      const anchorY = Math.max(0, Math.min(dragTitlebarHeight, dragStartPos.y - dragStartRect.y));
      dragStartRect = { ...restored, x: dragStartPos.x - restored.width * anchorX, y: dragStartPos.y - anchorY };
      // Geometry stays imperative until release. Committing here lets deferred
      // renderer style effects overwrite the same frame's pointer displacement.
      setIsMaximized(false);
    }

    applyWindowRect(resolveFloatingWindowRect({
      mode,
      pointer: lastPointerPos,
      dragStartPos,
      dragStartRect,
      dragTitlebarHeight,
      resizeStartPos,
      resizeStartRect,
      resizeHandle,
      minSize: minSize(),
      maxSize: maxSize(),
      viewport: boundary(),
      viewportInsets: viewportInsets(),
      mobile: props.boundary === undefined && isMobile(),
      mobilePadding: MOBILE_PADDING,
    }));
  };

  const syncRectToViewport = (options?: { center?: boolean }) => {
    if (typeof window === 'undefined') return;

    const viewport = boundary();
    if (isMaximized() || compact()) {
      setCommittedRect(resolveFloatingWindowViewport(viewport, viewportInsets()));
      return;
    }

    let rect = normalizeFloatingWindowRect({
      rect: preferredRect,
      minSize: minSize(),
      maxSize: maxSize(),
      viewport,
      viewportInsets: viewportInsets(),
      mobile: props.boundary === undefined && isMobile(),
      mobilePadding: MOBILE_PADDING,
      center: options?.center ?? false,
    });
    if (props.boundary !== undefined && preferredPlacement && !options?.center) {
      const available = resolveFloatingWindowViewport(viewport, viewportInsets());
      rect = { ...rect,
        x: available.x + preferredPlacement.x * Math.max(0, available.width - rect.width),
        y: available.y + preferredPlacement.y * Math.max(0, available.height - rect.height),
      };
    }
    setCommittedRect(rect);
    if (!preferredPlacement) {
      const requestedSize = { width: preferredRect.width, height: preferredRect.height };
      rememberPreference(rect);
      Object.assign(preferredRect, requestedSize);
    }
  };

  const finishInteraction = (commit: boolean) => {
    if (rafId !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (commit) {
      applyLatestPointerRect();
    }
    const wasDragging = mode === 'drag';
    const releasedRect = commit && !(wasDragging && isMaximized()) ? (readLiveRectFromDom() ?? liveRect) : null;
    const committedRect = releasedRect ? normalizeFloatingWindowRect({
      rect: releasedRect, minSize: minSize(), maxSize: maxSize(),
      viewport: boundary(), viewportInsets: viewportInsets(),
      mobile: props.boundary === undefined && isMobile(), mobilePadding: MOBILE_PADDING,
    }) : null;

    batch(() => {
      if (committedRect) {
        setCommittedRect(committedRect);
        const preferredSize = { width: preferredRect.width, height: preferredRect.height };
        rememberPreference(committedRect);
        // Moving a constrained window changes only its placement; resizing owns size.
        if (mode === 'drag') Object.assign(preferredRect, preferredSize);
      }
      activePointerId = null;
      mode = null;
      setIsDragging(false);
      setIsResizing(false);
    });
    stopHotInteraction?.();
    stopHotInteraction = null;
    pointerSession = undefined;
    if (committedRect) {
      applyWindowRect(committedRect);
      if (wasDragging && releasedRect && windowRef?.animate
        && (releasedRect.x !== committedRect.x || releasedRect.y !== committedRect.y)
        && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        const from = fixedPosition(releasedRect);
        const to = fixedPosition(committedRect);
        settleAnimation = windowRef.animate([
          { transform: `translate3d(${from.x}px, ${from.y}px, 0)` },
          { transform: `translate3d(${to.x}px, ${to.y}px, 0)` },
        ], { duration: 180, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' });
      }
    }
  };

  const stopInteraction = (commit = false) => {
    if (pointerSession) pointerSession.stop({ commit });
    else finishInteraction(commit);
  };
  onCleanup(() => { stopInteraction(false); settleAnimation?.cancel(); });

  onMount(() => {
    const measureBoundary = () => {
      const snapshot = viewport();
      const host = props.boundary === undefined
        ? { host: null, boundaryHost: null, mountHost: null, mode: 'global' as const }
        : resolveSurfacePortalHost({ owner: anchor });
      const rect = resolveFloatingBoundary(host, props.boundary, snapshot?.safeArea);
      batch(() => {
        setBoundaryVisible(Boolean(rect && rect.width > 16 && rect.height > 16));
        setBoundary(rect ? { x: rect.left, y: rect.top, width: rect.width, height: rect.height }
          : { x: 0, y: 0, width: 0, height: 0 });
      });
    };
    onCleanup(observeViewport(window, snapshot => {
      batch(() => { setViewport(snapshot); untrack(measureBoundary); });
    }));
    // Explicit surface boundaries can move with a Workbench transform without a resize.
    createEffect(() => {
      if (!props.open || props.boundary === undefined) return;
      let frame = 0;
      const followBoundary = () => { untrack(measureBoundary); frame = requestAnimationFrame(followBoundary); };
      followBoundary();
      onCleanup(() => cancelAnimationFrame(frame));
    });
    if (!props.open) syncRectToViewport({ center: !props.defaultPosition });
  });

  createEffect(() => {
    if (!props.open) return;
    void isMobile();
    const center = !hasOpenedOnce && !props.defaultPosition;
    const syncAfterFrame = () => {
      syncRectToViewport({ center });
      hasOpenedOnce = true;
    };
    if (typeof requestAnimationFrame === 'undefined') {
      syncAfterFrame();
      return;
    }
    requestAnimationFrame(syncAfterFrame);
  });

  createEffect(() => {
    viewportInsets();
    boundary();
    compact();
    if (!props.open || !hasOpenedOnce || activePointerId !== null) return;
    untrack(() => syncRectToViewport({ center: false }));
  });

  createEffect(() => {
    if (maximizable() || !isMaximized()) return;
    untrack(() => {
      setIsMaximized(false);
      syncRectToViewport({ center: false });
    });
  });

  createEffect(() => {
    if (!props.open) return;

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing) return;

      const activeElement = typeof document !== 'undefined' ? document.activeElement : null;
      if (!isTargetInsideWindow(e.target) && !isTargetInsideWindow(activeElement)) return;
      if (isTargetInsideNestedOverlay(e.target)) return;

      e.preventDefault();
      if (typeof e.stopImmediatePropagation === 'function') {
        e.stopImmediatePropagation();
      } else {
        e.stopPropagation();
      }
      props.onOpenChange(false);
    };

    // Controls keep focus on their trigger while a portaled listbox is open.
    // Let that control consume Escape before dismissing its containing window.
    document.addEventListener('keydown', handleEscape);
    onCleanup(() => document.removeEventListener('keydown', handleEscape));
  });

  createEffect(() => {
    if (!props.open) {
      // The last painted header stays intact until the window has left.
      stopInteraction(false);
      return;
    }
    setIsActive(true);
  });

  createEffect(() => {
    if (!props.open) return;

    const syncActiveState = (target: EventTarget | null) => {
      setIsActive(isTargetInsideWindow(target));
    };

    const handlePointerDown = (e: PointerEvent) => {
      syncActiveState(e.target);
    };

    const handleFocusIn = (e: FocusEvent) => {
      syncActiveState(e.target);
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('focusin', handleFocusIn);
    onCleanup(() => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('focusin', handleFocusIn);
    });
  });

  createEffect(() => {
    if (!props.open) return;
    const rect = readCommittedRect();
    // Coordinate conversion may change during a held gesture; committed
    // placement must never replace its current imperative geometry.
    fixedScale();
    void viewport()?.fixedOffset;
    applyWindowRect(activePointerId === null ? rect : liveRect);
  });

  const handleDragStart = (e: PointerEvent) => {
    if (!draggable() || compact() || activePointerId !== null) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const target = e.target as HTMLElement | null;
    if (target?.closest('button, input, select, textarea, a, [role="button"], [role="tab"], [data-floe-interactive], [contenteditable="true"]')) return;

    e.preventDefault();

    settleAnimation?.cancel();
    settleAnimation = undefined;
    dragTitlebarHeight = e.currentTarget instanceof HTMLElement
      ? (e.currentTarget.getBoundingClientRect().height || 32) : 32;
    activePointerId = e.pointerId;
    mode = 'drag';
    setIsDragging(true);
    dragStartPos = { x: e.clientX, y: e.clientY };
    dragStartRect = { ...liveRect };
    lastPointerPos = { x: e.clientX, y: e.clientY };
    beginInteractionStyles('drag', 'grabbing');
    startWindowPointerSession(e);
  };

  const handleResizeStart = (handle: FloatingWindowResizeHandle) => (e: PointerEvent) => {
    if (!resizable() || isMaximized() || compact() || activePointerId !== null) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    e.preventDefault();
    e.stopPropagation();

    activePointerId = e.pointerId;
    mode = 'resize';
    setIsResizing(true);
    resizeHandle = handle;
    resizeStartPos = { x: e.clientX, y: e.clientY };
    resizeStartRect = { ...liveRect };
    lastPointerPos = { x: e.clientX, y: e.clientY };
    beginInteractionStyles('resize', RESIZE_CURSORS[handle]);
    startWindowPointerSession(e);
  };

  const flushPointerMove = () => {
    rafId = null;
    applyLatestPointerRect();
  };

  const handlePointerMove = (e: PointerEvent) => {
    if (activePointerId === null || e.pointerId !== activePointerId) return;
    if (mode === null) return;

    lastPointerPos = { x: e.clientX, y: e.clientY };

    if (mode === 'drag') {
      applyLatestPointerRect();
      return;
    }
    if (rafId !== null) return;
    if (typeof requestAnimationFrame === 'undefined') {
      flushPointerMove();
      return;
    }
    rafId = requestAnimationFrame(flushPointerMove);
  };

  const startWindowPointerSession = (event: PointerEvent) => {
    pointerSession = startPointerSession({
      pointerEvent: event,
      // Keep click/double-click targeting on the titlebar while retaining capture.
      captureEl: mode === 'drag' ? titlebarRef : (event.currentTarget as HTMLElement),
      onMove: handlePointerMove,
      onEnd: ({ commit, reason, snapshot }) => {
        lastPointerPos = { x: snapshot.latestClientX, y: snapshot.latestClientY };
        // Preserve FloatingWindow's existing commit-on-cancel geometry contract.
        finishInteraction(commit || reason === 'pointer_cancel');
      },
    });
  };

  const toggleMaximize = () => {
    if (!maximizable() || compact()) return;
    if (activePointerId !== null) {
      stopInteraction(true);
    }

    setIsMaximized(!isMaximized());
    syncRectToViewport();
  };

  const handleTitleBarDoubleClick = (event: MouseEvent) => {
    if ((event.target as Element | null)?.closest('button, input, select, textarea, a, [role="button"], [role="tab"], [data-floe-interactive], [contenteditable="true"]')) return;
    toggleMaximize();
  };

  const handleSurfacePointerDown: JSX.EventHandler<HTMLDivElement, PointerEvent> = (event) => {
    if (!shouldFocusWindowRootFromPointer(event)) return;
    focusWindowRoot();
  };

  const getResizeHandleClass = (handle: FloatingWindowResizeHandle) => {
    const baseClass = 'absolute z-10';
    const cursorMap: Record<FloatingWindowResizeHandle, string> = {
      n: 'cursor-ns-resize top-0 left-2 right-2 h-1',
      s: 'cursor-ns-resize bottom-0 left-2 right-2 h-1',
      e: 'cursor-ew-resize right-0 top-2 bottom-2 w-1',
      w: 'cursor-ew-resize left-0 top-2 bottom-2 w-1',
      ne: 'cursor-nesw-resize top-0 right-0 w-2 h-2',
      nw: 'cursor-nwse-resize top-0 left-0 w-2 h-2',
      se: 'cursor-nwse-resize bottom-0 right-0 w-2 h-2',
      sw: 'cursor-nesw-resize bottom-0 left-0 w-2 h-2',
    };
    return cn(baseClass, cursorMap[handle]);
  };

  return (
    <>
    <span ref={anchor} hidden />
    <Show when={windowPresence.mounted()}>
      <Portal>
        <div
          ref={(element) => {
            windowRef = element;
            untrack(() => applyWindowRect(readCommittedRect()));
          }}
          data-floe-geometry-surface="floating-window"
          data-floe-window-maximized={isMaximized() ? 'true' : undefined}
          data-floe-window-interacting={isDragging() || isResizing() ? 'true' : undefined}
          data-floating-presence={windowPresence.state()}
          aria-hidden={windowPresence.exiting() || !boundaryVisible() ? 'true' : undefined}
          inert={windowPresence.exiting() || !boundaryVisible()}
          data-floe-floating-window-compact={compact() ? 'true' : undefined}
          {...{ [LOCAL_INTERACTION_SURFACE_ATTR]: 'true' }}
          class={cn(
            'fixed left-0 top-0 z-[100] flex flex-col',
            (isDragging() || isResizing()) && 'select-none',
            windowPresence.exiting() && 'pointer-events-none'
          )}
          style={{
            visibility: boundaryVisible() ? undefined : 'hidden',
            'z-index': zIndex(),
            'will-change': isDragging() ? 'transform' : isResizing() ? 'transform, width, height' : undefined,
          }}
          role="dialog"
          aria-labelledby={props.title ? titleId() : undefined}
          tabIndex={-1}
          onPointerDown={handleSurfacePointerDown}
        >
          <div
            ref={windowPanelRef}
            data-floe-dialog-surface-host="true"
            {...{ [SURFACE_PORTAL_LAYER_ATTR]: 'true' }}
            data-floe-floating-window-surface="true"
            data-floe-surface="floating"
            data-floe-surface-interacting={isDragging() || isResizing() ? 'true' : undefined}
            data-floe-floating-window-state={isActive() ? 'active' : 'inactive'}
            {...{ [LOCAL_INTERACTION_SURFACE_ATTR]: 'true' }}
            class={cn(
              'relative flex h-full w-full flex-col overflow-hidden',
              'text-card-foreground rounded-panel',
              'border',
              'floe-floating-presence floe-floating-window-motion',
              (isDragging() || isResizing()) && 'floe-floating-presence--suspended',
              isMaximized() && 'rounded-none',
              props.class
            )}
            style={{ 'border-radius': isMaximized() ? '0' : 'var(--floe-radius-floating)' }}
            data-floating-presence={windowPresence.state()}
          >
            <div
              data-floe-floating-window-titlebar="true"
              ref={titlebarRef}
              class={cn(
                'flex shrink-0 items-center justify-between h-8',
                'border-b',
                isMaximized() ? 'rounded-none' : 'rounded-t-panel',
                draggable() && !compact() && (isDragging() ? 'cursor-grabbing' : 'cursor-move')
              )}
              // Portaled actions retain a different Solid owner. Native
              // bubbling follows the visible header's physical DOM boundary.
              on:pointerdown={handleDragStart}
              on:dblclick={handleTitleBarDoubleClick}
              style={{ 'touch-action': 'none' }}
            >
              <div class="flex h-full flex-1 min-w-0 items-center px-3">
                <Show when={props.titleContent} fallback={<>
                <Show when={props.title}>
                  <h2
                    id={titleId()}
                    class="flex min-w-0 items-center gap-2 text-xs leading-none font-medium select-none"
                  >
                    <Show when={props.titleIcon}>
                      <span data-floe-floating-window-title-icon="true" aria-hidden="true" class="flex size-4 shrink-0 items-center justify-center">
                        {props.titleIcon}
                      </span>
                    </Show>
                    <span class="min-w-0 truncate">{props.title}</span>
                  </h2>
                </Show>
                </>}>
                  <Show when={props.title}><h2 id={titleId()} class="sr-only">{props.title}</h2></Show>
                  <div data-floe-floating-window-title-content="true" class="flex h-full min-w-0 flex-1 items-center">
                    {props.titleContent}
                  </div>
                </Show>
              </div>

              <Show when={props.headerActions}>
                <div
                  data-floe-floating-window-header-actions="true"
                  class="flex shrink-0 items-center gap-1"
                >
                  {props.headerActions}
                  <span aria-hidden="true" class="mx-2 h-4 w-px shrink-0 bg-border" />
                </div>
              </Show>

              <div class="flex h-full shrink-0 items-stretch">
                <Show when={maximizable() && !compact()}>
                <Button
                  variant="ghost"
                  size="icon"
                  data-floe-floating-window-control="maximize"
                  class="h-full w-9 shrink-0 rounded-none border-0 px-0 active:scale-100"
                  onClick={(e: MouseEvent) => {
                    e.stopPropagation();
                    toggleMaximize();
                  }}
                  aria-label={isMaximized() ? (props.labels?.restore ?? 'Restore') : (props.labels?.maximize ?? 'Maximize')}
                >
                  <Show when={isMaximized()} fallback={<Maximize class="w-3 h-3" />}>
                    <Restore class="w-3 h-3" />
                  </Show>
                </Button>
                </Show>

                <Button
                  variant="ghost-destructive"
                  size="icon"
                  data-floe-floating-window-control="close"
                  class="h-full w-10 shrink-0 rounded-none border-0 px-0 active:scale-100"
                  onClick={(e: MouseEvent) => {
                    e.stopPropagation();
                    props.onOpenChange(false);
                  }}
                  aria-label={props.labels?.close ?? 'Close'}
                >
                  <X class="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>

            <div
              data-floe-floating-window-content="true"
              class="min-h-0 flex-1 overflow-auto overscroll-contain p-3"
            >
              {props.children}
            </div>

            <Show when={props.footer}>
              <div
                data-floe-floating-window-footer="true"
                class="flex items-center justify-end gap-2 p-3 border-t border-[var(--floe-line)]"
              >
                {props.footer}
              </div>
            </Show>

          </div>
          <Show when={resizable() && !isMaximized() && !compact()}>
            <div
              class={getResizeHandleClass('n')}
              data-floe-floating-window-resize-handle="n"
              style={{ 'touch-action': 'none' }}
              onPointerDown={handleResizeStart('n')}
            />
            <div
              class={getResizeHandleClass('s')}
              data-floe-floating-window-resize-handle="s"
              style={{ 'touch-action': 'none' }}
              onPointerDown={handleResizeStart('s')}
            />

            <Show when={!isMobile()}>
              <div
                class={getResizeHandleClass('e')}
                data-floe-floating-window-resize-handle="e"
                style={{ 'touch-action': 'none' }}
                onPointerDown={handleResizeStart('e')}
              />
              <div
                class={getResizeHandleClass('w')}
                data-floe-floating-window-resize-handle="w"
                style={{ 'touch-action': 'none' }}
                onPointerDown={handleResizeStart('w')}
              />
              <div
                class={getResizeHandleClass('ne')}
                data-floe-floating-window-resize-handle="ne"
                style={{ 'touch-action': 'none' }}
                onPointerDown={handleResizeStart('ne')}
              />
              <div
                class={getResizeHandleClass('nw')}
                data-floe-floating-window-resize-handle="nw"
                style={{ 'touch-action': 'none' }}
                onPointerDown={handleResizeStart('nw')}
              />
              <div
                class={getResizeHandleClass('se')}
                data-floe-floating-window-resize-handle="se"
                style={{ 'touch-action': 'none' }}
                onPointerDown={handleResizeStart('se')}
              />
              <div
                class={getResizeHandleClass('sw')}
                data-floe-floating-window-resize-handle="sw"
                style={{ 'touch-action': 'none' }}
                onPointerDown={handleResizeStart('sw')}
              />
            </Show>
          </Show>
        </div>
      </Portal>
    </Show>
    </>
  );
}
