// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSignal, untrack } from 'solid-js';
import { render } from 'solid-js/web';

import { ActivityBar } from '../src/components/layout/ActivityBar';
import { MobileTabBar } from '../src/components/layout/MobileTabBar';

const disposers: Array<() => void> = [];

afterEach(() => {
  while (disposers.length > 0) disposers.pop()?.();
  document.body.innerHTML = '';
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('ActivityBar disclosure trigger context', () => {
  it('preserves focus when toggling one tooltip and leaves other labels intact', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    const host = document.createElement('div');
    document.body.append(host);
    const Icon = () => <svg />;
    const [tooltip, setTooltip] = createSignal(false);
    disposers.push(
      render(
        () => (
          <ActivityBar
            activeId="files"
            onActiveChange={() => undefined}
            items={[
              { id: 'apps', icon: Icon, label: 'Apps', tooltip: tooltip(), ariaHasPopup: 'dialog' },
              { id: 'files', icon: Icon, label: 'Files' },
            ]}
          />
        ),
        host
      )
    );

    const apps = host.querySelector<HTMLButtonElement>('[aria-label="Apps"]')!;
    const hint = () => document.querySelector('[role="tooltip"]:not([aria-hidden="true"])');
    apps.focus();
    expect(hint()).toBeNull();
    setTooltip(true);
    await vi.waitFor(() => expect(hint()?.textContent).toBe('Apps'));
    setTooltip(false);
    expect(hint()).toBeNull();
    expect(document.activeElement).toBe(apps);
    host.querySelector<HTMLButtonElement>('[aria-label="Files"]')!.focus();
    await vi.waitFor(() => expect(hint()?.textContent).toBe('Files'));
  });

  it.each([true, false])('clears feedback on interruption and disposal (sortable %s)', sortable => {
    const host = document.createElement('div');
    document.body.append(host);
    const change = vi.fn();
    const items = [{ id: 'terminal', label: 'Terminal', icon: () => <svg /> }];
    const [shown, setShown] = createSignal(true);
    const reorder = vi.fn();
    disposers.push(render(() => <ActivityBar activeId="files" onActiveChange={change}
      onReorder={sortable ? reorder : undefined} items={sortable && shown() ? items : []}
      bottomItems={!sortable && shown() ? items : []} />, host));
    const button = () => host.querySelector('button')!;
    const pressed = () => button().querySelector('span')!.className.includes('--floe-state-press');
    const down = () => button().dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, buttons: 1 }));
    button().dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, buttons: 2, button: 2 }));
    expect(pressed()).toBe(false);
    down();
    expect(pressed()).toBe(true);
    window.dispatchEvent(new Event('blur'));
    expect(pressed()).toBe(false);
    down();
    document.dispatchEvent(new MouseEvent('pointercancel', { bubbles: true }));
    expect(pressed()).toBe(false);
    down();
    setShown(false);
    setShown(true);
    expect(pressed()).toBe(false);
    expect(change).not.toHaveBeenCalled();
    expect(reorder).not.toHaveBeenCalled();
  });

  it.each([true, false])('accepts a WebKit click that unfocuses its own button (sortable %s)', sortable => {
    const host = document.createElement('div');
    document.body.append(host);
    const change = vi.fn();
    const items = [{ id: 'terminal', label: 'Terminal', icon: () => <svg /> }];
    disposers.push(render(() => <ActivityBar activeId="files" onActiveChange={change}
      onReorder={sortable ? vi.fn() : undefined} items={items} />, host));
    const button = host.querySelector('button')!;
    button.getBoundingClientRect = () => new DOMRect(0, 0, 48, 48);
    const point = { bubbles: true, clientX: 24, clientY: 24 };
    button.dispatchEvent(new MouseEvent('pointerdown', { ...point, buttons: 1 }));
    button.dispatchEvent(new FocusEvent('blur', { relatedTarget: null }));
    button.dispatchEvent(new MouseEvent('pointerup', point));
    button.dispatchEvent(new MouseEvent('click', { ...point, detail: 1 }));
    expect(change).toHaveBeenCalledTimes(1);
  });

  it.each([true, false])('clears feedback but keeps a click across a page focus transfer (sortable %s)', sortable => {
    const host = document.createElement('div');
    document.body.append(host);
    const change = vi.fn();
    const items = [{ id: 'terminal', label: 'Terminal', icon: () => <svg /> }];
    disposers.push(render(() => <ActivityBar activeId="files" onActiveChange={change}
      onReorder={sortable ? vi.fn() : undefined} items={items} />, host));
    const button = host.querySelector('button')!;
    button.getBoundingClientRect = () => new DOMRect(0, 0, 48, 48);
    const point = { bubbles: true, clientX: 24, clientY: 24 };
    button.dispatchEvent(new MouseEvent('pointerdown', { ...point, buttons: 1 }));
    button.dispatchEvent(new FocusEvent('blur', { relatedTarget: document.createElement('input') }));
    expect(button.querySelector('span')!.className).not.toContain('--floe-state-press');
    expect(change).not.toHaveBeenCalled();
    button.dispatchEvent(new MouseEvent('pointerup', point));
    button.dispatchEvent(new MouseEvent('click', { ...point, detail: 1 }));
    expect(change).toHaveBeenCalledTimes(1);
  });

  it.each([true, false])('keeps a fixed button press when other keys change (bottom %s)', bottom => {
    const host = document.createElement('div');
    document.body.append(host);
    const [more, setMore] = createSignal(false);
    const item = (id: string) => ({ id, label: id, icon: () => <svg /> });
    const fixed = item('terminal');
    const extras = [item('files'), item('plugins')];
    const change = vi.fn();
    disposers.push(render(() => <ActivityBar activeId="files" onActiveChange={change}
      items={[...(bottom ? [] : [fixed]), ...extras.slice(0, more() ? 2 : 1)]}
      onReorder={bottom ? vi.fn() : undefined} bottomItems={bottom ? [fixed] : []} />, host));
    const button = host.querySelector<HTMLButtonElement>('[aria-label="terminal"]')!;
    button.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, buttons: 1 }));
    setMore(true);
    expect(host.querySelector('[aria-label="terminal"]')).toBe(button);
    button.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }));
    button.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    expect(change).toHaveBeenCalledTimes(1);
  });

  it('keeps a press across label updates but cancels it when the order changes', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const [label, setLabel] = createSignal('Terminal');
    const [ids, setIDs] = createSignal(['files', 'terminal']);
    const activate = vi.fn(), reorder = vi.fn();
    const Icon = () => <svg />;
    disposers.push(render(() => <ActivityBar activeId="files" onActiveChange={activate} onReorder={reorder}
      items={ids().map(id => ({ id, label: id === 'terminal' ? label() : id, icon: Icon }))} />, host));
    const button = host.querySelector<HTMLButtonElement>('[data-floe-bar-key="terminal"]')!;
    button.getBoundingClientRect = () => new DOMRect(0, 48, 48, 48);
    const press = (change: () => void) => {
      const point = { bubbles: true, clientX: 24, clientY: 72 };
      button.dispatchEvent(new MouseEvent('pointerdown', { ...point, buttons: 1 }));
      change();
      button.dispatchEvent(new MouseEvent('pointerup', point));
      button.dispatchEvent(new MouseEvent('click', { ...point, detail: 1 }));
    };
    press(() => setLabel('Terminal (2)'));
    expect(activate).toHaveBeenCalledTimes(1);
    press(() => setIDs(['terminal', 'files']));
    expect(activate).toHaveBeenCalledTimes(1);
    expect(reorder).not.toHaveBeenCalled();
  });

  it('keeps quick clicks on the pressed slot across small overshoots without starting a drag', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const activate = vi.fn(), reorder = vi.fn();
    const Icon = () => <svg />;
    disposers.push(render(() => <ActivityBar activeId="files" onActiveChange={activate} onReorder={reorder}
      items={['files', 'terminal'].map(id => ({ id, label: id, icon: Icon }))} />, host));
    const button = host.querySelector<HTMLButtonElement>('[data-floe-bar-key="terminal"]')!;
    button.getBoundingClientRect = () => new DOMRect(0, 40, 40, 40);
    const press = (start: number, end: number, ...moves: number[]) => {
      const point = { bubbles: true, clientX: 20 };
      button.dispatchEvent(new MouseEvent('pointerdown', { ...point, clientY: start, buttons: 1 }));
      for (const clientY of moves) button.dispatchEvent(new MouseEvent('pointermove', { ...point, clientY, buttons: 1 }));
      button.dispatchEvent(new MouseEvent('pointerup', { ...point, clientY: end }));
      button.dispatchEvent(new MouseEvent('click', { ...point, clientY: end, detail: 1 }));
    };
    press(44, 76, 57, 72);
    press(76, 40); // Fast release without an intervening move.
    press(60, 59, 71, 48);
    expect(activate).toHaveBeenCalledTimes(3);
    press(60, 60, 80);
    press(60, 60, 39);
    press(78, 81);
    press(52, 28);
    press(60, 92, 92);
    expect(activate).toHaveBeenCalledTimes(8);
    press(60, 93);
    press(60, 18, 18);
    expect(activate).toHaveBeenCalledTimes(8);
    expect(reorder).not.toHaveBeenCalled();
  });

  it('requires a held move to start sorting and never starts it at release', () => {
    vi.useFakeTimers();
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    const host = document.createElement('div'); document.body.append(host);
    const activate = vi.fn(), reorder = vi.fn();
    disposers.push(render(() => <ActivityBar activeId="files" onActiveChange={activate} onReorder={reorder}
      items={['files', 'terminal'].map(id => ({ id, label: id, icon: () => <svg /> }))} />, host));
    const [files, terminal] = host.querySelectorAll('button');
    files.getBoundingClientRect = () => new DOMRect(0, 0, 40, 40);
    terminal.getBoundingClientRect = () => new DOMRect(0, 40, 40, 40);
    terminal.closest('nav > div')!.getBoundingClientRect = () => new DOMRect(0, 0, 40, 80);
    const send = (type: string, clientY = 60) => terminal.dispatchEvent(new MouseEvent(type, {
      bubbles: true, detail: 1, clientX: 20, clientY, buttons: type === 'pointerdown' || type === 'pointermove' ? 1 : 0,
    }));
    const release = (y: number) => { send('pointerup', y); send('click', y); };
    send('pointerdown'); vi.advanceTimersByTime(199); send('pointermove', 10);
    expect(terminal.style.cursor).not.toBe('grabbing');
    vi.advanceTimersByTime(100); send('pointermove', 9); release(9);
    send('pointerdown'); vi.advanceTimersByTime(200); release(10);
    expect(reorder).not.toHaveBeenCalled();
    expect(activate).not.toHaveBeenCalled();
    send('pointerdown'); vi.advanceTimersByTime(200); release(60);
    expect(activate).toHaveBeenCalledTimes(1);
    send('pointerdown'); vi.advanceTimersByTime(200); send('pointermove', 51);
    expect(terminal.style.cursor).not.toBe('grabbing');
    send('pointermove', 50);
    expect(terminal.style.cursor).toBe('grabbing');
    send('pointermove', 10); release(10);
    expect(reorder).toHaveBeenCalledExactlyOnceWith(['terminal', 'files']);
    expect(activate).toHaveBeenCalledTimes(1);
  });

  it('reorders by keyboard without navigating, replacing buttons or touching fixed entries', () => {
    const host = document.createElement('div'); document.body.append(host);
    const [ids, setIDs] = createSignal(['files', 'terminal', 'plugins']);
    const activate = vi.fn(); const ref = vi.fn();
    const Icon = () => <svg />;
    disposers.push(render(() => <ActivityBar activeId="files" onActiveChange={activate} onReorder={setIDs}
      items={[...ids().map(id => ({ id, label: id, icon: Icon, buttonRef: ref })), { id: 'more', label: 'More', icon: Icon, reorderable: false }]} />, host));
    const terminal = host.querySelector<HTMLButtonElement>('[aria-label="terminal"]')!;
    terminal.focus();
    terminal.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', altKey: true, shiftKey: true, bubbles: true, cancelable: true }));
    expect(untrack(ids)).toEqual(['terminal', 'files', 'plugins']);
    expect(host.querySelector('button')).toBe(terminal);
    expect(document.activeElement).toBe(terminal);
    expect(activate).not.toHaveBeenCalled();
    expect(ref.mock.calls.filter(([node]) => node === null)).toEqual([]);
    expect(host.querySelector('[aria-label="More"]')?.hasAttribute('aria-keyshortcuts')).toBe(false);
    setIDs(['files', 'plugins']);
    expect(ref).toHaveBeenLastCalledWith(null);
  });

  it.each([false, true])(
    'passes navigation and disclosure state into the glyph (mobile=%s)',
    (mobile) => {
      const host = document.createElement('div');
      document.body.append(host);
      const [active, setActive] = createSignal('files');
      const [expanded, setExpanded] = createSignal(false);
      const Icon = (props: { class?: string; active?: boolean }) => (
        <svg class={props.class} data-icon-active={String(!!props.active)} />
      );
      const items = [
        { id: 'files', icon: Icon, label: 'Files' },
        {
          id: 'plugins',
          icon: Icon,
          label: 'Plugins',
          ariaExpanded: expanded,
          ariaHasPopup: 'dialog' as const,
        },
      ];
      disposers.push(
        render(
          () =>
            mobile ? (
              <MobileTabBar items={items} activeId={active()} onSelect={setActive} />
            ) : (
              <ActivityBar items={items} activeId={active()} onActiveChange={setActive} />
            ),
          host
        )
      );
      const glyph = (label: string) => host.querySelector('[aria-label="' + label + '"] svg');
      expect(glyph('Files')?.getAttribute('data-icon-active')).toBe('true');
      expect(glyph('Plugins')?.getAttribute('data-icon-active')).toBe('false');
      setExpanded(true);
      expect(glyph('Plugins')?.getAttribute('data-icon-active')).toBe('true');
      setExpanded(false);
      expect(glyph('Plugins')?.getAttribute('data-icon-active')).toBe('false');
      setActive('plugins');
      expect(glyph('Files')?.getAttribute('data-icon-active')).toBe('false');
      expect(glyph('Plugins')?.getAttribute('data-icon-active')).toBe('true');
    }
  );

  it.each([false, true])(
    'publishes the trigger element and reactive disclosure semantics (mobile=%s)',
    (mobile) => {
      const host = document.createElement('div');
      document.body.append(host);
      const [expanded, setExpanded] = createSignal(false);
      const triggerUpdates: Array<HTMLButtonElement | null> = [];
      const Icon = (props: { class?: string }) => <span class={props.class} />;

      const items = [
        {
          id: 'plugins',
          icon: Icon,
          label: 'Plugins',
          buttonRef: (button: HTMLButtonElement | null) => triggerUpdates.push(button),
          ariaExpanded: expanded,
          ariaControls: 'plugin-switcher',
          ariaHasPopup: 'dialog' as const,
        },
      ];
      disposers.push(
        render(
          () =>
            mobile ? (
              <MobileTabBar items={items} activeId="terminal" onSelect={() => undefined} />
            ) : (
              <ActivityBar items={items} activeId="terminal" onActiveChange={() => undefined} />
            ),
          host
        )
      );

      const trigger = host.querySelector('button[aria-label="Plugins"]') as HTMLButtonElement;
      expect(triggerUpdates).toEqual([trigger]);
      expect(trigger.getAttribute('aria-expanded')).toBe('false');
      expect(trigger.getAttribute('aria-controls')).toBe('plugin-switcher');
      expect(trigger.getAttribute('aria-haspopup')).toBe('dialog');

      setExpanded(true);
      expect(trigger.getAttribute('aria-expanded')).toBe('true');

      disposers.pop()?.();
      expect(triggerUpdates).toEqual([trigger, null]);
    }
  );

  it('reports pointer and keyboard context-menu anchors from the concrete trigger', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const onContextMenu = vi.fn();
    const Icon = (props: { class?: string }) => <span class={props.class} />;

    disposers.push(
      render(
        () => (
          <ActivityBar
            items={[
              {
                id: 'plugin',
                icon: Icon,
                label: 'Plugin',
                onContextMenu,
              },
            ]}
            activeId="files"
            onActiveChange={() => undefined}
          />
        ),
        host
      )
    );

    const trigger = host.querySelector('button[aria-label="Plugin"]') as HTMLButtonElement;
    Object.defineProperty(trigger, 'getBoundingClientRect', {
      configurable: true,
      value: () => ({ left: 10, top: 20, width: 40, height: 60 }),
    });
    expect(trigger.getAttribute('aria-haspopup')).toBe('menu');

    const pointerRequest = new MouseEvent('contextmenu', {
      bubbles: true,
      cancelable: true,
      clientX: 31,
      clientY: 47,
    });
    trigger.dispatchEvent(pointerRequest);
    expect(pointerRequest.defaultPrevented).toBe(true);
    expect(onContextMenu).toHaveBeenNthCalledWith(1, {
      trigger,
      clientX: 31,
      clientY: 47,
      source: 'pointer',
    });

    const keyboardRequest = new KeyboardEvent('keydown', {
      bubbles: true,
      cancelable: true,
      key: 'ContextMenu',
    });
    trigger.dispatchEvent(keyboardRequest);
    expect(keyboardRequest.defaultPrevented).toBe(true);
    expect(onContextMenu).toHaveBeenNthCalledWith(2, {
      trigger,
      clientX: 30,
      clientY: 50,
      source: 'keyboard',
    });
  });
});
