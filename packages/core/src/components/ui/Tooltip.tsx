import { Show, createSignal, onCleanup, type JSX } from 'solid-js';
import { cn } from '../../utils/cn';
import { createFloatingPresence } from './floatingPresence';
import { SurfaceAnchoredLayer } from './SurfaceAnchoredLayer';

export interface TooltipProps {
  content: string | JSX.Element;
  children: JSX.Element;
  placement?: 'top' | 'bottom' | 'left' | 'right';
  delay?: number;
  /** When set, show on keyboard focus only and ignore mouse focus after a press. */
  keyboardFocusDelay?: number;
  /** Suppress the floating label without remounting the trigger. */
  disabled?: boolean;
  class?: string;
  triggerClass?: string;
  /** Escape a scrolling navigation rail while retaining viewport anchoring. */
  portalScope?: 'surface' | 'viewport';
}

/**
 * Simple tooltip component
 */
export function Tooltip(props: TooltipProps) {
  const [visible, setVisible] = createSignal(false);
  const tooltipPresence = createFloatingPresence({
    open: () => visible() && !props.disabled,
    element: () => panelRef,
  });
  let triggerRef: HTMLDivElement | undefined;
  let panelRef: HTMLDivElement | undefined;
  let timeout: ReturnType<typeof setTimeout> | undefined;

  onCleanup(() => {
    if (timeout) {
      clearTimeout(timeout);
      timeout = undefined;
    }
  });

  const show = (delay = props.delay ?? 300) => {
    if (timeout) clearTimeout(timeout);
    if (delay <= 0) {
      setVisible(true);
      return;
    }
    timeout = setTimeout(() => setVisible(true), delay);
  };

  const hide = () => {
    if (timeout) {
      clearTimeout(timeout);
      timeout = undefined;
    }
    setVisible(false);
  };

  const placementStyles = {
    top: 'bottom-full left-1/2 -translate-x-1/2 mb-2',
    bottom: 'top-full left-1/2 -translate-x-1/2 mt-2',
    left: 'right-full top-1/2 -translate-y-1/2 mr-2',
    right: 'left-full top-1/2 -translate-y-1/2 ml-2',
  };

  const arrowStyles = {
    top: 'top-full left-1/2 -translate-x-1/2 border-t-popover border-x-transparent border-b-transparent',
    bottom:
      'bottom-full left-1/2 -translate-x-1/2 border-b-popover border-x-transparent border-t-transparent',
    left: 'left-full top-1/2 -translate-y-1/2 border-l-popover border-y-transparent border-r-transparent',
    right:
      'right-full top-1/2 -translate-y-1/2 border-r-popover border-y-transparent border-l-transparent',
  };

  const content = () => (
    <div
      ref={panelRef}
      class={cn(
        'z-50 px-2.5 py-1.5',
        !props.portalScope && 'absolute',
        'bg-popover text-popover-foreground text-[length:var(--floe-type-caption)]',
        'rounded-control border border-[var(--floe-line)]',
        'shadow-[var(--floe-elevation-float)]',
        'tracking-[var(--floe-tracking-normal)]',
        'whitespace-nowrap',
        'floe-floating-presence floe-floating-tooltip',
        !props.portalScope && placementStyles[props.placement ?? 'top'],
        props.class
      )}
      data-floating-presence={tooltipPresence.state()}
      aria-hidden={tooltipPresence.exiting() ? 'true' : undefined}
      role="tooltip"
      data-floe-surface="floating"
    >
      {props.content}
      {/* Inline tooltips retain their directional arrow. */}
      <Show when={!props.portalScope}>
        <div class={cn('absolute w-0 h-0 border-4', arrowStyles[props.placement ?? 'top'])} />
      </Show>
    </div>
  );
  return (
    <div
      ref={triggerRef}
      class={cn('relative inline-block', props.triggerClass)}
      onMouseEnter={event => { if (props.keyboardFocusDelay === undefined || !event.buttons) show(); }}
      onMouseLeave={hide}
      onFocusIn={event => {
        if (props.keyboardFocusDelay === undefined) show();
        else if (event.target instanceof Element && event.target.matches(':focus-visible')) show(props.keyboardFocusDelay);
      }}
      onFocusOut={hide}
      onPointerDown={hide}
    >
      {props.children}
      <Show when={tooltipPresence.mounted()}>
        <Show when={props.portalScope} fallback={content()}>
          <SurfaceAnchoredLayer
            anchor={triggerRef}
            portalScope={props.portalScope}
            placement={
              props.placement === 'left' || props.placement === 'right' ? props.placement : 'auto'
            }
            gap={8}
            style={{ 'z-index': 50, 'pointer-events': 'none' }}
            onAnchorDisconnect={hide}
          >
            {content()}
          </SurfaceAnchoredLayer>
        </Show>
      </Show>
    </div>
  );
}
