import { For, Show, createUniqueId, createEffect, createSignal, onCleanup, type JSX } from 'solid-js';
import { Check } from '../../icons';
import type { FloeThemePreset } from '../../themes';
import { resolveThemeTokenOverrides } from '../../styles/themes';
import { ThemeStudio, type ThemeStudioProps } from './ThemeStudio';

export interface ThemePickerProps {
  studio?: ThemeStudioProps;
  mode: string;
  modes: readonly { value: string; label: string }[];
  modeLabel: string;
  presets: readonly FloeThemePreset[];
  selectedPreset: string | undefined;
  presetLabel: (preset: FloeThemePreset) => string;
  presetsLabel: string;
  pending?: string;
  pendingLabel: string;
  error?: string;
  onModeChange: (mode: string) => void;
  onPresetChange: (preset: FloeThemePreset) => void;
}

function ThemePreview(props: { preset: FloeThemePreset; mode: string }) {
  const preview = () => props.preset.preview;
  const tokens = () => props.preset.semanticTokens ?? resolveThemeTokenOverrides(
    props.preset.tokens, props.preset.mode === 'dark' || (props.preset.mode !== 'light' && props.mode === 'dark') ? 'dark' : 'light'
  );
  const colors = () => preview()?.colors ?? [1, 2, 3, 4, 5].map(index => tokens()[`--chart-${index}`]);
  return (
    <span class="floe-theme-picker__preview" aria-hidden="true" style={{
      '--theme-preview-bg': preview()?.background ?? tokens()['--background'],
      '--theme-preview-fg': tokens()['--foreground'],
      '--theme-preview-surface': preview()?.surface ?? tokens()['--card'],
      '--theme-preview-sidebar': preview()?.sidebar ?? tokens()['--sidebar'],
      '--theme-preview-rail': tokens()['--activity-bar'],
      '--theme-preview-active': tokens()['--activity-bar-foreground-active'],
      '--theme-preview-border': preview()?.border ?? tokens()['--border'],
      '--theme-preview-primary': preview()?.primary ?? tokens()['--primary'],
    }}>
      <span class="floe-theme-picker__preview-rail"><i /><i /><i /></span>
      <span class="floe-theme-picker__preview-sidebar"><i /><i /><i /><i /></span>
      <span class="floe-theme-picker__preview-body">
        <span class="floe-theme-picker__preview-header"><i /><i /></span>
        <span class="floe-theme-picker__preview-chart">
          <For each={colors()}>{(color, index) => (
            <i style={{ background: color, height: `${[58, 90, 43, 72, 100][index()]}%` }} />
          )}</For>
        </span>
      </span>
    </span>
  );
}

/** Controlled appearance fields. The host owns persistence and request admission. */
export function ThemePicker(props: ThemePickerProps) {
  const id = createUniqueId();
  const [indicator, setIndicator] = createSignal('');
  const [attempt, setAttempt] = createSignal('');
  createEffect(() => {
    const target = props.pending;
    setIndicator('');
    if (!target) return;
    const timer = setTimeout(() => setIndicator(target), 150);
    onCleanup(() => clearTimeout(timer));
  });
  const fieldError = (key: string) => props.error && attempt() === key;
  let presetGroup: HTMLDivElement | undefined;
  let focusedPreset: string | undefined;
  let disposed = false;
  onCleanup(() => { disposed = true; });
  createEffect(() => {
    const names = props.presets.map(preset => preset.name);
    if (!focusedPreset || names.includes(focusedPreset)) return;
    // Keep keyboard focus in the group when system mode replaces its choices.
    queueMicrotask(() => {
      if (disposed) return;
      const selected = presetGroup?.querySelector<HTMLButtonElement>('[aria-checked="true"]');
      selected?.focus({ preventScroll: true });
    });
  });
  const rove: JSX.EventHandler<HTMLDivElement, KeyboardEvent> = event => {
    const controls = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]')];
    const index = controls.indexOf(event.target as HTMLButtonElement);
    if (index < 0) return;
    const vertical = event.key === 'ArrowDown' || event.key === 'ArrowUp';
    const step = vertical && event.currentTarget === presetGroup
      ? Math.max(1, controls.findIndex(control => control.offsetTop !== controls[0].offsetTop)) : 1;
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? controls.length - 1
      : ['ArrowRight', 'ArrowDown'].includes(event.key) ? (index + step) % controls.length
      : ['ArrowLeft', 'ArrowUp'].includes(event.key) ? (index - step + controls.length) % controls.length : null;
    if (next === null) return;
    event.preventDefault();
    if (props.pending) return;
    controls[next]?.focus();
    controls[next]?.click();
  };
  return <div class="floe-theme-picker">
    <Show when={props.modes.length || props.studio}>
    <div class="floe-theme-picker__toolbar">
      <Show when={props.modes.length}><div role="radiogroup" aria-label={props.modeLabel} class="floe-theme-picker__modes" onKeyDown={rove}>
        <For each={props.modes}>{mode => <button type="button" role="radio" aria-checked={props.mode === mode.value}
          tabindex={props.mode === mode.value ? 0 : -1} aria-disabled={!!props.pending} aria-busy={props.pending === `mode-${mode.value}`}
          data-progress={indicator() === `mode-${mode.value}` || undefined} aria-describedby={fieldError(`mode-${mode.value}`) ? `${id}-error` : undefined}
          onClick={() => { if (!props.pending) { setAttempt(`mode-${mode.value}`); props.onModeChange(mode.value); } }}>{mode.label}</button>}</For>
      </div></Show>
      <Show when={props.studio}>{studio => <ThemeStudio {...studio()} />}</Show>
    </div>
    </Show>
    <span role="status" aria-live="polite" class="floe-theme-picker__status">{indicator() ? props.pendingLabel : ''}</span>
    <Show when={props.error && !props.presets.some(preset => preset.name === attempt())}><p role="alert" id={`${id}-error`} class="floe-theme-picker__error">{props.error}</p></Show>
    <div ref={presetGroup} onFocusIn={event => { focusedPreset = (event.target as HTMLElement).closest<HTMLElement>('[data-theme-preset]')?.dataset.themePreset; }}
      onFocusOut={event => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget as Node)) focusedPreset = undefined; }}
      role="radiogroup" aria-label={props.presetsLabel} class="floe-theme-picker__presets" onKeyDown={rove}>
      <For each={props.presets}>{preset => <button type="button" role="radio" data-theme-preset={preset.name}
        aria-label={props.presetLabel(preset)} aria-checked={props.selectedPreset === preset.name} tabindex={props.selectedPreset === preset.name || (!props.selectedPreset && preset === props.presets[0]) ? 0 : -1}
        aria-disabled={!!props.pending} aria-busy={props.pending === preset.name}
        data-progress={indicator() === preset.name || undefined} aria-describedby={fieldError(preset.name) ? `${id}-error` : undefined}
        onClick={() => { if (!props.pending) { setAttempt(preset.name); props.onPresetChange(preset); } }}>
        <ThemePreview preset={preset} mode={props.mode} />
        <span class="floe-theme-picker__caption"><span>{props.presetLabel(preset)}</span><span class="floe-theme-picker__check" aria-hidden="true"><Check /></span></span>
        <Show when={fieldError(preset.name)}><span role="alert" id={`${id}-error`} class="floe-theme-picker__error">{props.error}</span></Show>
      </button>}</For>
    </div>
  </div>;
}
