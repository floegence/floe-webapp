import { For } from 'solid-js';
import {
  cn,
  getShellThemePresetsForMode,
  useTheme,
  type FloeShellThemeMode,
} from '@floegence/floe-webapp-core';
import { Moon, Sun } from '@floegence/floe-webapp-core/icons';
import { ThemePicker } from '@floegence/floe-webapp-core/ui';

const themeModes = [
  { value: 'system', label: 'System', icon: undefined },
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
] as const;

export function PresetChoices(props: { mode?: FloeShellThemeMode; label: string }) {
  const theme = useTheme();
  const mode = () => props.mode ?? theme.resolvedTheme();
  return (
    <ThemePicker
      mode={props.mode ?? theme.theme()}
      modes={props.mode ? [] : themeModes}
      modeLabel="Color mode"
      presets={getShellThemePresetsForMode(theme.shellPresets(), mode())}
      selectedPreset={theme.shellPresetForMode(mode())?.name}
      presetLabel={preset => preset.displayName}
      presetsLabel={props.label}
      pendingLabel="Applying theme"
      onModeChange={value => {
        if (value === 'light' || value === 'dark' || value === 'system') theme.setTheme(value);
      }}
      onPresetChange={preset => {
        if (props.mode) theme.selectShellTheme(props.mode, preset.name);
        else theme.setShellPreset(preset.name);
      }}
    />
  );
}

export function ShellThemePicker() {
  const theme = useTheme();
  return (
    <div class="space-y-4">
      <div class="grid grid-cols-3 gap-0.5 rounded-md bg-[var(--floe-well)] p-0.5" role="group" aria-label="Color mode">
        <For each={themeModes}>
          {mode => {
            const Icon = mode.icon;
            return (
              <button
                type="button"
                aria-pressed={theme.theme() === mode.value}
                class={cn(
                  'inline-flex h-7 min-w-0 items-center justify-center gap-1 rounded-sm px-1.5 text-caption font-medium transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  theme.theme() === mode.value
                    ? 'bg-[var(--floe-plane-raised)] text-[var(--floe-ink)] shadow-sm'
                    : 'text-[var(--floe-ink-soft)] hover:bg-[var(--floe-state-hover)] hover:text-foreground'
                )}
                onClick={() => theme.setTheme(mode.value)}
              >
                {Icon ? <Icon class="h-3 w-3" /> : null}
                <span class="truncate">{mode.label}</span>
              </button>
            );
          }}
        </For>
      </div>
      <For each={['light', 'dark'] as const}>
        {mode => {
          const label = mode === 'light' ? 'Light themes' : 'Dark themes';
          return (
            <section class="space-y-2">
              <h3 class="text-xs font-medium text-[var(--floe-ink-soft)]">{label}</h3>
              <PresetChoices mode={mode} label={label} />
            </section>
          );
        }}
      </For>
    </div>
  );
}
