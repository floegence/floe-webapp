import { Show, For, createEffect, createMemo, createSignal, createUniqueId } from 'solid-js';
import { Portal, Dynamic } from 'solid-js/web';
import { cn } from '../../utils/cn';
import { useCommand, type Command } from '../../context/CommandContext';
import { Search } from '../icons';
import { useResolvedFloeConfig } from '../../context/FloeConfigContext';
import { useOverlayMask } from '../../hooks/useOverlayMask';
import { matchKeybind } from '../../utils/keybind';
import { createFloatingPresence } from './floatingPresence';

/**
 * Command palette / search modal
 */
export interface CommandPaletteProps {
  /** Optional global stacking layer shared by the backdrop and palette panel. */
  zIndex?: number;
}

const KBD =
  'px-1.5 py-0.5 rounded-xs border border-[var(--floe-line)] ' +
  'bg-[var(--floe-well)] text-[var(--floe-ink-quiet)] ' +
  'text-[length:var(--floe-type-caption)] font-mono leading-none';

export function CommandPalette(props: CommandPaletteProps = {}) {
  const command = useCommand();
  const floe = useResolvedFloeConfig();
  const listId = createUniqueId();
  let resultsRef: HTMLDivElement | undefined;
  let rootRef: HTMLDivElement | undefined;
  const [selectedIndex, setSelectedIndex] = createSignal(0);
  const palettePresence = createFloatingPresence({
    open: command.isOpen,
    element: () => rootRef,
  });

  useOverlayMask({
    open: command.isOpen,
    root: () => rootRef,
    onClose: () => command.close(),
    lockBodyScroll: true,
    trapFocus: true,
    closeOnEscape: true,
    escapeKeyPhase: 'bubble',
    blockHotkeys: true,
    // Prevent scroll bleed on the backdrop while keeping the results list scrollable.
    blockWheel: 'outside',
    blockTouchMove: 'outside',
    autoFocus: { selector: 'input' },
    restoreFocus: true,
  });

  const groupedCommands = createMemo(() => {
    const groups = new Map<string, Command[]>();
    if (!palettePresence.mounted()) return [];
    for (const entry of command.filteredCommands()) {
      const category = entry.category ?? '';
      const group = groups.get(category);
      if (group) group.push(entry);
      else groups.set(category, [entry]);
    }
    return Array.from(groups.entries());
  });
  const orderedCommands = createMemo(() => groupedCommands().flatMap(([, entries]) => entries));
  const selected = () => orderedCommands()[selectedIndex()];
  const searchPending = () => command.searchPending?.() ?? false;
  const optionId = (entry: Command) => `${listId}-${encodeURIComponent(entry.id)}`;

  createEffect(() => {
    if (!command.isOpen()) return;
    orderedCommands();
    setSelectedIndex(0);
    if (resultsRef) resultsRef.scrollTop = 0;
  });

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.isComposing || event.keyCode === 229) return;
    // Mirror CommandContext behavior: allow the palette keybind to toggle/close while open.
    if (matchKeybind(event, floe.config.commands.palette.keybind)) {
      event.preventDefault();
      command.close();
      return;
    }

    if (event.key === 'Enter') {
      event.preventDefault();
      const entry = selected();
      if (entry && !searchPending()) command.execute(entry.id);
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const last = orderedCommands().length - 1;
    if (last < 0 || searchPending()) return;
    const step = event.key === 'ArrowDown' ? 1 : -1;
    setSelectedIndex((index) => Math.max(0, Math.min(index + step, last)));
    resultsRef?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  };

  return (
    <Show when={palettePresence.mounted()}>
      <Portal>
        {/* Backdrop */}
        <div
          class={cn(
            'fixed inset-0',
            'floe-floating-presence floe-floating-backdrop',
            props.zIndex === undefined && 'z-50'
          )}
          style={{ 'z-index': props.zIndex }}
          data-floe-dialog-backdrop
          data-floating-presence={palettePresence.state()}
          aria-hidden={palettePresence.exiting() ? 'true' : undefined}
          onClick={() => command.close()}
        />

        {/* Palette */}
        <div
          ref={rootRef}
          class={cn(
            'fixed left-1/2 top-[20%] -translate-x-1/2',
            props.zIndex === undefined && 'z-50',
            'w-[calc(100%-1.5rem)] max-w-xl max-h-[75dvh] flex flex-col',
            'bg-popover text-popover-foreground',
            'rounded-panel',
            'border border-[var(--floe-line)]',
            'shadow-[var(--floe-elevation-float-strong)]',
            'floe-floating-presence floe-floating-dialog-panel',
            'overflow-hidden'
          )}
          style={{ 'z-index': props.zIndex }}
          data-floe-surface="floating"
          role="dialog"
          aria-modal="true"
          inert={palettePresence.exiting()}
          aria-label={floe.config.strings.topBar.searchPlaceholder}
          data-floating-presence={palettePresence.state()}
          aria-hidden={palettePresence.exiting() ? 'true' : undefined}
        >
          {/* Search input */}
          <div
            data-floe-input-surface
            class="flex shrink-0 items-center gap-3 px-4 border-b border-[var(--floe-line)]"
          >
            <Search class="w-4 h-4 text-[var(--floe-ink-quiet)] flex-shrink-0" />
            <input
              type="text"
              role="combobox"
              aria-label={floe.config.strings.commandPalette.placeholder}
              aria-controls={listId}
              aria-expanded={command.isOpen()}
              aria-autocomplete="list"
              aria-activedescendant={selected() ? optionId(selected()) : undefined}
              autocomplete="off"
              onKeyDown={handleKeyDown}
              placeholder={floe.config.strings.commandPalette.placeholder}
              class={cn(
                'flex-1 min-w-0 h-12 bg-transparent',
                'text-base sm:text-[length:var(--floe-type-heading-sm)] leading-[var(--floe-line-body)]',
                'placeholder:text-[var(--floe-field-placeholder)]',
                'focus:outline-none'
              )}
              value={command.search()}
              onInput={(e) => command.setSearch(e.currentTarget.value)}
            />
            <button
              type="button"
              class="cursor-pointer rounded-sm p-1 hover:bg-[var(--floe-state-hover)]"
              onClick={command.close}
            >
              <kbd class={KBD}>{floe.config.strings.commandPalette.esc}</kbd>
            </button>
          </div>

          {/* Results */}
          <div
            ref={resultsRef}
            id={listId}
            role="listbox"
            aria-label={floe.config.strings.topBar.searchPlaceholder}
            aria-busy={searchPending()}
            class="min-h-0 max-h-80 overflow-y-auto overscroll-contain p-1.5 scroll-py-1.5 empty:p-0"
          >
            <For each={groupedCommands()}>
              {([category, commands]) => (
                <div role={category ? 'group' : undefined} aria-label={category || undefined}>
                  <Show when={category}>
                    <div class="px-2.5 pt-2 pb-1 text-caption font-semibold uppercase tracking-[var(--floe-tracking-caps)] text-[var(--floe-ink-quiet)]">
                      {category}
                    </div>
                  </Show>
                  <For each={commands}>
                    {(entry) => (
                      <div
                        id={optionId(entry)}
                        role="option"
                        aria-selected={selected() === entry}
                        class={cn(
                          'flex items-center gap-2.5 px-2.5 py-1.5 rounded-control cursor-pointer',
                          'min-h-[var(--floe-row-height)] text-sm',
                          selected() === entry &&
                            'bg-[var(--floe-state-selected)] text-[var(--floe-selected-ink)]'
                        )}
                        onPointerMove={(event) => {
                          if (event.pointerType === 'mouse' && selected() !== entry) {
                            setSelectedIndex(orderedCommands().indexOf(entry));
                          }
                        }}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => !searchPending() && command.execute(entry.id)}
                      >
                        <Show when={entry.icon}>
                          <Dynamic component={entry.icon} class="size-4 shrink-0" />
                        </Show>
                        <div class="min-w-0 flex-1 [overflow-wrap:anywhere]">
                          <span class="font-medium">{entry.title}</span>
                          <Show when={entry.description}>
                            <div class="text-xs text-[var(--floe-ink-soft)]">{entry.description}</div>
                          </Show>
                        </div>
                        <Show when={entry.keybind}>
                          <kbd class={KBD}>{command.getKeybindDisplay(entry.keybind!)}</kbd>
                        </Show>
                      </div>
                    )}
                  </For>
                </div>
              )}
            </For>
          </div>
          <Show when={!orderedCommands().length}>
            <div role="status" class="px-4 py-10 text-center text-sm text-[var(--floe-ink-soft)]">
              {floe.config.strings.commandPalette.empty}
            </div>
          </Show>
        </div>
      </Portal>
    </Show>
  );
}
