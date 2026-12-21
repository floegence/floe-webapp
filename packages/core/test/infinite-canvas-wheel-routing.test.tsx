// @vitest-environment jsdom

import { createSignal } from 'solid-js';
import { Portal, render } from 'solid-js/web';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { InfiniteCanvas } from '../src/components/ui/InfiniteCanvas';
import { CANVAS_WHEEL_INTERACTIVE_ATTR } from '../src/components/ui/localInteractionSurface';

const INITIAL_VIEWPORT = { x: 220, y: 140, scale: 1 };
const WHEEL_CLIENT_X = 320;
const WHEEL_CLIENT_Y = 260;

type HarnessMode = 'interactive' | 'wheel_interactive';

const disposers: Array<() => void> = [];

function mount(view: () => unknown, host: HTMLElement): void {
  disposers.push(render(view, host));
}

function readViewportSnapshot(host: HTMLElement) {
  const output = host.querySelector('[data-testid="viewport-snapshot"]');
  return JSON.parse(output?.textContent ?? 'null');
}

function mockCanvasRect(canvas: HTMLElement): void {
  Object.defineProperty(canvas, 'getBoundingClientRect', {
    configurable: true,
    value: () => ({
      left: 0,
      top: 0,
      right: 640,
      bottom: 480,
      width: 640,
      height: 480,
      x: 0,
      y: 0,
      toJSON: () => undefined,
    }),
  });
}

function dispatchWheel(target: EventTarget, deltaY: number): WheelEvent {
  const event = new WheelEvent('wheel', {
    bubbles: true,
    cancelable: true,
    clientX: WHEEL_CLIENT_X,
    clientY: WHEEL_CLIENT_Y,
    deltaY,
  });
  target.dispatchEvent(event);
  return event;
}

function dispatchPointerEvent(
  type: string,
  target: EventTarget,
  options: {
    pointerId?: number;
    clientX?: number;
    clientY?: number;
    buttons?: number;
  } = {},
): void {
  const EventCtor = typeof PointerEvent === 'function' ? PointerEvent : MouseEvent;
  const event = new EventCtor(type, {
    bubbles: true,
    button: 0,
    clientX: options.clientX ?? 0,
    clientY: options.clientY ?? 0,
  });
  if (!('pointerId' in event)) {
    Object.defineProperty(event, 'pointerId', {
      configurable: true,
      value: options.pointerId ?? 1,
    });
  }
  Object.defineProperty(event, 'buttons', {
    configurable: true,
    value: options.buttons ?? 1,
  });
  target.dispatchEvent(event);
}

function CanvasWheelHarness(props: {
  mode: HarnessMode;
  onViewportInteractionStart?: (kind: 'wheel' | 'pan') => void;
}) {
  const [viewport, setViewport] = createSignal(INITIAL_VIEWPORT);

  return (
    <>
      <InfiniteCanvas
        viewport={viewport()}
        onViewportChange={setViewport}
        onViewportInteractionStart={props.onViewportInteractionStart}
        ariaLabel="Wheel routing harness"
      >
        <div style={{ position: 'relative', width: '480px', height: '320px' }}>
          <div
            {...(props.mode === 'interactive'
              ? { 'data-floe-canvas-interactive': 'true' }
              : { [CANVAS_WHEEL_INTERACTIVE_ATTR]: 'true' })}
          >
            <button type="button" data-testid="wheel-target">
              Wheel target
            </button>
          </div>
        </div>
      </InfiniteCanvas>

      <output data-testid="viewport-snapshot">{JSON.stringify(viewport())}</output>
    </>
  );
}

describe('InfiniteCanvas wheel routing', () => {
  it('mounts ordinary content and its floating tools exactly once', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    mount(() => <InfiniteCanvas viewport={INITIAL_VIEWPORT}>
      <div>Canvas content</div>
      <Portal><div data-testid="canvas-floating-tool">Floating tool</div></Portal>
    </InfiniteCanvas>, host);
    expect(document.querySelectorAll('[data-testid="canvas-floating-tool"]')).toHaveLength(1);
  });
  afterEach(() => {
    while (disposers.length) {
      disposers.pop()?.();
    }
    vi.useRealTimers();
    document.body.innerHTML = '';
  });

  it('keeps cursor-centered zoom active over ordinary interactive widget regions', () => {
    vi.useFakeTimers();

    const host = document.createElement('div');
    document.body.appendChild(host);
    mount(() => <CanvasWheelHarness mode="interactive" />, host);

    const canvas = host.querySelector('.floe-infinite-canvas') as HTMLElement | null;
    const target = host.querySelector('[data-testid="wheel-target"]') as HTMLButtonElement | null;
    expect(canvas).toBeTruthy();
    expect(target).toBeTruthy();

    mockCanvasRect(canvas!);

    const event = dispatchWheel(target!, -120);
    expect(event.defaultPrevented).toBe(true);

    vi.advanceTimersByTime(100);

    const nextViewport = readViewportSnapshot(host);
    const anchoredWorldX = (WHEEL_CLIENT_X - nextViewport.x) / nextViewport.scale;
    const anchoredWorldY = (WHEEL_CLIENT_Y - nextViewport.y) / nextViewport.scale;

    expect(nextViewport.scale).toBeGreaterThan(INITIAL_VIEWPORT.scale);
    expect(anchoredWorldX).toBeCloseTo(
      (WHEEL_CLIENT_X - INITIAL_VIEWPORT.x) / INITIAL_VIEWPORT.scale,
      6
    );
    expect(anchoredWorldY).toBeCloseTo(
      (WHEEL_CLIENT_Y - INITIAL_VIEWPORT.y) / INITIAL_VIEWPORT.scale,
      6
    );
  });

  it('combines wheel ticks around their own anchors and yields to an external camera change', () => {
    vi.useFakeTimers();
    const host = document.createElement('div');
    const commit = vi.fn();
    const [viewport, setViewport] = createSignal(INITIAL_VIEWPORT);
    mount(() => <InfiniteCanvas viewport={viewport()} onViewportChange={commit}><div /></InfiniteCanvas>, host);
    const canvas = host.querySelector<HTMLElement>('.floe-infinite-canvas')!;
    mockCanvasRect(canvas);
    const view = canvas.firstElementChild as HTMLElement;
    const before = view.style.transform;
    dispatchWheel(canvas, -120);
    canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: 120, clientX: 420, clientY: 260 }));
    expect(view.style.transform).toBe(before);
    vi.advanceTimersByTime(32);
    expect(view.style.transform).not.toBe(before);
    expect(commit).not.toHaveBeenCalled();
    vi.advanceTimersByTime(100);
    expect(commit).toHaveBeenCalledTimes(1);
    const next = commit.mock.calls[0]![0];
    expect(next.scale).toBeCloseTo(1);
    expect(next.x).toBeCloseTo(220 + 100 * (1 - Math.exp(-120 * 0.0014)));
    expect(next.y).toBeCloseTo(140);
    dispatchWheel(canvas, 50);
    setViewport({ x: 0, y: 0, scale: 0.5 });
    vi.advanceTimersByTime(160);
    expect(commit).toHaveBeenCalledTimes(1);
    expect(view.style.transform).toBe('translate(0px, 0px) scale(0.5)');
  });

  it('yields wheel ownership to explicit local wheel consumers', () => {
    vi.useFakeTimers();

    const host = document.createElement('div');
    document.body.appendChild(host);
    mount(() => <CanvasWheelHarness mode="wheel_interactive" />, host);

    const canvas = host.querySelector('.floe-infinite-canvas') as HTMLElement | null;
    const target = host.querySelector('[data-testid="wheel-target"]') as HTMLButtonElement | null;
    expect(canvas).toBeTruthy();
    expect(target).toBeTruthy();

    mockCanvasRect(canvas!);

    const event = dispatchWheel(target!, -120);
    expect(event.defaultPrevented).toBe(false);

    vi.advanceTimersByTime(100);

    expect(readViewportSnapshot(host)).toEqual(INITIAL_VIEWPORT);
  });

  it('emits a direct-manipulation signal before applying wheel zoom', () => {
    vi.useFakeTimers();

    const host = document.createElement('div');
    document.body.appendChild(host);
    const onViewportInteractionStart = vi.fn();
    mount(
      () => (
        <CanvasWheelHarness
          mode="interactive"
          onViewportInteractionStart={onViewportInteractionStart}
        />
      ),
      host
    );

    const canvas = host.querySelector('.floe-infinite-canvas') as HTMLElement | null;
    const target = host.querySelector('[data-testid="wheel-target"]') as HTMLButtonElement | null;
    expect(canvas).toBeTruthy();
    expect(target).toBeTruthy();

    mockCanvasRect(canvas!);

    dispatchWheel(target!, -120);

    expect(onViewportInteractionStart).toHaveBeenCalledTimes(1);
    expect(onViewportInteractionStart).toHaveBeenCalledWith('wheel');
  });

  it('ends canvas panning when a re-entered pointer reports that the button is released', async () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    mount(() => <CanvasWheelHarness mode="interactive" />, host);

    const canvas = host.querySelector('.floe-infinite-canvas') as HTMLElement | null;
    expect(canvas).toBeTruthy();
    mockCanvasRect(canvas!);

    dispatchPointerEvent('pointerdown', canvas!, {
      pointerId: 10,
      clientX: 10,
      clientY: 10,
      buttons: 1,
    });
    dispatchPointerEvent('pointermove', document, {
      pointerId: 10,
      clientX: 60,
      clientY: 40,
      buttons: 1,
    });
    await Promise.resolve();

    expect(canvas!.classList.contains('is-panning')).toBe(true);
    expect(document.documentElement.hasAttribute('data-floe-hot-interaction')).toBe(false);
    expect(document.body.style.cursor).toBe('');
    expect(document.body.style.userSelect).toBe('');
    expect(readViewportSnapshot(host)).toEqual(INITIAL_VIEWPORT);

    dispatchPointerEvent('pointermove', document, {
      pointerId: 10,
      clientX: 160,
      clientY: 120,
      buttons: 0,
    });
    await Promise.resolve();

    const releasedViewport = readViewportSnapshot(host);
    expect(canvas!.classList.contains('is-panning')).toBe(false);
    expect(releasedViewport).toMatchObject({
      x: INITIAL_VIEWPORT.x + 50,
      y: INITIAL_VIEWPORT.y + 30,
      scale: INITIAL_VIEWPORT.scale,
    });

    dispatchPointerEvent('pointermove', document, {
      pointerId: 10,
      clientX: 260,
      clientY: 220,
      buttons: 0,
    });
    await Promise.resolve();

    expect(readViewportSnapshot(host)).toEqual(releasedViewport);
  });
});
