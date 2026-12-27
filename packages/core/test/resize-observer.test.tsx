// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSignal, untrack, type Accessor } from 'solid-js';
import { render } from 'solid-js/web';
import { useResizeObserver, type Size } from '../src/hooks/useResizeObserver';
import { useVirtualWindow } from '../src/hooks/useVirtualWindow';
import { createAdaptiveSidebar } from '../src/hooks/createAdaptiveSidebar';

afterEach(() => { vi.unstubAllGlobals(); document.body.replaceChildren(); });

describe('useResizeObserver content dimensions', () => {
  it('allocates sidebars by local space without changing the preferred width while hidden', () => {
    let notify = () => {};
    const disconnect = vi.fn();
    vi.stubGlobal('ResizeObserver', class {
      constructor(callback: () => void) { notify = callback; }
      observe() {}
      disconnect = disconnect;
    });
    const element = document.createElement('div');
    let width = 752;
    let visible = true;
    Object.defineProperties(element, {
      clientWidth: { get: () => visible ? width : 0 },
      clientHeight: { get: () => 720 },
      getClientRects: { value: () => visible ? [{}] : [] },
    });
    const [sidebarWidth, setSidebarWidth] = createSignal(272);
    let presentation: Accessor<'inline' | 'overlay'> = () => 'inline';
    const dispose = render(() => {
      presentation = createAdaptiveSidebar({ container: () => element, sidebarWidth, minContentWidth: () => 480 });
      return element;
    }, document.body);
    try {
      expect(presentation()).toBe('inline');
      width = 751; notify();
      expect(presentation()).toBe('overlay');
      expect(untrack(sidebarWidth)).toBe(272);
      width = 900; notify();
      expect(presentation()).toBe('inline');
      setSidebarWidth(440);
      expect(presentation()).toBe('overlay');
      visible = false; width = 1200; notify();
      expect(presentation()).toBe('overlay');
      visible = true; notify();
      expect(presentation()).toBe('inline');
    } finally { dispose(); }
    expect(disconnect).toHaveBeenCalledOnce();
  });

  it('preserves an opted-in hidden box while accepting real zero sizes and new elements', () => {
    let notify = () => {};
    vi.stubGlobal('ResizeObserver', class {
      constructor(callback: () => void) { notify = callback; }
      observe() {}
      disconnect() {}
    });
    const element = document.createElement('div');
    let visible = true;
    let width = 900;
    Object.defineProperties(element, {
      clientWidth: { get: () => visible ? width : 0 },
      clientHeight: { get: () => visible ? 600 : 0 },
      getClientRects: { value: () => visible ? [{}] : [] },
    });
    const [target, setTarget] = createSignal<HTMLElement | null>(element);
    let size: Accessor<Size | null> = () => null;
    const dispose = render(() => {
      size = useResizeObserver(target, { preserveWhenHidden: true });
      return element;
    }, document.body);
    try {
      expect(size()).toEqual({ width: 900, height: 600 });
      visible = false;
      notify();
      expect(size()).toEqual({ width: 900, height: 600 });
      visible = true;
      width = 480;
      notify();
      expect(size()).toEqual({ width: 480, height: 600 });
      width = 0;
      notify();
      expect(size()).toEqual({ width: 0, height: 600 });
      setTarget(document.createElement('div'));
      expect(size()).toBeNull();
    } finally { dispose(); }
  });

  it('keeps the virtual range while its scroll container has no rendered box', () => {
    let notify = () => {};
    vi.stubGlobal('ResizeObserver', class {
      constructor(callback: () => void) { notify = callback; }
      observe() {}
      disconnect() {}
    });
    const element = document.createElement('div');
    let visible = true;
    Object.defineProperties(element, {
      clientHeight: { get: () => visible ? 600 : 0 },
      scrollTop: { get: () => visible ? 2400 : 0 },
      getClientRects: { value: () => visible ? [{}] : [] },
    });
    let range = () => ({ start: 0, end: 0 });
    const dispose = render(() => {
      const virtual = useVirtualWindow({ count: () => 300, itemSize: () => 120, overscan: 2 });
      range = virtual.range;
      virtual.scrollRef(element);
      return element;
    }, document.body);
    try {
      expect(range()).toEqual({ start: 18, end: 27 });
      visible = false;
      notify();
      expect(range()).toEqual({ start: 18, end: 27 });
      visible = true;
      notify();
      expect(range()).toEqual({ start: 18, end: 27 });
    } finally { dispose(); }
  });

  it.each([
    { size: 120, viewport: 899, limit: 48, minimum: 2 },
    { size: 30, viewport: 866, limit: 240, minimum: 12 },
  ])('buffers fast scrolling in both directions without republishing on small movements ($size px)', ({ size, viewport, limit, minimum }) => {
    const el = document.createElement('div');
    let shown = true;
    const [rows, setRows] = createSignal(10000);
    const [pitch, setPitch] = createSignal(size);
    const [budget, setBudget] = createSignal(limit);
    let height = viewport;
    Object.defineProperties(el, {
      clientHeight: { get: () => shown ? height : 0 },
      getClientRects: { value: () => shown ? [{}] : [] },
    });
    vi.stubGlobal('requestAnimationFrame', undefined);
    let view!: ReturnType<typeof useVirtualWindow>;
    const dispose = render(() => {
      view = useVirtualWindow({ count: rows, itemSize: pitch, overscan: minimum, directionalOverscanLimit: budget });
      view.scrollRef(el);
      return el;
    }, document.body);
    const move = (top: number) => untrack(() => {
      el.scrollTop = top;
      view.onScroll();
      const range = view.range();
      expect(view.paddingTop() + (range.end - range.start) * pitch() + view.paddingBottom()).toBe(view.totalSize());
      expect(range.end - range.start).toBeLessThanOrEqual(Math.ceil(height / pitch()) + 1 + budget());
      expect(range.start).toBeGreaterThanOrEqual(0);
      expect(range.end).toBeLessThanOrEqual(rows());
      return range;
    });
    try {
      const down = move(24000);
      expect(down.end * size).toBeGreaterThanOrEqual(24000 + 3.5 * height);
      expect(down.start * size).toBeLessThanOrEqual(24000 - height);
      expect(move(24000 + size)).toBe(down);
      expect(move(24000 - 4)).toBe(down);
      const up = move(22000);
      expect(up.start * size).toBeLessThanOrEqual(22000 - 2.5 * height);
      expect(up.end * size).toBeGreaterThanOrEqual(22000 + 2 * height);
      shown = false;
      expect(move(0)).toBe(up);
      shown = true;
      expect(move(22000)).toBe(up);
      height *= 4;
      setBudget(Math.floor(limit * 0.8));
      setPitch(size * 1.25);
      const far = move(135000);
      expect(far.start * untrack(pitch)).toBeLessThan(135000);
      expect(far.end * untrack(pitch)).toBeGreaterThan(135000 + height);
      setRows(5);
      expect(view.range()).toEqual({ start: 0, end: 5 });
      setRows(0);
      expect(view.range()).toEqual({ start: 0, end: 0 });
      setRows(10000);
      expect(move(0).start).toBe(0);
      expect(move(view.totalSize() - height).end).toBe(10000);
    } finally { dispose(); }
  });

  it('keeps initial, observed, hidden and replacement dimensions in local content coordinates', () => {
    let notify: ResizeObserverCallback = () => {};
    const disconnect = vi.fn();
    vi.stubGlobal('ResizeObserver', class {
      constructor(callback: ResizeObserverCallback) { notify = callback; }
      observe() {}
      disconnect = disconnect;
    });
    const element = document.createElement('div');
    element.style.padding = '10px 12px';
    let width = 624;
    Object.defineProperties(element, {
      clientWidth: { get: () => width },
      clientHeight: { get: () => width ? 424 : 0 },
      getBoundingClientRect: { value: () => ({ width: 1248, height: 848 }) },
    });
    const [target, setTarget] = createSignal<HTMLElement | null>(element);
    let size: Accessor<Size | null> = () => null;
    const dispose = render(() => { size = useResizeObserver(target); return element; }, document.body);
    try {
      expect(size()).toEqual({ width: 600, height: 404 });
      width = 309; // Includes padding, excludes the new scrollbar.
      notify([{ target: element } as ResizeObserverEntry], {} as ResizeObserver);
      expect(size()).toEqual({ width: 285, height: 404 });
      width = 0;
      notify([{ target: element } as ResizeObserverEntry], {} as ResizeObserver);
      expect(size()).toEqual({ width: 0, height: 0 });
      width = 624;
      notify([{ target: element } as ResizeObserverEntry], {} as ResizeObserver);
      expect(size()).toEqual({ width: 600, height: 404 });
      setTarget(null);
      expect(size()).toBeNull();
      expect(disconnect).toHaveBeenCalledOnce();
    } finally { dispose(); }
  });

  it('uses the same content measurement without ResizeObserver', () => {
    vi.stubGlobal('ResizeObserver', undefined);
    const element = document.createElement('div');
    let width = 100;
    Object.defineProperties(element, { clientWidth: { get: () => width }, clientHeight: { value: 50 } });
    let size: Accessor<Size | null> = () => null;
    const dispose = render(() => { size = useResizeObserver(() => element); return element; }, document.body);
    try {
      expect(size()).toEqual({ width: 100, height: 50 });
      width = 200;
      window.dispatchEvent(new Event('resize'));
      expect(size()).toEqual({ width: 200, height: 50 });
    } finally { dispose(); }
  });
});
