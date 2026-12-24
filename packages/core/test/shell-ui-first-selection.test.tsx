// @vitest-environment jsdom

import { Show, createSignal } from 'solid-js';
import { ActivityAppsMain } from '../src/app/ActivityAppsMain';
import { render } from 'solid-js/web';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Shell, type ActivitySelectionMetadata } from '../src/components/layout/Shell';
import { CommandProvider } from '../src/context/CommandContext';
import { LayoutProvider, useLayout } from '../src/context/LayoutContext';
import type { UIFirstSelectionEvent } from '../src/utils/uiFirstSelection';

vi.mock('../src/hooks/useMediaQuery', () => ({ useMediaQuery: () => () => false }));

describe('Shell UI-first activity selection', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  it('forgets removed stacks and yields to an external selection before the frame', async () => {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => frames.push(fn));
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
    const flush = () => frames.splice(0).forEach(fn => fn(16));
    const [shown, show] = createSignal(true);
    const host = document.createElement('div');
    document.body.append(host);
    const ids = ['files', 'terminal', 'third'];
    let select!: (id: string) => void;
    const Content = () => {
      const layout = useLayout();
      select = id => layout.setSidebarActiveTab(id);
      select('files');
      return <Shell sidebarMode="hidden" activitySelectionMode="retained-first"
        activityItems={ids.map(id => ({ id, label: id, icon: () => null }))}>
        <Show when={shown()}>
          <ActivityAppsMain views={ids.map(id => ({ id, render: () => <div>{id}</div> }))} />
        </Show>
      </Shell>;
    };
    const dispose = render(() => <LayoutProvider><CommandProvider><Content /></CommandProvider></LayoutProvider>, host);
    const click = (id: string) => host.querySelector<HTMLButtonElement>('[data-floe-bar-key="' + id + '"]')!.click();
    const visible = () => host.querySelector<HTMLElement>('[data-floe-keep-alive-view]:not([aria-hidden])')?.dataset.floeKeepAliveView;
    try {
      select('terminal');
      click('files');
      flush();
      expect(visible()).toBe('files');
      click('terminal');
      select('third');
      flush();
      expect(visible()).toBe('third');
      click('files');
      show(false);
      flush();
      show(true);
      expect(visible()).toBe('third');
      click('files');
      flush();
      expect(visible()).toBe('third');
      await new Promise(resolve => setTimeout(resolve, 0));
      expect(visible()).toBe('files');
      click('third');
      flush();
      expect(visible()).toBe('third');
    } finally { dispose(); }
  });

  it('reports desktop input source while visual selection leads canonical layout state', async () => {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      frames.push(callback);
      return frames.length;
    });
    vi.stubGlobal('matchMedia', vi.fn(() => ({
      matches: false,
      media: '',
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(() => true),
    })));
    const events: Array<UIFirstSelectionEvent<string, ActivitySelectionMetadata>> = [];
    const host = document.createElement('div');
    document.body.append(host);

    render(() => (
      <LayoutProvider>
        <CommandProvider>
          {(() => {
            const layout = useLayout();
            const Icon = () => null;
            return (
              <>
                <Shell
                  activitySelectionMode="ui-first"
                  activityItems={[
                    { id: 'files', icon: Icon, label: 'Files' },
                    { id: 'terminal', icon: Icon, label: 'Terminal' },
                  ]}
                  sidebarContent={() => <div>Sidebar</div>}
                  onActivitySelectionEvent={(event) => events.push(event)}
                >
                  <div>Main</div>
                </Shell>
                <output data-testid="canonical-activity">{layout.sidebarActiveTab()}</output>
              </>
            );
          })()}
        </CommandProvider>
      </LayoutProvider>
    ), host);

    await Promise.resolve();
    const files = host.querySelector('button[aria-label="Files"]') as HTMLButtonElement;
    const terminal = host.querySelector('button[aria-label="Terminal"]') as HTMLButtonElement;
    expect(files.getAttribute('aria-pressed')).toBe('true');

    terminal.click();
    await Promise.resolve();
    expect(terminal.getAttribute('aria-pressed')).toBe('true');
    expect(host.querySelector('[data-testid="canonical-activity"]')?.textContent).toBe('files');
    expect(events.map((event) => event.phase)).toEqual(['requested']);
    expect(events[0]?.metadata?.source).toBe('activity-bar');

    frames.shift()?.(16);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(host.querySelector('[data-testid="canonical-activity"]')?.textContent).toBe('terminal');
  });
});
