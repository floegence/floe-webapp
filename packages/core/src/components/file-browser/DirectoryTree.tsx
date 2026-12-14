import { For, Show, createMemo, untrack, createSignal } from 'solid-js';
import { cn } from '../../utils/cn';
import { useFileBrowser } from './FileBrowserContext';
import { useFileBrowserDrag, type FileBrowserDragContextValue } from '../../context/FileBrowserDragContext';
import { FileItemIcon } from './FileIcons';
import type { FileItem } from './types';
import { FileItemDecorationBadge, fileItemDecorationNameClass } from './FileItemDecorations';
import { ChevronRight } from '../icons';
import { createLongPressContextMenuHandlers } from './longPressContextMenu';
import { fileBrowserTouchTargetAttrs } from './touchInteractionGuard';
import { createItemContextMenuEvent } from './contextMenuEvent';

export interface DirectoryTreeProps {
  class?: string;
  /** Instance ID for drag operations */
  instanceId?: string;
  /** Whether drag and drop is enabled */
  enableDragDrop?: boolean;
}

/**
 * Collapsible directory tree for sidebar navigation (folders only)
 */
export function DirectoryTree(props: DirectoryTreeProps) {
  const ctx = useFileBrowser();
  const dragContext = useFileBrowserDrag();
  const isDragEnabled = () => (props.enableDragDrop ?? true) && !!dragContext;
  const instanceId = () => props.instanceId ?? 'default';

  // Filter to only show folders at the root level
  const folders = createMemo(() => ctx.files().filter((item) => item.type === 'folder'));

  return (
    <div
      class={cn('flex flex-col', props.class)}
      // Prevent browser context menu inside the tree area.
      onContextMenu={(e) => e.preventDefault()}
    >
      <TreeNode
        items={folders()}
        depth={0}
        instanceId={instanceId()}
        enableDragDrop={isDragEnabled()}
        dragContext={dragContext}
      />
    </div>
  );
}

interface TreeNodeProps {
  items: FileItem[];
  depth: number;
  instanceId: string;
  enableDragDrop: boolean;
  dragContext: FileBrowserDragContextValue | undefined;
}

function TreeNode(props: TreeNodeProps) {
  // Only render folders
  const folders = createMemo(() => props.items.filter((item) => item.type === 'folder'));

  return (
    <For each={folders()}>
      {(item) => (
        <FolderTreeItem
          item={item}
          depth={props.depth}
          instanceId={props.instanceId}
          enableDragDrop={props.enableDragDrop}
          dragContext={props.dragContext}
        />
      )}
    </For>
  );
}

interface TreeItemProps {
  item: FileItem;
  depth: number;
  instanceId: string;
  enableDragDrop: boolean;
  dragContext: FileBrowserDragContextValue | undefined;
}

function FolderTreeItem(props: TreeItemProps) {
  const ctx = useFileBrowser();
  const isExpanded = () => ctx.isExpanded(props.item.path);
  const isActive = () => ctx.currentPath() === props.item.path;
  const item = untrack(() => props.item);
  const longPress = createLongPressContextMenuHandlers(ctx, item, { selectOnOpen: false, source: 'tree' });
  let lastPointerType: PointerEvent['pointerType'] | undefined;

  // Drop target state
  const [isDropHovered, setIsDropHovered] = createSignal(false);

  const isTouchLike = () => lastPointerType === 'touch' || lastPointerType === 'pen';

  // Count only subfolders for the badge
  const subfolderCount = createMemo(() =>
    props.item.children?.filter((c) => c.type === 'folder').length ?? 0
  );

  // Check if folder has any subfolders
  const hasSubfolders = () => subfolderCount() > 0;

  // Check if this folder is a valid drop target
  const isValidDropTarget = () => {
    if (!props.enableDragDrop || !props.dragContext) return false;
    const state = props.dragContext.dragState();
    if (!state.isDragging) return false;
    return props.dragContext.canDropOn(
      state.draggedItems,
      props.item.path,
      props.item,
      props.instanceId
    );
  };

  // Get drag state for styling
  const dragState = () => props.dragContext?.dragState();
  const isGlobalDragging = () => dragState()?.isDragging ?? false;
  const isActiveDropTarget = () =>
    isDropHovered() && isGlobalDragging() && props.enableDragDrop;

  const handlePointerDown = (e: PointerEvent) => {
    lastPointerType = e.pointerType;
    longPress.onPointerDown(e);
  };

  const handlePointerMove = (e: PointerEvent) => {
    lastPointerType = e.pointerType;
    longPress.onPointerMove(e);
  };

  const handlePointerUp = (e: PointerEvent) => {
    lastPointerType = e.pointerType;
    longPress.onPointerUp();
  };

  const handlePointerCancel = (e: PointerEvent) => {
    lastPointerType = e.pointerType;
    longPress.onPointerCancel();
  };

  // Drop target handlers
  const handlePointerEnter = (e: PointerEvent) => {
    if (!props.enableDragDrop || !props.dragContext) return;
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

  const handleNavigate = (e: MouseEvent) => {
    if (longPress.consumeClickSuppression(e)) return;
    // Keep tree behavior consistent with list/grid "open folder" behavior:
    // navigating into a folder should also expand it in the tree.
    ctx.navigateTo(item);
  };

  const handleContextMenu = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isTouchLike()) return;

    ctx.showContextMenu(createItemContextMenuEvent({
      x: e.clientX,
      y: e.clientY,
      triggerItem: props.item,
      items: [props.item],
      source: 'tree',
    }));
  };

  const handleToggle = () => {
    if (!hasSubfolders()) return;
    ctx.toggleFolder(props.item.path);
  };

  return (
    <div class="flex flex-col">
      <div
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
        class={cn(
          'group flex items-center w-full min-h-[var(--floe-row-height)] py-1 text-[length:var(--floe-type-control)] leading-[var(--floe-line-control)]',
          'transition-[background-color,box-shadow] duration-[var(--floe-duration-fast)] ease-out',
          !isActiveDropTarget() && !isActive() && 'hover:bg-[var(--floe-state-hover)]',
          isActive() && 'bg-[var(--floe-state-selected)] text-[var(--floe-selected-ink)] font-medium',
          // Drop target styling - enhanced visual feedback
          isActiveDropTarget() && isValidDropTarget() && [
            'bg-primary/15 outline outline-2 outline-primary/60',
            'shadow-[var(--floe-elevation-raised)]'
          ],
          isActiveDropTarget() && !isValidDropTarget() && [
            'bg-destructive/10 outline outline-2 outline-dashed outline-destructive/50'
          ]
        )}
        style={{ 'padding-left': `${8 + props.depth * 12}px` }}
      >
        {/* Expand/collapse chevron - only render for folders that have subfolders */}
        <Show
          when={hasSubfolders()}
          fallback={<span class="flex-shrink-0 w-3.5 h-3.5" />}
        >
          <button
            type="button"
            onClick={handleToggle}
            class={cn(
              'flex-shrink-0 w-3.5 h-3.5 flex items-center justify-center cursor-pointer',
              'transition-transform duration-[var(--floe-duration-fast)]',
              isExpanded() && 'rotate-90',
              'focus:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-sidebar-ring'
            )}
            aria-label={isExpanded() ? 'Collapse folder' : 'Expand folder'}
          >
            <ChevronRight class="w-3 h-3 opacity-50" />
          </button>
        </Show>

        <button
          type="button"
          {...fileBrowserTouchTargetAttrs}
          aria-current={isActive() ? 'location' : undefined}
          onClick={handleNavigate}
          onContextMenu={handleContextMenu}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
          class={cn(
            'flex items-center gap-1 flex-1 min-w-0 text-left cursor-pointer pl-1',
            'focus:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-sidebar-ring'
          )}
        >
          {/* Folder icon */}
          <span class="relative flex-shrink-0 w-4 h-4">
            <FileItemIcon item={props.item} open={isExpanded()} size={16} class="w-4 h-4" />
            <FileItemDecorationBadge item={props.item} size="xs" />
          </span>

          {/* Folder name */}
          <span class={cn('truncate', fileItemDecorationNameClass(props.item))}>{props.item.name}</span>

          {/* Subfolder count badge */}
          <Show when={hasSubfolders()}>
            <span class="ml-auto mr-2 text-caption text-[var(--floe-ink-quiet)] opacity-0 group-hover:opacity-100 transition-opacity">
              {subfolderCount()}
            </span>
          </Show>
        </button>
      </div>

      {/* Children (only folders) */}
      <Show when={isExpanded() && hasSubfolders()}>
        <div
          class={cn(
            'overflow-hidden transition-opacity duration-[var(--floe-duration-base)]',
            isExpanded() ? 'opacity-100' : 'opacity-0'
          )}
        >
          <TreeNode
            items={props.item.children ?? []}
            depth={props.depth + 1}
            instanceId={props.instanceId}
            enableDragDrop={props.enableDragDrop}
            dragContext={props.dragContext}
          />
        </div>
      </Show>
    </div>
  );
}
