import { type Component, For, Show, createEffect, createMemo, createSignal, onCleanup, onMount } from 'solid-js';
import { Dynamic } from 'solid-js/web';
import { cn } from '../../utils/cn';
import { deferNonBlocking } from '../../utils/defer';
import type { ActivityBarItem } from './ActivityBar';

export interface MobileTabBarItem extends Pick<ActivityBarItem, 'buttonRef' | 'ariaExpanded' | 'ariaControls' | 'ariaHasPopup'> {
  id: string;
  icon: Component<{ class?: string; active?: boolean }>;
  label: string;
  badge?: number | string | (() => number | string | undefined);
  /** Custom click handler. If provided, takes precedence over onSelect (consistent with ActivityBar). */
  onClick?: () => void;
}

export interface MobileTabBarProps {
  ref?: (element: HTMLElement) => void;
  actions?: MobileTabBarItem[];
  hidden?: boolean;
  items: MobileTabBarItem[];
  activeId: string;
  onSelect: (id: string) => void;
  ariaLabel?: string;
  class?: string;
}

function isExpanded(item: MobileTabBarItem) {
  return typeof item.ariaExpanded === 'function' ? item.ariaExpanded() : item.ariaExpanded;
}

/**
 * Mobile-optimized bottom tab bar with horizontal scrolling
 */
export function MobileTabBar(props: MobileTabBarProps) {
  let scrollRef: HTMLDivElement | undefined;
  const [canScrollLeft, setCanScrollLeft] = createSignal(false);
  const [canScrollRight, setCanScrollRight] = createSignal(false);
  let rafId: number | null = null;

  const checkScroll = () => {
    if (!scrollRef) return;
    setCanScrollLeft(scrollRef.scrollLeft > 0);
    setCanScrollRight(scrollRef.scrollLeft < scrollRef.scrollWidth - scrollRef.clientWidth - 1);
  };

  const scheduleCheckScroll = () => {
    if (rafId !== null) return;
    if (typeof requestAnimationFrame === 'undefined') {
      checkScroll();
      return;
    }
    rafId = requestAnimationFrame(() => {
      rafId = null;
      checkScroll();
    });
  };

  const activeIndex = createMemo(() => props.items.findIndex((item) => item.id === props.activeId));
  const tabStopIndex = () => activeIndex() < 0 && !props.actions?.some(isExpanded) ? 0 : activeIndex();

  const selectItemAt = (index: number) => {
    const item = props.items[index];
    if (!item) return;
    scrollRef?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[index]?.focus();
    if (item.onClick) {
      deferNonBlocking(() => item.onClick!());
      return;
    }
    props.onSelect(item.id);
  };

  createEffect(() => {
    if (props.hidden) return;
    const index = activeIndex();
    const frame = requestAnimationFrame(() => {
      const active = scrollRef?.children[index];
      active?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      checkScroll();
    });
    onCleanup(() => cancelAnimationFrame(frame));
  });

  onCleanup(() => {
    if (rafId !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  });

  return (
    <nav
      ref={props.ref}
      hidden={props.hidden}
      data-floe-shell-slot="mobile-tab-bar"
      class={cn(
        // Same safe-area rule as TopBar: keep the visual bar height stable, and
        // add safe-area padding on an outer wrapper (avoid squeezing content).
        'relative shrink-0 bg-background border-t border-[var(--floe-line)] safe-bottom safe-left safe-right',
        props.class
      )}
      style={{ 'border-top-color': 'var(--bottom-bar-border)' }}
      aria-label={props.ariaLabel}
    >
      <div class="relative flex h-14">
        <div class="relative min-w-0 flex-1">
        {/* Scroll indicators */}
        <Show when={canScrollLeft()}>
          <div class="absolute left-0 top-0 bottom-0 w-8 bg-gradient-to-r from-background to-transparent z-10 pointer-events-none" />
        </Show>
        <Show when={canScrollRight()}>
          <div class="absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-background to-transparent z-10 pointer-events-none" />
        </Show>

        {/* Tab items */}
        <div
          ref={scrollRef}
          class="h-full flex items-center overflow-x-auto scrollbar-hide snap-x snap-mandatory"
          style={{ '-webkit-overflow-scrolling': 'touch' }}
          onScroll={scheduleCheckScroll}
          role="tablist"
          aria-orientation="horizontal"
        >
          <For each={props.items}>
            {(item, index) => (
              <MobileTabItem
                item={item}
                isActive={index() === activeIndex()}
                tabStop={index() === tabStopIndex()}
                index={index()}
                itemCount={props.items.length}
                onClick={() => {
                  // UI response first: trigger haptic feedback immediately
                  if ('vibrate' in navigator) {
                    navigator.vibrate(10);
                  }

                  // UI-owned selection state should update synchronously.
                  const onClick = item.onClick;
                  const onSelect = props.onSelect;
                  const id = item.id;
                  if (item.onClick) {
                    deferNonBlocking(() => onClick!());
                  } else {
                    onSelect(id);
                  }
                }}
                onKeyboardSelect={(nextIndex) => selectItemAt(nextIndex)}
              />
            )}
          </For>
        </div>
        </div>
        <Show when={props.actions?.length}>
          <div data-floe-mobile-navigation-actions class="flex shrink-0 border-l border-[var(--floe-line)]">
            <For each={props.actions}>{(item) => <MobileTabItem item={item} action
              isActive={false} index={0} itemCount={1}
              onKeyboardSelect={() => {}}
              onClick={() => item.onClick?.()} />}</For>
          </div>
        </Show>
      </div>
    </nav>
  );
}

interface MobileTabItemProps {
  action?: boolean;
  tabStop?: boolean;
  item: MobileTabBarItem;
  isActive: boolean;
  index: number;
  itemCount: number;
  onClick: () => void;
  onKeyboardSelect: (nextIndex: number) => void;
}

function MobileTabItem(props: MobileTabItemProps) {
  let buttonRef: HTMLButtonElement | undefined;
  const expanded = () => isExpanded(props.item);
  onMount(() => props.item.buttonRef?.(buttonRef ?? null));
  onCleanup(() => props.item.buttonRef?.(null));
  const badgeValue = () => (
    typeof props.item.badge === 'function' ? props.item.badge() : props.item.badge
  );

  return (
    <button
      ref={buttonRef}
      type="button"
      class={cn(
        'relative flex-shrink-0 flex flex-col items-center justify-center',
        'min-w-16 h-full px-3 snap-center',
        'transition-[color,background-color] duration-[var(--floe-duration-fast)] ease-[var(--floe-ease-out)]',
        'hover:bg-[var(--floe-state-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
        props.action && 'w-16 px-1',
        expanded() && 'bg-[var(--floe-state-selected)] text-foreground',
        props.isActive
          ? 'text-[var(--floe-selected-ink)]'
          : 'text-[var(--floe-ink-soft)] active:text-foreground'
      )}
      onClick={() => props.onClick()}
      aria-label={props.item.label}
      aria-selected={props.action ? undefined : props.isActive}
      data-floe-mobile-tab={props.action ? undefined : ''}
      aria-expanded={expanded()}
      aria-controls={props.item.ariaControls}
      aria-haspopup={props.item.ariaHasPopup}
      role={props.action ? undefined : 'tab'}
      tabIndex={props.action || props.tabStop ? 0 : -1}
      onKeyDown={(event) => {
        if (props.action) return;
        let nextIndex: number | null = null;
        switch (event.key) {
          case 'ArrowRight':
          case 'ArrowDown':
            nextIndex = (props.index + 1) % props.itemCount;
            break;
          case 'ArrowLeft':
          case 'ArrowUp':
            nextIndex = (props.index - 1 + props.itemCount) % props.itemCount;
            break;
          case 'Home':
            nextIndex = 0;
            break;
          case 'End':
            nextIndex = props.itemCount - 1;
            break;
          default:
            return;
        }
        event.preventDefault();
        props.onKeyboardSelect(nextIndex);
      }}
    >
      <div class={cn('relative', props.isActive && 'before:absolute before:-inset-x-3 before:-inset-y-0.5 before:rounded-full before:bg-[var(--floe-state-selected)]')}>
        <Dynamic component={props.item.icon} class="size-5" active={props.isActive || expanded() === true} />
        {/* Badge */}
        <Show when={badgeValue()}>
          <span
            class={cn(
              'absolute -top-1 -right-2 min-w-4 h-4 px-1',
              'flex items-center justify-center',
              'text-caption font-medium rounded-full',
              'bg-primary text-primary-foreground'
            )}
          >
            {typeof badgeValue() === 'number' && (badgeValue() as number) > 99
              ? '99+'
              : badgeValue()}
          </span>
        </Show>
      </div>

      {/* Label */}
      <span
        class={cn(
          'mt-1 text-caption font-medium truncate max-w-full',
          props.isActive && 'font-semibold'
        )}
      >
        {props.item.label}
      </span>

    </button>
  );
}
