import { For, Show, untrack, createEffect, createMemo, createSignal, onCleanup } from 'solid-js';
import { Skeleton } from '../loading/Skeleton';
import { cn } from '../../utils/cn';
import { useResizeObserver } from '../../hooks/useResizeObserver';
import { useVirtualWindow } from '../../hooks/useVirtualWindow';
import { FILE_OVERSCAN_LIMIT, useFileBrowser } from './FileBrowserContext';
import {
  useFileBrowserDrag,
  type FileBrowserDragContextValue,
} from '../../context/FileBrowserDragContext';
import { FileItemIcon } from './FileIcons';
import type { FileItem, FilterMatchInfo } from './types';
import { FileItemDecorationBadge, fileItemDecorationNameClass } from './FileItemDecorations';
import { createLongPressContextMenuHandlers } from './longPressContextMenu';
import { fileBrowserTouchTargetAttrs } from './touchInteractionGuard';
import { createItemContextMenuEvent } from './contextMenuEvent';
import { FILE_BROWSER_MARQUEE_OVERLAY_CLASS, createFileBrowserMarqueeSelection } from './useFileBrowserMarqueeSelection';
import { isPrimaryModKeyPressed } from '../../utils/keybind';

export interface FileGridViewProps {
  class?: string;
  /** No successful directory result exists yet. Do not set during background refresh. */
  initializing?: boolean;
  /** Instance ID for drag operations */
  instanceId?: string;
  /** Whether drag and drop is enabled */
  enableDragDrop?: boolean;
}

const FILE_GRID_TILE_CLASS = 'relative flex flex-col items-center gap-2 p-3 rounded-control h-28';
const FILE_GRID_ICON_CLASS = 'w-12 h-12 flex items-center justify-center rounded-control relative';
const FILE_GRID_NAME_CLASS = 'block w-full min-w-0 truncate px-1 text-xs text-center';

/**
 * Render file name with highlighted matched characters
 */
function HighlightedName(props: { name: string; match: FilterMatchInfo | null }) {
  const segments = createMemo(() => {
    if (!props.match || props.match.matchedIndices.length === 0) {
      return [{ text: props.name, highlight: false }];
    }

    const result: Array<{ text: string; highlight: boolean }> = [];
    const indices = new Set(props.match.matchedIndices);
    let currentText = '';
    let currentHighlight = false;

    for (let i = 0; i < props.name.length; i++) {
      const isHighlight = indices.has(i);
      if (i === 0) {
        currentHighlight = isHighlight;
        currentText = props.name[i];
      } else if (isHighlight === currentHighlight) {
        currentText += props.name[i];
      } else {
        result.push({ text: currentText, highlight: currentHighlight });
        currentText = props.name[i];
        currentHighlight = isHighlight;
      }
    }
    if (currentText) {
      result.push({ text: currentText, highlight: currentHighlight });
    }

    return result;
  });

  return (
    <>
      <For each={segments()}>
        {(seg) => (
          <Show when={seg.highlight} fallback={<>{seg.text}</>}>
            <mark class="bg-warning/40 text-inherit rounded-sm">{seg.text}</mark>
          </Show>
        )}
      </For>
    </>
  );
}

/**
 * Grid/tile view for displaying files in a card format
 */
export function FileGridView(props: FileGridViewProps) {
  const ctx = useFileBrowser();
  const dragContext = useFileBrowserDrag();
  const isDragEnabled = () => (props.enableDragDrop ?? true) && !!dragContext;
  const instanceId = () => props.instanceId ?? 'default';

  // Width-based column count (container query-like) so the grid adapts to the FileBrowser panel width,
  // not the viewport width. This avoids "always 6 columns" when the panel is narrow (e.g. sidebar open).
  const MIN_TILE_WIDTH_PX = 180;
  const MIN_COLUMNS = 2;
  const MAX_COLUMNS = 6;
  const [measureEl, setMeasureEl] = createSignal<HTMLDivElement | null>(null);
  const measureSize = useResizeObserver(measureEl, { preserveWhenHidden: true });
  // The tile and gap are rem-based. Read fractional CSS pixels only on resize,
  // independent of any canvas transform and the number of mounted rows.
  const geometry = createMemo(() => {
    const el = measureEl();
    const measured = measureSize();
    if (!el || !measured?.height) return { pitch: 120, gap: 8 };
    const style = getComputedStyle(el);
    const gap = Number.parseFloat(style.rowGap) || 0;
    return { pitch: (Number.parseFloat(style.height) || measured.height) + gap, gap };
  });
  const columns = createMemo(() => {
    const width = measureSize()?.width ?? 0;
    if (width <= 0) return MIN_COLUMNS;

    const { gap } = geometry();
    const computed = Math.floor((width + gap) / (MIN_TILE_WIDTH_PX + gap));
    return Math.max(MIN_COLUMNS, Math.min(MAX_COLUMNS, computed));
  });

  const rowHeightPx = createMemo(() => geometry().pitch);
  const rowCount = () => Math.ceil(ctx.currentFiles().length / Math.max(1, columns()));

  const virtualRows = useVirtualWindow({
    count: rowCount,
    itemSize: rowHeightPx,
    overscan: 2,
    directionalOverscanLimit: () => Math.floor(FILE_OVERSCAN_LIMIT / columns()),
  });

  const startIndex = () => virtualRows.range().start * columns();
  const endIndex = () => Math.min(ctx.currentFiles().length, virtualRows.range().end * columns());

  const visibleFiles = createMemo(() => ctx.currentFiles().slice(startIndex(), endIndex()));
  const tileRefs = new Map<string, HTMLButtonElement>();

  const registerTile = (id: string, el: HTMLButtonElement | null) => {
    if (el) {
      tileRefs.set(id, el);
      return;
    }
    tileRefs.delete(id);
  };

  // When the column count changes (panel resize), keep the top row's first item stable.
  // Without this, the same scrollTop would map to a different item index, which feels like an "offset jump".
  let scrollEl: HTMLDivElement | null = null;
  let lastColumns = MIN_COLUMNS;
  let lastPitch = untrack(rowHeightPx);
  let revealAnimationFrame = 0;
  createEffect(() => {
    const nextColumns = columns();
    const rowHeight = rowHeightPx();
    if (scrollEl && (nextColumns !== lastColumns || rowHeight !== lastPitch)) {
      const position = scrollEl.scrollTop / lastPitch;
      const row = Math.floor(position);
      const nextRow = Math.floor((row * lastColumns) / nextColumns);
      scrollEl.scrollTop = (nextRow + position - row) * rowHeight;
      virtualRows.onScroll();
    }
    lastPitch = rowHeight;
    lastColumns = nextColumns;
  });

  const revealRowAtIndex = (index: number) => {
    if (!scrollEl) return;

    const row = Math.floor(index / Math.max(1, columns()));
    const itemTop = row * rowHeightPx();
    const itemBottom = itemTop + rowHeightPx();
    const viewportTop = scrollEl.scrollTop;
    const viewportBottom = viewportTop + scrollEl.clientHeight;

    if (itemTop < viewportTop) {
      scrollEl.scrollTop = itemTop;
      virtualRows.onScroll();
      return;
    }
    if (itemBottom > viewportBottom) {
      scrollEl.scrollTop = Math.max(0, itemBottom - scrollEl.clientHeight);
      virtualRows.onScroll();
    }
  };

  createEffect(() => {
    const request = ctx.revealRequest();
    const files = ctx.currentFiles();
    columns();
    visibleFiles();
    if (!request) return;

    const targetIndex = files.findIndex((item) => item.id === request.targetId);
    if (targetIndex < 0) return;

    const targetTile = tileRefs.get(request.targetId);
    if (!targetTile) {
      revealRowAtIndex(targetIndex);
      return;
    }

    if (typeof cancelAnimationFrame === 'function' && revealAnimationFrame) {
      cancelAnimationFrame(revealAnimationFrame);
      revealAnimationFrame = 0;
    }

    const consume = () => {
      if (ctx.revealRequest()?.requestId !== request.requestId) return;
      tileRefs.get(request.targetId)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      ctx.selectItem(request.targetId, false);
      ctx.consumeRevealRequest(request.requestId);
    };

    if (typeof requestAnimationFrame === 'function') {
      revealAnimationFrame = requestAnimationFrame(() => {
        revealAnimationFrame = 0;
        consume();
      });
      return;
    }

    queueMicrotask(consume);
  });

  onCleanup(() => {
    if (typeof cancelAnimationFrame === 'function' && revealAnimationFrame) {
      cancelAnimationFrame(revealAnimationFrame);
    }
  });

  const marquee = createFileBrowserMarqueeSelection({
    getContainer: () => scrollEl,
    getOverlayHost: () => scrollEl,
    getVisibleItemIdsInOrder: () => ctx.currentFiles().map((item) => item.id),
    getElementForId: (id) => tileRefs.get(id) ?? null,
    getSelectedIds: () => [...ctx.selectedItems()],
    replaceSelection: (ids, options) => ctx.replaceSelection(ids, options),
    clearSelection: ctx.clearSelection,
  });

  return (
    <div
      ref={(el) => {
        scrollEl = el;
        virtualRows.scrollRef(el);
        ctx.setScrollContainer(el);
      }}
      class={cn('relative h-full min-h-0 overflow-auto', props.class)}
      aria-busy={props.initializing || undefined}
      onScroll={virtualRows.onScroll}
      onPointerDown={marquee.onPointerDown}
    >
      <div class="p-3">
        <div class="h-0 overflow-hidden" aria-hidden="true">
          <div ref={(el) => setMeasureEl(el)} class="w-full h-28 gap-2" />
        </div>
        <Show
          when={!props.initializing}
          fallback={
            <div
              aria-hidden="true"
              class="grid gap-2"
              style={{ 'grid-template-columns': `repeat(${columns()}, minmax(0, 1fr))` }}
            >
              <For each={Array.from({ length: columns() * 2 })}>
                {() => (
                  <div data-file-browser-placeholder class={FILE_GRID_TILE_CLASS}>
                    <div class={FILE_GRID_ICON_CLASS}>
                      <Skeleton class="h-10 w-10 rounded-control" />
                    </div>
                    <span class={FILE_GRID_NAME_CLASS}>
                      <Skeleton class="mx-auto h-[var(--floe-line-caption)] w-24 max-w-full" />
                    </span>
                  </div>
                )}
              </For>
            </div>
          }
        >
          <Show
            when={ctx.currentFiles().length > 0}
            fallback={
              <div class="flex flex-col items-center justify-center h-32 gap-2 text-xs text-[var(--floe-ink-soft)]">
                <Show
                  when={ctx.filterQueryApplied().trim()}
                  fallback={<span>This folder is empty</span>}
                >
                  <span>No files matching "{ctx.filterQueryApplied()}"</span>
                  <button
                    type="button"
                    onClick={() => ctx.setFilterQuery('')}
                    class="px-2 py-1 rounded-xs bg-[var(--floe-well)] hover:bg-[var(--floe-state-press)] transition-colors"
                  >
                    Clear Filter
                  </button>
                </Show>
              </div>
            }
          >
            <div
              class="grid gap-2"
              style={{
                'grid-template-columns': `repeat(${columns()}, minmax(0, 1fr))`,
                'padding-top': `${virtualRows.paddingTop()}px`,
                'padding-bottom': `${virtualRows.paddingBottom()}px`,
              }}
            >
              <For each={visibleFiles()}>
                {(item) => (
                  <FileGridItem
                    item={item}
                    instanceId={instanceId()}
                    enableDragDrop={isDragEnabled()}
                    dragContext={dragContext}
                    registerTile={registerTile}
                  />
                )}
              </For>
            </div>
          </Show>
        </Show>
        <Show when={marquee.overlayStyle()}>
          {(style) => <div class={FILE_BROWSER_MARQUEE_OVERLAY_CLASS} style={style()} />}
        </Show>
      </div>
    </div>
  );
}

interface FileGridItemProps {
  item: FileItem;
  instanceId: string;
  enableDragDrop: boolean;
  dragContext: FileBrowserDragContextValue | undefined;
  registerTile: (id: string, el: HTMLButtonElement | null) => void;
}

function FileGridItem(props: FileGridItemProps) {
  const ctx = useFileBrowser();
  const isSelected = () => ctx.isSelected(props.item.id);
  const filterMatch = () => ctx.getFilterMatchForId(props.item.id);
  const item = untrack(() => props.item);
  const longPress = createLongPressContextMenuHandlers(ctx, item, { source: 'grid' });
  let lastPointerType: PointerEvent['pointerType'] | undefined;

  // Drag state
  let activePointerId: number | null = null;
  let dragStartX = 0;
  let dragStartY = 0;
  let isDragMode = false;
  const DRAG_THRESHOLD_PX = 5;
  const LONG_PRESS_DRAG_MS = 500;
  let longPressDragTimer: ReturnType<typeof setTimeout> | null = null;

  // Drop target state
  const [isDropHovered, setIsDropHovered] = createSignal(false);

  const isTouchLike = () => lastPointerType === 'touch' || lastPointerType === 'pen';

  const isFolder = () => props.item.type === 'folder';

  const canBeDropTarget = () => isFolder() && props.enableDragDrop && props.dragContext;

  // Check if this folder is a valid drop target
  const isValidDropTarget = () => {
    if (!canBeDropTarget() || !props.dragContext) return false;
    const state = props.dragContext.dragState();
    if (!state.isDragging) return false;
    return props.dragContext.canDropOn(
      state.draggedItems,
      props.item.path,
      props.item,
      props.instanceId
    );
  };

  // Check if currently being dragged
  const isBeingDragged = () => {
    if (!props.dragContext) return false;
    const state = props.dragContext.dragState();
    if (!state.isDragging) return false;
    return state.draggedItems.some((d) => d.item.id === props.item.id);
  };

  const clearDragTimers = () => {
    if (longPressDragTimer !== null) {
      clearTimeout(longPressDragTimer);
      longPressDragTimer = null;
    }
  };

  // Clean up global listeners
  const removeGlobalListeners = () => {
    if (typeof document === 'undefined') return;
    document.removeEventListener('pointermove', globalPointerMove, true);
    document.removeEventListener('pointerup', globalPointerUp, true);
    document.removeEventListener('pointercancel', globalPointerCancel, true);
  };

  // Add global listeners
  const addGlobalListeners = () => {
    if (typeof document === 'undefined') return;
    document.addEventListener('pointermove', globalPointerMove, true);
    document.addEventListener('pointerup', globalPointerUp, true);
    document.addEventListener('pointercancel', globalPointerCancel, true);
  };

  const stopDragOperation = (commit: boolean) => {
    clearDragTimers();
    removeGlobalListeners();

    // End drag in context
    if (isDragMode && props.dragContext) {
      props.dragContext.endDrag(commit);
    }

    activePointerId = null;
    isDragMode = false;
  };

  // If the tile is virtualized out or unmounted mid-gesture, always clean up.
  onCleanup(() => {
    props.registerTile(props.item.id, null);
    stopDragOperation(false);
  });

  const startDragOperation = (x: number, y: number) => {
    if (!props.enableDragDrop || !props.dragContext || isDragMode) return;

    isDragMode = true;

    // If item is not selected, select it
    if (!isSelected()) {
      ctx.selectItem(props.item.id, false);
    }

    // Get all selected items
    const selectedItems = ctx.getSelectedItemsList();
    const itemsToDrag = selectedItems.length > 0 && isSelected() ? selectedItems : [props.item];

    // Create dragged items
    const draggedItems = itemsToDrag.map((fileItem) => ({
      item: fileItem,
      sourceInstanceId: props.instanceId,
      sourcePath: ctx.currentPath(),
    }));

    // Trigger haptic feedback on mobile
    if (isTouchLike() && 'vibrate' in navigator) {
      try {
        navigator.vibrate(50);
      } catch {
        /* ignore */
      }
    }

    props.dragContext.startDrag(draggedItems, x, y);
  };

  // Global pointer event handlers
  const globalPointerMove = (e: PointerEvent) => {
    if (activePointerId !== e.pointerId) return;

    const deltaX = e.clientX - dragStartX;
    const deltaY = e.clientY - dragStartY;
    const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);

    // For touch, cancel drag if moved before long press completes
    if (isTouchLike() && !isDragMode) {
      if (distance > 10) {
        stopDragOperation(false);
        return;
      }
    }

    // For mouse, start drag after threshold
    if (!isTouchLike() && !isDragMode && distance > DRAG_THRESHOLD_PX) {
      startDragOperation(e.clientX, e.clientY);
    }

    // Update drag position if in drag mode
    if (isDragMode && props.dragContext) {
      props.dragContext.updateDrag(e.clientX, e.clientY);
    }
  };

  const globalPointerUp = (e: PointerEvent) => {
    if (activePointerId !== e.pointerId) return;
    longPress.onPointerUp();
    stopDragOperation(true);
  };

  const globalPointerCancel = (e: PointerEvent) => {
    if (activePointerId !== e.pointerId) return;
    longPress.onPointerCancel();
    stopDragOperation(false);
  };

  const handlePointerDown = (e: PointerEvent) => {
    lastPointerType = e.pointerType;

    // For context menu long press (non-drag)
    longPress.onPointerDown(e);

    // Only enable drag for primary button
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (!props.enableDragDrop || !props.dragContext) return;

    // Store pointer state
    activePointerId = e.pointerId;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    isDragMode = false;

    // Add global listeners for full-screen tracking
    addGlobalListeners();

    // For touch devices, use long press to initiate drag
    if (isTouchLike()) {
      clearDragTimers();
      longPressDragTimer = setTimeout(() => {
        if (activePointerId !== null && !isDragMode) {
          startDragOperation(dragStartX, dragStartY);
        }
      }, LONG_PRESS_DRAG_MS);
    }
  };

  // Local pointer move for updating lastPointerType
  const handlePointerMove = (e: PointerEvent) => {
    lastPointerType = e.pointerType;
    longPress.onPointerMove(e);
  };

  // Drop target handlers for folders
  const handlePointerEnter = (e: PointerEvent) => {
    if (!canBeDropTarget() || !props.dragContext) return;
    const state = props.dragContext.dragState();
    if (!state.isDragging) return;

    setIsDropHovered(true);
    const isValid = props.dragContext.canDropOn(
      state.draggedItems,
      props.item.path,
      props.item,
      props.instanceId
    );

    // Get the target element's bounding rect for fly-to animation
    const targetEl = e.currentTarget as HTMLElement;
    const targetRect = targetEl?.getBoundingClientRect() ?? null;

    props.dragContext.setDropTarget(
      {
        instanceId: props.instanceId,
        targetPath: props.item.path,
        targetItem: props.item,
      },
      isValid,
      targetRect
    );
  };

  const handlePointerLeave = (_e: PointerEvent) => {
    if (!props.dragContext) return;
    setIsDropHovered(false);

    const state = props.dragContext.dragState();
    if (state.isDragging && state.dropTarget?.targetPath === props.item.path) {
      props.dragContext.setDropTarget(null, false);
    }
  };

  const handleClick = (e: MouseEvent) => {
    // Skip if we just finished a drag operation
    if (isDragMode) {
      isDragMode = false;
      return;
    }
    if (longPress.consumeClickSuppression(e)) return;
    if (isTouchLike()) {
      ctx.openItem(props.item);
      return;
    }
    if (e.shiftKey) {
      ctx.selectRangeTo(props.item.id, isPrimaryModKeyPressed(e));
      return;
    }
    ctx.selectItem(props.item.id, isPrimaryModKeyPressed(e));
  };

  const handleDoubleClick = () => {
    if (isTouchLike()) return;
    ctx.openItem(props.item);
  };

  const handleContextMenu = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isTouchLike()) return;

    // If item is not selected, select it first
    ctx.ensureContextMenuSelection(props.item.id);

    // Get all selected items for the context menu
    const selectedFromCurrent = ctx.getSelectedItemsList();
    const selectedItems = selectedFromCurrent.length > 0 ? selectedFromCurrent : [props.item];

    ctx.showContextMenu(
      createItemContextMenuEvent({
        x: e.clientX,
        y: e.clientY,
        triggerItem: props.item,
        items: selectedItems,
        source: 'grid',
      })
    );
  };

  // Get drag state for styling
  const dragState = () => props.dragContext?.dragState();
  const isGlobalDragging = () => dragState()?.isDragging ?? false;
  const isActiveDropTarget = () => isDropHovered() && isGlobalDragging() && canBeDropTarget();

  return (
    <button
      ref={(el) => {
        props.registerTile(props.item.id, el);
      }}
      type="button"
      data-file-browser-item-id={props.item.id}
      data-file-browser-item-path={props.item.path}
      aria-pressed={isSelected()}
      {...fileBrowserTouchTargetAttrs}
      title={props.item.name}
      onClick={handleClick}
      onDblClick={handleDoubleClick}
      onContextMenu={handleContextMenu}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      class={cn(
        FILE_GRID_TILE_CLASS,
        'group cursor-pointer',
        'transition-[background-color,transform,opacity,box-shadow] duration-[var(--floe-duration-fast)] ease-out',
        /* Hover is the fill, not a zoom: a tile that grows under the pointer
         * makes the grid shift. Press settles on the shared scale step. */
        !isActiveDropTarget() && !isSelected() && 'hover:bg-[var(--floe-state-hover)]',
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
        'active:scale-[var(--floe-press-scale)]',
        isSelected() && 'bg-[var(--floe-state-selected)] ring-1 ring-inset ring-[var(--floe-accent-line)]',
        isSelected() && !isActiveDropTarget() && 'hover:bg-[var(--floe-state-selected-strong)]',
        // Drag state styling - being dragged items become translucent and shrink
        isBeingDragged() && 'opacity-40 scale-90',
        // Drop target styling - enhanced visual feedback for folders
        isActiveDropTarget() &&
          isValidDropTarget() && [
            'bg-primary/15 ring-2 ring-primary/60',
            'scale-105 shadow-[var(--floe-elevation-float)]',
          ],
        isActiveDropTarget() &&
          !isValidDropTarget() && ['bg-destructive/10 ring-2 ring-dashed ring-destructive/50']
      )}
    >
      {/* Selection indicator */}
      <Show when={isSelected()}>
        <div class="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-primary flex items-center justify-center">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="3"
            stroke-linecap="round"
            stroke-linejoin="round"
            class="w-2.5 h-2.5 text-primary-foreground"
          >
            <polyline points="20 6 9 17 4 12" />
          </svg>
        </div>
      </Show>

      {/* Icon */}
      <div class={FILE_GRID_ICON_CLASS}>
        <FileItemIcon item={props.item} size={40} class="w-10 h-10" />
        <FileItemDecorationBadge item={props.item} size="md" />
      </div>

      {/* Name */}
      <span
        class={cn(
          FILE_GRID_NAME_CLASS,
          'transition-colors duration-[var(--floe-duration-fast)]',
          fileItemDecorationNameClass(props.item),
          isSelected() && 'font-medium'
        )}
      >
        <HighlightedName name={props.item.name} match={filterMatch()} />
      </span>

      {/* Subtle glow effect on hover */}
      <div
        class={cn(
          'absolute inset-0 rounded-control opacity-0 transition-opacity duration-[var(--floe-duration-slow)]',
          'group-hover:opacity-100',
          'pointer-events-none'
        )}
        style={{
          background:
            props.item.type === 'folder'
              ? 'radial-gradient(circle at 50% 30%, color-mix(in srgb, var(--warning) 8%, transparent), transparent 70%)'
              : 'radial-gradient(circle at 50% 30%, color-mix(in srgb, var(--primary) 5%, transparent), transparent 70%)',
        }}
      />
    </button>
  );
}
