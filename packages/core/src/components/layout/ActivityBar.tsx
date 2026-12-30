import { type Component, For, Show, createMemo, onCleanup, onMount, untrack, type JSX } from 'solid-js';
import { Dynamic } from 'solid-js/web';
import { cn } from '../../utils/cn';
import { deferNonBlocking } from '../../utils/defer';
import { OverlayScrollbars } from '../ui/PersistentHorizontalScrollbar';
import { Tooltip } from '../ui/Tooltip';
import { createBarReorder, createBarLayoutMotion } from './barReorder';
import { resolveActivityBarClick, type ActivityBarCollapseBehavior } from './activityBarBehavior';
import {
  isBarItemContextMenuKey,
  keyboardBarItemContextMenuRequest,
  type BarItemContextMenuHandler,
} from './barItemContextMenu';

export interface ActivityBarItem {
  id: string;
  icon: Component<{ class?: string; active?: boolean }>;
  label: string;
  /** Set to false when a hover panel already identifies the item. */
  tooltip?: boolean;
  /** Fixed disclosures may opt out of user ordering. */
  reorderable?: boolean;
  badge?: number | string | (() => number | string | undefined);
  onClick?: () => void;
  /** Requests a product-owned context menu for this concrete Activity Bar button. */
  onContextMenu?: BarItemContextMenuHandler;
  /** Receives the concrete trigger button for anchored product surfaces. */
  buttonRef?: (button: HTMLButtonElement | null) => void;
  /** ARIA disclosure state for a surface controlled by this item. */
  ariaExpanded?: boolean | (() => boolean | undefined);
  /** ID of the surface controlled by this item. */
  ariaControls?: string;
  /** Semantic kind of popup opened by this item. */
  ariaHasPopup?: 'menu' | 'listbox' | 'tree' | 'grid' | 'dialog' | boolean;
  /**
   * How this item should affect the sidebar collapsed state when clicked.
   *
   * - `toggle` (default): VSCode-style behavior (change tab, open sidebar; click active tab to collapse).
   * - `preserve`: change tab without mutating the collapsed state (useful for fullScreen pages).
   */
  collapseBehavior?: ActivityBarCollapseBehavior;
}

export interface ActivityBarProps {
  items: ActivityBarItem[];
  bottomItems?: ActivityBarItem[];
  /** Commits the visible reorderable IDs; persistence belongs to the host. */
  onReorder?: (ids: string[]) => void;
  activeId: string;
  onActiveChange: (id: string, opts?: { openSidebar?: boolean }) => void;
  collapsed?: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
  ariaLabel?: string;
  class?: string;
}

/**
 * VSCode-style Activity Bar
 * Vertical icon strip on the left side
 */
export function ActivityBar(props: ActivityBarProps) {
  // Cache potentially-dynamic props under a reactive owner so reading them in event handlers
  // doesn't create detached computations (Solid warns when that happens).
  let rail: HTMLDivElement | undefined;
  const elements = new Map<string, HTMLElement>();
  const itemByID = createMemo(() => new Map(props.items.map(item => [item.id, item])));
  const reorder = createBarReorder({
    keys: () => props.items.filter(item => item.reorderable !== false).map(item => item.id),
    elements, container: () => rail, onReorder: () => props.onReorder,
  });
  createBarLayoutMotion({ keys: () => props.items.map(item => item.id), elements, preview: () => reorder.position()?.order, drag: reorder.translation, axis: 'y' });
  const activeId = createMemo(() => props.activeId);
  const collapsed = createMemo(() => props.collapsed ?? false);
  const onActiveChange = createMemo(() => props.onActiveChange);
  const onCollapsedChange = createMemo(() => props.onCollapsedChange);

  const handleItemClick = (item: ActivityBarItem) => {
    if (item.onClick) {
      // Defer custom callback execution to let UI update first (consistent with CommandContext.execute)
      deferNonBlocking(() => item.onClick!());
      return;
    }

    const res = resolveActivityBarClick({
      clickedId: item.id,
      activeId: activeId(),
      collapsed: collapsed(),
      behavior: item.collapseBehavior,
    });

    // Tab switch (or page navigation)
    if (res.nextActiveId !== activeId()) {
      if (typeof res.openSidebar === 'boolean') {
        onActiveChange()(res.nextActiveId, { openSidebar: res.openSidebar });
      } else {
        onActiveChange()(res.nextActiveId);
      }
    }

    // Collapse/expand updates
    if (typeof res.nextCollapsed === 'boolean') {
      onCollapsedChange()?.(res.nextCollapsed);
    }
  };

  return (
    <nav
      data-floe-shell-slot="activity-bar"
      class={cn(
        'w-10 md:w-12 flex flex-col justify-between shrink-0 min-h-0',
        'bg-activity-bar border-r border-[var(--floe-line-quiet)]',
        props.class
      )}
      style={{ 'border-right-color': 'var(--activity-bar-border)' }}
      aria-label={props.ariaLabel}
    >
      {/* Top items */}
      <div ref={rail} class="flex flex-1 flex-col min-h-0 overflow-y-auto overflow-x-hidden">
        <OverlayScrollbars viewport={rail} verticalLabel={props.ariaLabel ?? 'Activity'} />
        <For each={props.items.map(item => item.id)}>
          {(id) => {
            const item = createMemo<ActivityBarItem>(previous => itemByID().get(id) ?? previous!,
              untrack(() => itemByID().get(id)!));
            return <ActivityBarButton
              item={item()}
              isActive={activeId() === id}
              onClick={event => { if (!reorder.consumeClick(event)) handleItemClick(item()); }}
              elementRef={element => { if (element) elements.set(id, element); else elements.delete(id); }}
              gesture={reorder}
              onReorderKey={event => reorder.keyDown(id, event)}
              reorderable={Boolean(props.onReorder) && item().reorderable !== false}
              dropEdge={reorder.position()?.key === id ? reorder.position()?.edge : undefined}
            />;
          }}
        </For>
      </div>

      {/* Bottom items */}
      <Show when={props.bottomItems?.length}>
        <div class="flex flex-col">
          <For each={props.bottomItems}>
            {(item) => (
              <ActivityBarButton
                item={item}
                isActive={activeId() === item.id}
                gesture={reorder}
                onClick={event => { if (!reorder.consumeClick(event)) handleItemClick(item); }}
              />
            )}
          </For>
        </div>
      </Show>
    </nav>
  );
}

interface ActivityBarButtonProps {
  item: ActivityBarItem;
  isActive: boolean;
  onClick: (event: MouseEvent) => void;
  elementRef?: (element: HTMLButtonElement | null) => void;
  gesture: ReturnType<typeof createBarReorder>;
  onReorderKey?: (event: KeyboardEvent) => void;
  reorderable?: boolean;
  dropEdge?: 'before' | 'after';
}

function ActivityBarButton(props: ActivityBarButtonProps) {
  let buttonRef: HTMLButtonElement | undefined;
  const badgeValue = () =>
    typeof props.item.badge === 'function' ? props.item.badge() : props.item.badge;
  const expanded = () =>
    typeof props.item.ariaExpanded === 'function'
      ? props.item.ariaExpanded()
      : props.item.ariaExpanded;
  const visuallyActive = () => props.isActive || expanded() === true;
  const held = () => props.gesture.held() === props.item.id;

  let releaseButtonRef: (() => void) | undefined;
  onMount(() => {
    const bind = props.item.buttonRef;
    const elementRef = props.elementRef;
    bind?.(buttonRef ?? null); elementRef?.(buttonRef ?? null);
    releaseButtonRef = () => { bind?.(null); elementRef?.(null); };
  });
  onCleanup(() => {
    if (buttonRef) props.gesture.release(buttonRef);
    releaseButtonRef?.();
  });

  const handleContextMenu: JSX.EventHandler<HTMLButtonElement, MouseEvent> = (event) => {
    if (!props.item.onContextMenu) return;
    event.preventDefault();
    event.stopPropagation();
    props.item.onContextMenu({
      trigger: event.currentTarget,
      clientX: event.clientX,
      clientY: event.clientY,
      source: 'pointer',
    });
  };

  const handleKeyDown: JSX.EventHandler<HTMLButtonElement, KeyboardEvent> = (event) => {
    props.onReorderKey?.(event);
    if (event.defaultPrevented || !props.item.onContextMenu || !isBarItemContextMenuKey(event)) return;
    event.preventDefault();
    event.stopPropagation();
    props.item.onContextMenu(keyboardBarItemContextMenuRequest(event.currentTarget));
  };

  return (
    <Tooltip
      content={props.item.label}
      disabled={props.item.tooltip === false}
      placement="right"
      keyboardFocusDelay={0}
      triggerClass="shrink-0"
      portalScope="viewport"
    >
      <button
        ref={buttonRef}
        type="button"
        data-floe-interactive="press"
        data-floe-bar-key={props.item.id}
        aria-keyshortcuts={props.reorderable ? 'Alt+Shift+ArrowUp Alt+Shift+ArrowDown' : undefined}
        style={{ 'touch-action': props.reorderable ? 'none' : undefined,
          // Inner ink/plate own hover motion; the outer slot has one transform owner.
          transition: 'none' }}
        onPointerDown={event => props.gesture.begin(props.item.id, event, !!props.reorderable)}
        onBlur={event => {
          // A page can take focus while the next click is already in flight.
          // The pointer session owns capture, cancellation and window blur.
          if (event.relatedTarget) props.gesture.clearFeedback(event.currentTarget);
        }}
        onDragStart={event => event.preventDefault()}
        class={cn(
          'group/activity-item relative w-full shrink-0 aspect-square flex items-center justify-center',
          held() ? 'cursor-grab' : 'cursor-pointer',
          'focus:outline-none focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-inset',
          'text-activity-bar-foreground',
          visuallyActive() && 'text-activity-bar-foreground-active'
        )}
        onClick={event => props.onClick(event)}
        onContextMenu={handleContextMenu}
        onKeyDown={handleKeyDown}
        aria-label={props.item.label}
        aria-pressed={props.isActive}
        aria-expanded={expanded()}
        aria-controls={props.item.ariaControls}
        aria-haspopup={props.item.ariaHasPopup ?? (props.item.onContextMenu ? 'menu' : undefined)}
      >
        {/* Only the hover layer fades. Selection and press must appear and clear
            on the first frame without compositing two state colors. */}
        <span
          aria-hidden="true"
          class={cn(
            'absolute inset-1.5 rounded-group',
            held() && 'shadow-sm',
            visuallyActive()
              ? 'bg-[var(--floe-state-selected-strong)]'
              : props.gesture.pressed() === props.item.id
                ? 'bg-[var(--floe-state-press)]'
                : 'before:absolute before:inset-0 before:rounded-[inherit] before:transition-colors before:duration-[var(--floe-duration-fast)] before:ease-[var(--floe-ease-out)] motion-reduce:before:transition-none group-hover/activity-item:before:bg-[var(--floe-state-hover)]'
          )}
        />

        {/* No edge marker: the tinted plate is the whole "you are here" signal.
            A rail-width bar on a 48px column just crowds the glyph. */}

        {/* Icon steps one ink level on hover rather than scaling or shifting. At
            this size a 1px translation resamples the glyph into grey; a colour
            step holds the silhouette exactly while still reading as attention. */}
        <Dynamic
          component={props.item.icon}
          active={visuallyActive()}
          class={cn(
            'relative w-5 h-5 transition-colors duration-[var(--floe-duration-fast)] ease-[var(--floe-ease-out)]',
            visuallyActive()
              ? 'text-activity-bar-foreground-active'
              : 'group-hover/activity-item:text-activity-bar-foreground-active'
          )}
        />

        <Show when={props.dropEdge}><span aria-hidden="true" style={{ position: 'absolute', left: '6px', right: '6px', height: '2px', background: 'var(--ring)', 'border-radius': '2px', top: props.dropEdge === 'before' ? '0' : undefined, bottom: props.dropEdge === 'after' ? '0' : undefined }} /></Show>
        {/* Badge */}
        <Show when={badgeValue()}>
          <span
            class={cn(
              'absolute top-0.5 right-0.5 min-w-3.5 h-3.5 px-1',
              'flex items-center justify-center',
              'text-[length:var(--floe-type-caption)] font-medium rounded-full',
              'bg-activity-bar-badge text-activity-bar-badge-foreground'
            )}
          >
            {typeof badgeValue() === 'number' && (badgeValue() as number) > 99
              ? '99+'
              : badgeValue()}
          </span>
        </Show>
      </button>
    </Tooltip>
  );
}
