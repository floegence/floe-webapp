import { For, Show, createSignal } from 'solid-js';
import { useTheme } from '@floegence/floe-webapp-core';
import { ArrowRight } from '@floegence/floe-webapp-core/icons';
import { AreaChart, Button, SegmentedControl, StableText } from '@floegence/floe-webapp-core/ui';
import { PresetChoices } from './ShellThemePicker';

const roles = [
  ['Action', '--primary'],
  ['Navigation', '--activity-bar-foreground-active'],
  ['Focus', '--ring'],
  ['Code', '--inline-code-foreground'],
] as const;

const activity = [
  { name: 'Web', data: [32, 38, 34, 48, 51, 45, 64, 58, 62, 81, 72, 87], color: 'var(--chart-1)' },
  { name: 'API', data: [14, 21, 18, 29, 25, 38, 35, 47, 40, 49, 54, 49], color: 'var(--chart-2)' },
  { name: 'Jobs', data: [6, 9, 5, 11, 15, 12, 19, 21, 14, 23, 19, 28], color: 'var(--chart-3)' },
];

function EditorSample() {
  const theme = useTheme();
  const editor = () => theme.shellPreset()?.monaco?.[theme.resolvedTheme()];
  const color = (token: string) => editor()?.rules.find(rule => rule.token === token)?.foreground;
  return (
    <div class="overflow-hidden rounded-md border border-[var(--floe-line)] font-mono text-xs leading-5">
      <pre class="overflow-x-auto p-3" style={{ background: editor()?.colors['editor.background'], color: editor()?.colors['editor.foreground'] }}>
        <span style={{ color: color('comment') }}>// workspace.ts</span>{'\n'}
        <span style={{ color: color('keyword') }}>const</span> app = <span style={{ color: color('function') }}>createApp</span>({'{\n'}
        {'  '}name: <span style={{ color: color('string') }}>'floe'</span>,{'\n'}
        {'  '}port: <span style={{ color: color('number') }}>3000</span>,{'\n'}
        {'});'}
      </pre>
      <div class="border-t border-[var(--floe-line)] bg-[var(--terminal-background)] px-3 py-2 text-[var(--terminal-foreground)]">$ pnpm dev</div>
    </div>
  );
}

export function ThemeGallery(props: { onTry: () => void }) {
  const theme = useTheme();
  const preset = theme.shellPreset;
  const [sample, setSample] = createSignal('chart');
  const descriptions = () => theme.shellPresets().map(item => item.description ?? '');
  return (
    <section id="themes" class="space-y-5">
      <header class="flex flex-wrap items-center justify-between gap-3">
        <h1 class="text-lg font-semibold tracking-tight">Themes</h1>
        <Button onClick={props.onTry}>Try in workspace <ArrowRight class="size-3.5" /></Button>
      </header>
      <div class="grid gap-5 rounded-card border border-[var(--floe-line)] bg-card p-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] sm:gap-8 sm:p-6">
        <div class="flex min-w-0 flex-col justify-center gap-4">
          <div class="space-y-1" aria-live="polite">
            <h2 class="text-base font-semibold tracking-tight">{preset()?.displayName}</h2>
            <p class="text-sm leading-5 text-[var(--floe-ink-soft)]">
              <StableText reserve={descriptions()}>{preset()?.description ?? ''}</StableText>
            </p>
          </div>
          <dl class="grid grid-cols-2 gap-x-3 gap-y-4">
            <For each={roles}>
              {([label, token]) => (
                <div class="grid grid-cols-[auto_1fr] items-center gap-x-2.5">
                  <span aria-hidden="true" class="row-span-2 size-8 rounded-md border border-[var(--floe-line)]" style={{ background: `var(${token})` }} />
                  <dt class="text-xs font-medium">{label}</dt>
                  <dd class="font-mono text-caption uppercase text-[var(--floe-ink-soft)]">{preset()?.semanticTokens?.[token]}</dd>
                </div>
              )}
            </For>
          </dl>
        </div>
        <figure class="min-w-0 space-y-3">
          <figcaption class="flex flex-wrap items-center justify-between gap-2 text-xs font-medium">
            <SegmentedControl size="sm" aria-label="Theme sample" value={sample()} onChange={setSample}
              options={[{ value: 'chart', label: 'Chart' }, { value: 'editor', label: 'Editor' }]} />
            <Show when={sample() === 'chart' && theme.themePreset()?.name !== 'default'}>
              <Button size="sm" variant="ghost" onClick={() => theme.setThemePreset('default')}>Use theme colors</Button>
            </Show>
          </figcaption>
          <div class="grid min-h-44 items-center">
            <Show when={sample() === 'chart'} fallback={<EditorSample />}>
              <AreaChart series={activity} labels={['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']} height={132} animate={false} showPoints={false} />
            </Show>
          </div>
        </figure>
      </div>
      <PresetChoices label="Themes" />
    </section>
  );
}
