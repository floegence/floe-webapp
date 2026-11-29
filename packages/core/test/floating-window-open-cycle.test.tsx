// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Show, createSignal } from 'solid-js';
import { Portal, render as renderSolid } from 'solid-js/web';

import { Dropdown } from '../src/components/ui/Dropdown';
import { WindowTabs } from '../src/components/ui/WindowTabs';
import { FloatingWindow } from '../src/components/ui/FloatingWindow';

vi.mock('../src/context/LayoutContext', () => ({
  useOptionalLayout: () => ({
    isMobile: () => false,
  }),
  useLayout: () => ({
    isMobile: () => false,
  }),
}));

const disposers: Array<() => void> = [];

let originalRequestAnimationFrame: typeof window.requestAnimationFrame | undefined;
let originalCancelAnimationFrame: typeof window.cancelAnimationFrame | undefined;

function mount(view: () => unknown, host: HTMLElement): void {
  disposers.push(renderSolid(view, host));
}

function flushAnimationFrame(): Promise<void> {
  return new Promise((resolve) => {
    window.requestAnimationFrame(() => {
      resolve();
    });
  });
}

describe('FloatingWindow open cycle', () => {
  it('hosts document tabs without dragging, maximizing or replacing content', async () => {
    const host = document.createElement('div'); document.body.append(host);
    const [active, setActive] = createSignal('one');
    const close = vi.fn();
    vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} });
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() });
    mount(() => <FloatingWindow open title={active()} onOpenChange={() => undefined}
      titleContent={<WindowTabs items={[{ id: 'one', label: 'One', closeLabel: 'Close document One' }, { id: 'two', label: 'Two' }]}
        activeId={active()} onChange={setActive} closable onClose={close} ariaLabel="Documents" />}
      defaultPosition={{ x: 80, y: 60 }} defaultSize={{ width: 420, height: 300 }}>
      <textarea />
    </FloatingWindow>, host);
    await flushAnimationFrame();
    const root = document.querySelector<HTMLElement>('[data-floe-geometry-surface="floating-window"]')!;
    const editor = root.querySelector('textarea')!; editor.value = 'Retained draft';
    const tabs = root.querySelectorAll<HTMLElement>('[role="tab"]');
    tabs[0].focus();
    tabs[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    await flushAnimationFrame();
    await vi.waitFor(() => expect(active()).toBe('two'));
    expect(document.activeElement).toBe(tabs[1]);
    const rect = root.style.cssText;
    tabs[1].dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    const pointer = new MouseEvent('pointerdown', { bubbles: true, button: 0, clientX: 150, clientY: 70 });
    Object.defineProperties(pointer, { pointerId: { value: 23 }, pointerType: { value: 'mouse' } });
    tabs[1].dispatchEvent(pointer);
    expect(root.style.cssText).toBe(rect);
    expect(root.querySelector('textarea')).toBe(editor);
    expect(editor.value).toBe('Retained draft');
    tabs[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }));
    expect(close).toHaveBeenCalledWith('two');
    expect(root.querySelector('[aria-label="Close document One"]')).toBeTruthy();
    expect(root.getAttribute('aria-labelledby')).toBe(root.querySelector('h2')?.id);
  });

  it('drags from unused title content without selecting text', async () => {
    const host = document.createElement('div'); document.body.append(host);
    mount(() => <FloatingWindow open title="Documents" onOpenChange={() => undefined}
      titleContent={<WindowTabs items={[{ id: 'a', label: 'Alpha' }, { id: 'b', label: 'Beta' }]} />}
      defaultPosition={{ x: 80, y: 60 }} defaultSize={{ width: 420, height: 300 }}><textarea /></FloatingWindow>, host);
    await flushAnimationFrame();
    const root = document.querySelector<HTMLElement>('[data-floe-geometry-surface="floating-window"]')!;
    const blank = root.querySelector<HTMLElement>('[data-floe-floating-window-title-content]')!;
    const pointer = (type: string, x: number, y: number, buttons = 1) => {
      const event = new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, buttons, clientX: x, clientY: y });
      Object.defineProperties(event, { pointerId: { value: 31 }, pointerType: { value: 'mouse' } });
      return event;
    };
    const down = pointer('pointerdown', 300, 75);
    blank.dispatchEvent(down);
    expect(down.defaultPrevented).toBe(true);
    expect(document.documentElement.getAttribute('data-floe-hot-interaction')).toBe('drag');
    const initialTransform = root.style.transform;
    document.dispatchEvent(pointer('pointermove', 322, 96));
    const firstTransform = root.style.transform;
    expect(firstTransform).not.toBe(initialTransform);
    document.dispatchEvent(pointer('pointermove', 340, 115));
    expect(root.style.transform).not.toBe(firstTransform);
    await flushAnimationFrame();
    document.dispatchEvent(pointer('pointerup', 340, 115, 0));
    expect(document.documentElement.hasAttribute('data-floe-hot-interaction')).toBe(false);
  });

  it('applies committed geometry when an initially closed window mounts', async () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const [open, setOpen] = createSignal(false);
    mount(() => <FloatingWindow open={open()} onOpenChange={setOpen}
      defaultPosition={{ x: 80, y: 60 }} defaultSize={{ width: 420, height: 300 }}>
      <textarea />
    </FloatingWindow>, host);
    await flushAnimationFrame();
    expect(document.querySelector('[data-floe-geometry-surface="floating-window"]')).toBeNull();
    setOpen(true);
    await flushAnimationFrame();
    const root = document.querySelector<HTMLElement>('[data-floe-geometry-surface="floating-window"]')!;
    expect(root.style.width).toBe('420px');
    expect(root.style.height).toBe('300px');
    expect(root.style.transform).toBe('translate3d(80px, 60px, 0)');
  });

  it('restores on a deliberate titlebar drag and retains the pointer anchor and content', async () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    mount(() => <FloatingWindow open onOpenChange={() => undefined}
      defaultPosition={{ x: 80, y: 60 }} defaultSize={{ width: 420, height: 300 }}>
      <textarea />
    </FloatingWindow>, host);
    await flushAnimationFrame();
    const root = document.querySelector<HTMLElement>('[data-floe-geometry-surface="floating-window"]')!;
    const titlebar = root.querySelector<HTMLElement>('[data-floe-floating-window-titlebar]')!;
    const draft = root.querySelector('textarea')!;
    draft.value = 'Keep this draft';
    const pointer = (type: string, x: number, y: number, buttons = 1) => {
      const event = new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, buttons, clientX: x, clientY: y });
      Object.defineProperties(event, { pointerId: { value: 19 }, pointerType: { value: 'mouse' } });
      return event;
    };
    root.querySelector<HTMLButtonElement>('[data-floe-floating-window-control="maximize"]')!.click();
    titlebar.dispatchEvent(pointer('pointerdown', 600, 16));
    document.dispatchEvent(pointer('pointerup', 600, 16, 0));
    expect(root.style.width).toBe('1200px');
    titlebar.dispatchEvent(pointer('pointerdown', 600, 16));
    document.dispatchEvent(pointer('pointermove', 601, 17));
    await flushAnimationFrame();
    expect(root.style.width).toBe('1200px');
    document.dispatchEvent(pointer('pointermove', 640, 96));
    await flushAnimationFrame();
    expect(root.style.width).toBe('420px');
    expect(root.style.height).toBe('300px');
    expect(root.style.transform).toBe('translate3d(430px, 80px, 0)');
    document.dispatchEvent(pointer('pointermove', 660, 116));
    await flushAnimationFrame();
    expect(root.style.transform).toBe('translate3d(450px, 100px, 0)');
    expect(root.querySelector('textarea')).toBe(draft);
    expect(draft.value).toBe('Keep this draft');
  });

  it('lets the actual Dropdown menu handle Escape before the floating window closes', async () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const onOpenChange = vi.fn();
    const [items, setItems] = createSignal([{ id: 'new', label: 'New conversation' }]);
    mount(() => <FloatingWindow open title="Reading window" onOpenChange={onOpenChange}
      headerActions={<Dropdown trigger={<span>Actions</span>} triggerAriaLabel="Reply actions"
        items={items} onSelect={() => undefined} />}>
      <p>Conversation</p>
    </FloatingWindow>, host);
    await flushAnimationFrame();

    const trigger = document.querySelector<HTMLElement>('[data-floe-dropdown-trigger]')!;
    trigger.click();
    await flushAnimationFrame();
    const menuItem = document.querySelector<HTMLElement>('[role="menuitem"]')!;
    expect(document.querySelector('[role="menu"]')?.getAttribute('data-floe-surface')).toBe('floating');
    setItems((current) => [...current, { id: 'open', label: 'Open conversation' }]);
    expect(document.querySelectorAll('[role="menuitem"]')).toHaveLength(2);
    menuItem.focus();
    menuItem.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await flushAnimationFrame();

    expect(document.querySelector('[role="menu"]')?.getAttribute('data-floating-presence')).toBe('exiting');
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(trigger);
    expect(document.querySelector('[data-floe-geometry-surface="floating-window"]')).not.toBeNull();
  });

  it.each(['menu', 'dialog'])('lets a nested %s own Escape before the window closes', async role => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const [nestedOpen, setNestedOpen] = createSignal(true);
    const onOpenChange = vi.fn();
    mount(() => <FloatingWindow open title="Reading window" onOpenChange={onOpenChange}>
      <Show when={nestedOpen()}>
        <div data-floe-surface-floating-layer="true">
        <div role={role} tabIndex={-1} data-testid="nested-overlay" onKeyDown={event => {
          if (event.key !== 'Escape') return;
          event.preventDefault();
          event.stopPropagation();
          setNestedOpen(false);
        }}>Nested surface</div>
        </div>
      </Show>
    </FloatingWindow>, host);
    await flushAnimationFrame();
    const nested = document.querySelector<HTMLElement>('[data-testid="nested-overlay"]')!;
    nested.focus();
    nested.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(document.querySelector('[data-testid="nested-overlay"]')).toBeNull();
    const root = document.querySelector<HTMLElement>('[data-floe-geometry-surface="floating-window"]')!;
    root.focus();
    root.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('renders a decorative title icon without changing window identity or drag ownership', async () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const [iconVisible, setIconVisible] = createSignal(true);
    mount(() => (
      <FloatingWindow open onOpenChange={() => undefined} title="Canvas replies"
        titleIcon={iconVisible() ? <svg data-testid="title-icon" /> : undefined}>
        <p>Preserved conversation</p>
      </FloatingWindow>
    ), host);
    await flushAnimationFrame();
    const root = document.querySelector<HTMLElement>('[data-floe-geometry-surface="floating-window"]')!;
    const title = root.querySelector('h2')!;
    const icon = title.querySelector('[data-floe-floating-window-title-icon]');
    expect(icon?.getAttribute('aria-hidden')).toBe('true');
    expect(icon?.querySelector('svg')).not.toBeNull();
    expect(title.textContent).toBe('Canvas replies');
    expect(root.getAttribute('aria-labelledby')).toBe(title.id);
    const down = new MouseEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 });
    Object.defineProperties(down, { pointerId: { value: 7 }, pointerType: { value: 'mouse' } });
    icon!.dispatchEvent(down);
    expect(document.documentElement.getAttribute('data-floe-hot-interaction')).toBe('drag');
    window.dispatchEvent(new Event('blur'));
    setIconVisible(false);
    expect(root.querySelector('[data-floe-floating-window-title-icon]')).toBeNull();
    expect(root.querySelector('h2')).toBe(title);
    expect(root.querySelector('[data-floe-floating-window-content]')?.textContent).toBe('Preserved conversation');
  });

  it('disables maximize controls and titlebar double-click while retaining drag and resize', async () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const onOpenChange = vi.fn();
    mount(() => (
      <FloatingWindow open onOpenChange={onOpenChange} maximizable={false}
        defaultPosition={{ x: 80, y: 60 }} defaultSize={{ width: 420, height: 300 }}>
        <textarea />
      </FloatingWindow>
    ), host);
    await flushAnimationFrame();
    const root = document.querySelector<HTMLElement>('[data-floe-geometry-surface="floating-window"]')!;
    const titlebar = root.querySelector<HTMLElement>('[data-floe-floating-window-titlebar]')!;
    root.querySelector('textarea')!.value = 'Preserved draft';
    const geometry = root.style.cssText;
    expect(root.querySelector('[data-floe-floating-window-control="maximize"]')).toBeNull();
    titlebar.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    expect(root.style.cssText).toBe(geometry);
    const down = new MouseEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 });
    Object.defineProperties(down, { pointerId: { value: 7 }, pointerType: { value: 'mouse' } });
    titlebar.dispatchEvent(down);
    expect(document.documentElement.getAttribute('data-floe-hot-interaction')).toBe('drag');
    window.dispatchEvent(new Event('blur'));
    root.querySelector('[data-floe-floating-window-resize-handle="se"]')!.dispatchEvent(down);
    expect(document.documentElement.getAttribute('data-floe-hot-interaction')).toBe('resize');
    window.dispatchEvent(new Event('blur'));
    expect(root.querySelector('textarea')?.value).toBe('Preserved draft');
    root.querySelector<HTMLButtonElement>('[data-floe-floating-window-control="close"]')!.click();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('keeps maximize enabled by default independently of resizing and restores when disabled', async () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const [maximizable, setMaximizable] = createSignal<boolean | undefined>();
    mount(() => (
      <FloatingWindow open onOpenChange={() => undefined} resizable={false} maximizable={maximizable()}
        defaultPosition={{ x: 80, y: 60 }} defaultSize={{ width: 420, height: 300 }}>
        <p>Window content</p>
      </FloatingWindow>
    ), host);
    await flushAnimationFrame();
    const root = document.querySelector<HTMLElement>('[data-floe-geometry-surface="floating-window"]')!;
    const initial = { transform: root.style.transform, width: root.style.width, height: root.style.height };
    expect(root.querySelector('[data-floe-floating-window-resize-handle]')).toBeNull();
    root.querySelector<HTMLButtonElement>('[data-floe-floating-window-control="maximize"]')!.click();
    expect(root.style.width).toBe('1200px');
    expect(root.style.height).toBe('800px');
    setMaximizable(false);
    await flushAnimationFrame();
    expect(root.querySelector('[data-floe-floating-window-control="maximize"]')).toBeNull();
    expect({ transform: root.style.transform, width: root.style.width, height: root.style.height }).toEqual(initial);
    setMaximizable(true);
    root.querySelector('[data-floe-floating-window-titlebar]')!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    expect(root.style.width).toBe('1200px');
  });

  it('excludes actual header controls while allowing every unused action gap to drag', async () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const activate = vi.fn();
    const observedPointer = vi.fn();
    const [editing, setEditing] = createSignal(false);
    mount(() => (
      <FloatingWindow
        open
        onOpenChange={() => undefined}
        title="A long document filename.md"
        defaultPosition={{ x: 20, y: 20 }}
        headerActions={(
          <button type="button" onClick={() => { activate(); setEditing(true); }}>
            {editing() ? 'Save file' : 'Edit file'}
          </button>
        )}
      >
        <p>Selected reading content</p>
      </FloatingWindow>
    ), host);
    await flushAnimationFrame();
    const root = document.querySelector<HTMLElement>('[data-floe-geometry-surface="floating-window"]')!;
    const titlebar = root.querySelector<HTMLElement>('[data-floe-floating-window-titlebar]')!;
    const actions = titlebar.querySelector<HTMLElement>('[data-floe-floating-window-header-actions]');
    expect(actions).not.toBeNull();
    const initialTransform = root.style.transform;
    const initialWidth = root.style.width;
    root.addEventListener('pointerdown', observedPointer);
    const down = new MouseEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 });
    Object.defineProperties(down, { pointerId: { value: 7 }, pointerType: { value: 'mouse' } });
    actions!.querySelector('button')!.dispatchEvent(down);
    expect(down.defaultPrevented).toBe(false);
    expect(observedPointer).toHaveBeenCalledOnce();
    expect(document.documentElement.hasAttribute('data-floe-hot-interaction')).toBe(false);
    actions!.querySelector('button')!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    expect(root.style.transform).toBe(initialTransform);
    expect(root.style.width).toBe(initialWidth);
    actions!.querySelector('button')!.click();
    expect(activate).toHaveBeenCalledOnce();
    expect(actions!.textContent).toContain('Save file');
    expect(root.querySelector('[data-floe-floating-window-content]')?.textContent).toBe('Selected reading content');
    const gapDown = new MouseEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 });
    Object.defineProperties(gapDown, { pointerId: { value: 7 }, pointerType: { value: 'mouse' } });
    actions!.dispatchEvent(gapDown);
    expect(gapDown.defaultPrevented).toBe(true);
    expect(document.documentElement.getAttribute('data-floe-hot-interaction')).toBe('drag');
  });

  it('uses physical titlebar ownership for portaled header whitespace and controls', async () => {
    const host = document.createElement('div'); document.body.append(host);
    const [actionsHost, setActionsHost] = createSignal<HTMLDivElement>();
    mount(() => <FloatingWindow open onOpenChange={() => undefined} title="Portal header"
      headerActions={<div ref={setActionsHost} />}>
      <Show when={actionsHost()}>{target => <Portal mount={target()}>
        <span data-test-header-gap> </span><button type="button">Action</button>
      </Portal>}</Show>
    </FloatingWindow>, host);
    await flushAnimationFrame();
    const gap = document.querySelector('[data-test-header-gap]')!;
    const down = new MouseEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 });
    Object.defineProperties(down, { pointerId: { value: 7 }, pointerType: { value: 'mouse' } });
    gap.dispatchEvent(down);
    expect(down.defaultPrevented).toBe(true);
    expect(document.documentElement.getAttribute('data-floe-hot-interaction')).toBe('drag');
    window.dispatchEvent(new Event('blur'));
    const root = document.querySelector<HTMLElement>('[data-floe-geometry-surface="floating-window"]')!;
    const width = root.style.width;
    gap.parentElement!.querySelector('button')!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    expect(root.style.width).toBe(width);
    gap.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    expect(root.style.width).toBe('1200px');
  });

  it.each(['blur', 'lostpointercapture', 'pointercancel', 'unmount'])(
    'releases drag ownership and material on %s',
    async (reason) => {
      const host = document.createElement('div');
      document.body.appendChild(host);
      mount(
        () => (
          <FloatingWindow open onOpenChange={() => undefined} title="Lifecycle">
            <input value="draft" />
          </FloatingWindow>
        ),
        host
      );
      await flushAnimationFrame();
      const root = document.querySelector<HTMLElement>(
        '[data-floe-geometry-surface="floating-window"]'
      )!;
      const title = root.querySelector<HTMLElement>('[data-floe-floating-window-titlebar]')!;
      const down = new MouseEvent('pointerdown', {
        bubbles: true,
        button: 0,
        buttons: 1,
        clientX: 100,
        clientY: 100,
      });
      Object.defineProperties(down, { pointerId: { value: 7 }, pointerType: { value: 'mouse' } });
      title.dispatchEvent(down);
      expect(document.documentElement.getAttribute('data-floe-hot-interaction')).toBe('drag');
      if (reason === 'unmount') disposers.pop()?.();
      else if (reason === 'blur') window.dispatchEvent(new Event('blur'));
      else {
        const event = new MouseEvent(reason, { bubbles: true, clientX: 110, clientY: 110 });
        Object.defineProperty(event, 'pointerId', { value: 7 });
        title.dispatchEvent(event);
      }
      expect(document.documentElement.hasAttribute('data-floe-hot-interaction')).toBe(false);
      expect(document.querySelector('[data-floe-surface-interacting="true"]')).toBeNull();
    }
  );
  beforeEach(() => {
    originalRequestAnimationFrame = window.requestAnimationFrame;
    originalCancelAnimationFrame = window.cancelAnimationFrame;

    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1200 });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 });
    Object.defineProperty(window, 'requestAnimationFrame', {
      configurable: true,
      value: (callback: FrameRequestCallback) =>
        window.setTimeout(() => callback(performance.now()), 0),
    });
    Object.defineProperty(window, 'cancelAnimationFrame', {
      configurable: true,
      value: (handle: number) => window.clearTimeout(handle),
    });
  });

  afterEach(() => {
    while (disposers.length > 0) {
      disposers.pop()?.();
    }
    document.body.innerHTML = '';
    Object.defineProperty(window, 'requestAnimationFrame', {
      configurable: true,
      value: originalRequestAnimationFrame,
    });
    Object.defineProperty(window, 'cancelAnimationFrame', {
      configurable: true,
      value: originalCancelAnimationFrame,
    });
    vi.restoreAllMocks();
  });

  it('reopens without recursively updating committed geometry', async () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    let setWindowOpen: ((open: boolean) => void) | undefined;

    function Harness() {
      const [open, setOpen] = createSignal(false);
      setWindowOpen = setOpen;

      return (
        <FloatingWindow
          open={open()}
          onOpenChange={setOpen}
          title="Preview"
          defaultPosition={{ x: 20, y: 20 }}
          defaultSize={{ width: 400, height: 300 }}
          viewportInsets={{ top: 28, right: 0, bottom: 0, left: 0 }}
        >
          <div data-testid="preview-body">Preview body</div>
        </FloatingWindow>
      );
    }

    mount(() => <Harness />, host);

    const setOpen = setWindowOpen;
    expect(setOpen).toBeTruthy();

    setOpen!(true);
    await flushAnimationFrame();
    expect(document.querySelector('[data-testid="preview-body"]')).toBeTruthy();
    expect(document.querySelector('[data-floe-floating-window-content="true"]')).toBeTruthy();

    setOpen!(false);
    await Promise.resolve();
    const exitingWindow = document.querySelector(
      '[data-floe-geometry-surface="floating-window"]'
    ) as HTMLElement | null;
    expect(exitingWindow?.getAttribute('data-floating-presence')).toBe('exiting');
    expect(exitingWindow?.getAttribute('aria-hidden')).toBe('true');
    expect(document.querySelector('[data-testid="preview-body"]')).toBeTruthy();

    expect(() => setOpen!(true)).not.toThrow();
    await flushAnimationFrame();
    const reopenedWindow = document.querySelector(
      '[data-floe-geometry-surface="floating-window"]'
    ) as HTMLElement | null;
    expect(reopenedWindow?.style.transform).toBe('translate3d(20px, 28px, 0)');
    expect(document.querySelector('[data-testid="preview-body"]')).toBeTruthy();
  });

  it('keeps the same open surface when content state changes', async () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    let updateContent: (() => void) | undefined;

    function Harness() {
      const [snapshot, setSnapshot] = createSignal({ open: true, content: 'First' });
      updateContent = () => setSnapshot({ open: true, content: 'Second' });

      return (
        <FloatingWindow
          open={snapshot().open}
          onOpenChange={() => undefined}
          title="Live preview"
          defaultPosition={{ x: 20, y: 20 }}
          defaultSize={{ width: 400, height: 300 }}
        >
          <div data-testid="live-preview-body">{snapshot().content}</div>
        </FloatingWindow>
      );
    }

    mount(() => <Harness />, host);
    await flushAnimationFrame();

    const geometry = document.querySelector<HTMLElement>(
      '[data-floe-geometry-surface="floating-window"]'
    );
    const surface = document.querySelector<HTMLElement>(
      '[data-floe-floating-window-surface="true"]'
    );
    expect(geometry?.getAttribute('data-floating-presence')).toBe('open');
    expect(surface?.getAttribute('data-floating-presence')).toBe('open');

    updateContent?.();
    await Promise.resolve();

    expect(document.querySelector('[data-floe-geometry-surface="floating-window"]')).toBe(geometry);
    expect(document.querySelector('[data-floe-floating-window-surface="true"]')).toBe(surface);
    expect(geometry?.getAttribute('data-floating-presence')).toBe('open');
    expect(surface?.getAttribute('data-floating-presence')).toBe('open');
    expect(document.querySelector('[data-testid="live-preview-body"]')?.textContent).toBe('Second');
  });

  it('keeps the content and footer surfaces addressable without changing the window root', async () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    mount(
      () => (
        <FloatingWindow
          open
          onOpenChange={() => undefined}
          title="Layered window"
          footer={<button type="button">Apply</button>}
        >
          <p>Reading plane</p>
        </FloatingWindow>
      ),
      host,
    );
    await flushAnimationFrame();

    expect(document.querySelector('[data-floe-floating-window-content="true"]')).toBeTruthy();
    expect(document.querySelector('[data-floe-floating-window-footer="true"]')).toBeTruthy();
  });
});
