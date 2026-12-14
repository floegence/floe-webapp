import { For, Show, createSignal } from 'solid-js';
import {
  ArrowRight,
  Grid3x3,
  LayoutDashboard,
  Layers,
  ShieldCheck,
  Terminal,
  Zap,
} from '@floegence/floe-webapp-core/icons';
import { Button } from '@floegence/floe-webapp-core/ui';
import { WorkspaceIllustration, WorkflowPreview } from '../components/WorkspaceIllustration';
import { CodeSnippet, ShowcaseFrame } from '../components/docs';
import { SHOWCASE_COMPONENTS } from '../showcaseCatalog';
import './home.css';

export interface HomePageProps {
  onSelectSection: (id: string) => void;
  onOpenFile: (id: string) => void;
  onOpenScenario: (id: string) => void;
  onOpenMode: (mode: 'activity' | 'deck' | 'workbench') => void;
}

/* The demo's front door. It answers the three questions a first-time visitor
 * has — what this is, what it gives you, and how to start — and then hands
 * off to the component catalog and the scenario gallery. Everything on it is
 * built from the same primitives it advertises, so the page is also a demo. */

const QUICK_START = `import { FloeProvider, useTheme } from '@floegence/floe-webapp-core';
import { Shell } from '@floegence/floe-webapp-core/layout';

export function App() {
  return (
    <FloeProvider config={{ storage: { namespace: 'my-app' } }}>
      <Shell logo={<Logo />} activityItems={items}>
        <Workspace />
      </Shell>
    </FloeProvider>
  );
}`;

const MODES = [
  {
    id: 'activity',
    label: 'Activity',
    icon: Terminal,
    summary:
      'Navigate files and tools from a shared sidebar.',
  },
  {
    id: 'deck',
    label: 'Deck',
    icon: LayoutDashboard,
    summary:
      'Arrange tools side by side in a resizable grid.',
  },
  {
    id: 'workbench',
    label: 'Workbench',
    icon: Grid3x3,
    summary:
      'Move and stack widgets on a persistent canvas.',
  },
] as const;

const CAPABILITIES = [
  {
    title: 'Interaction contracts',
    body: 'Wheel, text selection, focus, input borders and async layout stability are specified once and enforced by browser gates — not re-decided per component.',
    section: 'ui-buttons',
    icon: Zap,
  },
  {
    title: 'Design language',
    body: 'One control scale, named radii, semantic state layers and light/dark shell themes, all exposed as tokens you can read and override.',
    section: 'surface-system',
    icon: Layers,
  },
  {
    title: 'Typed protocol wiring',
    body: 'A typed RPC contract and protocol provider connect the shell to your backend without leaking transport details into components.',
    section: 'ui-forms',
    icon: ShieldCheck,
  },
  {
    title: 'Extension points',
    body: 'Register components, sidebar views, commands and launchpad entries; the shell composes them without knowing your business.',
    section: 'overview',
    icon: Grid3x3,
  },
] as const;

const SHIPPED = [
  { label: 'Shell & navigation', detail: 'Activity bar, sidebar, top bar, commands' },
  { label: 'Workbench canvas', detail: 'Widgets, stacking, projection, embedded input' },
  { label: 'Deck grid', detail: 'Drag, resize, presets, persistence' },
  { label: 'Chat & markdown', detail: 'Streaming blocks, media, workers, code highlight' },
  { label: 'File tooling', detail: 'Browser, pickers, Monaco integration, PDF' },
  { label: 'Data display', detail: 'Charts, tables, progress, status regions' },
  { label: 'Overlays', detail: 'Dialogs, drawers, floating windows, command palette' },
  { label: 'Terminal', detail: 'Session model, suggestions, mobile keyboard' },
] as const;

export function HomePage(props: HomePageProps) {
  const componentCount = () => SHOWCASE_COMPONENTS.length;
  const [showCode, setShowCode] = createSignal(false);

  return (
    <ShowcaseFrame class="home-page space-y-8">
      <section class="home-intro">
        <div>
          <div class="home-stack">Solid.js <span>·</span> TypeScript <span>·</span> Tailwind v4</div>
          <h1>Floe Webapp</h1>
          <p>
            A framework for desktop and mobile workspaces. Explore the controls, layouts and
            interactions behind a working app.
          </p>
          <div class="mt-5 flex flex-wrap items-center gap-2">
            <Button variant="primary" onClick={() => props.onOpenScenario('overview')}>
              Try a workflow <ArrowRight class="size-3.5" />
            </Button>
            <Button variant="outline" onClick={() => props.onSelectSection('overview')}>
              Browse {componentCount()} components
            </Button>
          </div>
        </div>
        <WorkspaceIllustration />
      </section>

      <section class="space-y-3" aria-labelledby="workflow-heading">
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="workflow-heading">Interactive workflows</h2>
          <button type="button" class="home-link" onClick={() => props.onOpenScenario('compositions')}>
            More examples <ArrowRight class="size-3.5" />
          </button>
        </div>
        <div class="home-grid">
          <For
            each={[
              {
                id: 'overview',
                title: 'Understand your workspace',
                body: 'Change the time range, filter deployments and inspect a result.',
                action: 'Explore overview',
              },
              {
                id: 'files',
                title: 'Keep your editing flow',
                body: 'Find a file, keep a draft and recover from a failed save.',
                action: 'Open file workspace',
              },
              {
                id: 'task',
                title: 'Follow work to completion',
                body: 'Run a check, cancel it or recover and inspect the report.',
                action: 'Run a task',
              },
            ]}
          >
            {(item) => (
              <a
                href={`?view=showcase&section=scenarios&scenario=${item.id}`}
                onClick={(event) => {
                  if (
                    event.button === 0 &&
                    !event.metaKey &&
                    !event.ctrlKey &&
                    !event.shiftKey &&
                    !event.altKey
                  ) {
                    event.preventDefault();
                    props.onOpenScenario(item.id);
                  }
                }}
                data-floe-interactive="lift"
                class="workflow-link"
              >
                <WorkflowPreview id={item.id} />
                <div class="workflow-copy">
                  <h3>{item.title}</h3>
                  <p>{item.body}</p>
                  <span class="home-link">{item.action} <ArrowRight class="size-3.5" /></span>
                </div>
              </a>
            )}
          </For>
        </div>
      </section>

      {/* Three ways to work */}
      <section class="space-y-3">
        <h2>Workspace layouts</h2>

        <div class="home-grid home-modes">
          <For each={MODES}>
            {(mode) => (
              <a
                href={mode.id === 'activity' ? '?view=showcase&section=home' : '?view=' + mode.id}
                onClick={(event) => {
                  if (
                    event.button === 0 &&
                    !event.metaKey &&
                    !event.ctrlKey &&
                    !event.shiftKey &&
                    !event.altKey
                  ) {
                    event.preventDefault();
                    props.onOpenMode(mode.id);
                  }
                }}
                class="home-mode"
              >
                <mode.icon class="mt-0.5 size-4 shrink-0 text-[var(--floe-selected-ink)]" />
                <div>
                  <h3>{mode.label}</h3>
                  <p>{mode.summary}</p>
                </div>
                <ArrowRight class="mt-0.5 size-3.5 shrink-0 text-[var(--floe-ink-quiet)]" />
              </a>
            )}
          </For>
        </div>
      </section>

      {/* Capabilities */}
      <section class="space-y-3">
        <h2>Framework essentials</h2>

        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <For each={CAPABILITIES}>
            {(item) => (
              <button
                type="button"
                data-floe-interactive="lift"
                class="flex flex-col items-start gap-1.5 rounded-group border border-[var(--floe-line)] bg-card p-4 text-left cursor-pointer hover:border-[var(--floe-accent-line)]"
                // This card is a layout container, not an action label: its
                // body copy wraps. `:where(button)` sets nowrap from an
                // unlayered sheet, which outranks every utility layer, so the
                // override has to be inline.
                style={{ 'white-space': 'normal' }}
                onClick={() => props.onSelectSection(item.section)}
              >
                <span class="flex items-center gap-2 text-[length:var(--floe-type-control)] font-medium">
                  <item.icon class="h-4 w-4 text-[var(--floe-ink-soft)]" />
                  {item.title}
                </span>
                <span class="text-xs leading-relaxed text-[var(--floe-ink-soft)]">
                  {item.body}
                </span>
              </button>
            )}
          </For>
        </div>
      </section>

      {/* Quick start */}
      <section class="space-y-3">
        <div class="space-y-1">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h2>Quick start</h2>
            <button type="button" class="home-link" onClick={() => props.onOpenFile('docs.getting-started')}>
              Getting started <ArrowRight class="size-3.5" />
            </button>
          </div>
          <p class="text-caption text-[var(--floe-ink-soft)]">
            Install the core package, wrap your tree in a provider, and the shell takes over the
            chrome.
          </p>
        </div>
        <details onToggle={(event) => setShowCode(event.currentTarget.open)}>
          <summary class="cursor-pointer rounded-control py-2 text-sm font-medium">
            View the starter code
          </summary>
          <Show when={showCode()}>
            <CodeSnippet title="App.tsx" language="tsx" code={QUICK_START} maxHeight="360px" />
          </Show>
        </details>
      </section>

      {/* What ships */}
      <section class="space-y-3">
        <div class="space-y-1">
          <h2>What ships in the box</h2>
          <p class="text-caption text-[var(--floe-ink-soft)]">
            Each area has its own page in the catalog with live demos, guidance, source and props.
          </p>
        </div>
        <div class="grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-2">
          <For each={SHIPPED}>
            {(item) => (
              <div class="flex items-baseline justify-between gap-3 border-b border-[var(--floe-line-quiet)] py-1.5">
                <span class="text-[length:var(--floe-type-control)]">{item.label}</span>
                <span class="text-right text-caption text-[var(--floe-ink-quiet)]">
                  {item.detail}
                </span>
              </div>
            )}
          </For>
        </div>
      </section>
    </ShowcaseFrame>
  );
}
