import { Show, type JSX } from 'solid-js';
import { cn } from '../../utils/cn';
import { useCommand } from '../../context/CommandContext';
import { Search } from '../icons';
import { useResolvedFloeConfig } from '../../context/FloeConfigContext';
import { useViewVisibility } from '../../context/ViewActivationContext';

export interface TopBarProps {
  logo?: JSX.Element;
  title?: string;
  actions?: JSX.Element;
  accessory?: () => JSX.Element;
  ariaLabel?: string;
  class?: string;
}

/**
 * Top command bar with logo, search trigger, and actions
 */
export function TopBar(props: TopBarProps) {
  const command = useCommand();
  const floe = useResolvedFloeConfig();
  const visible = useViewVisibility();
  const paletteEnabled = () => floe.config.commands.palette.enabled;

  return (
    <header
      data-floe-shell-slot="top-bar"
      data-floe-visible-header={visible() ? '' : undefined}
      class={cn(
        // Safe-area padding must not be applied on a fixed-height element (border-box),
        // otherwise the content gets squeezed on iOS notch devices.
        'shrink-0 bg-background border-b border-[var(--floe-line)] safe-top safe-left safe-right',
        props.class
      )}
      style={{ 'background-color': 'var(--activity-bar)', 'border-bottom-color': 'var(--top-bar-border)' }}
      aria-label={props.ariaLabel}
    >
      <div data-floe-top-bar-region="row" class="h-10 flex items-center gap-1.5 px-2 sm:gap-3 sm:px-2.5">
        {/* Logo */}
        <div data-floe-top-bar-region="brand" class="flex items-center gap-2 flex-shrink-0">
          {props.logo || (
            <div class="w-6 h-6 rounded-xs bg-primary flex items-center justify-center text-primary-foreground text-xs font-bold">
              F
            </div>
          )}
          <Show when={props.title}>
            <span class="font-medium text-caption tracking-tight hidden sm:inline">{props.title}</span>
          </Show>
        </div>

        {/* Search / Command Palette Trigger */}
        <Show when={props.accessory} keyed fallback={<button
          type="button"
          disabled={!paletteEnabled()}
          aria-label={floe.config.strings.topBar.searchPlaceholder}
          aria-haspopup="dialog"
          aria-expanded={command.isOpen()}
          class={cn(
            'min-w-0 size-8 sm:h-7 sm:flex-1 sm:max-w-sm flex items-center justify-center gap-2 sm:px-2.5',
            paletteEnabled() ? 'cursor-pointer' : 'cursor-not-allowed',
            'text-xs text-[var(--floe-ink-soft)]',
            'sm:bg-[var(--floe-plane-raised)] hover:bg-[var(--floe-state-hover)] hover:text-foreground rounded-control',
            'border border-transparent sm:border-[var(--floe-line)] hover:border-[var(--floe-line-strong)]',
            'transition-[background-color,border-color,color] duration-[var(--floe-duration-fast)] ease-[var(--floe-ease-in-out)]',
            'focus:outline-none focus-visible:ring-1 focus-visible:ring-ring',
            !paletteEnabled() && 'opacity-50 hover:bg-transparent'
          )}
          onClick={() => paletteEnabled() && command.open()}
        >
          <Search class="size-4 sm:size-3.5 shrink-0" />
          <span class="flex-1 text-left hidden sm:inline truncate">{floe.config.strings.topBar.searchPlaceholder}</span>
          <Show when={paletteEnabled()}>
            <kbd class="hidden md:inline text-caption px-1 py-0.5 rounded-xs bg-background/60 border border-[var(--floe-line)] font-mono shrink-0 leading-none">
              {command.getKeybindDisplay(floe.config.commands.palette.keybind)}
            </kbd>
          </Show>
        </button>}>
          {render => <div data-floe-top-bar-accessory class="relative min-w-0 flex-1 self-stretch">{render()}</div>}
        </Show>

        {/* Actions */}
        <div data-floe-top-bar-region="actions" class="ms-auto flex items-center gap-1">{props.actions}</div>
      </div>
    </header>
  );
}
