// @vitest-environment jsdom

import { createSignal, untrack } from 'solid-js';
import { render } from 'solid-js/web';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  WorkbenchSurface,
  type WorkbenchState,
  type WorkbenchWidgetDefinition,
} from '../src/components/workbench';
import { createWorkbenchFilterState } from '../src/components/workbench/widgets/widgetRegistry';
import { CANVAS_WHEEL_INTERACTIVE_ATTR } from '../src/components/ui/localInteractionSurface';

vi.mock('solid-motionone', () => ({
  Motion: new Proxy(
    {},
    {
      get: () => ({ children }: { children?: unknown }) => children ?? null,
    },
  ),
}));

const widgetDefinitions: readonly WorkbenchWidgetDefinition[] = [
  {
    type: 'custom.input-panel',
    label: 'Input Panel',
    icon: () => null,
    body: () => (
      <div data-testid="widget-body">
        <input aria-label="Workbench widget input" data-testid="widget-input" />
      </div>
    ),
    defaultTitle: 'Input Panel',
    defaultSize: { width: 320, height: 220 },
  },
];

function createWorkbenchState(): WorkbenchState {
  return {
    version: 1,
    widgets: [
      {
        id: 'widget-input-1',
        type: 'custom.input-panel',
        title: 'Input Panel',
        x: 80,
        y: 64,
        width: 320,
        height: 220,
        z_index: 1,
        created_at_unix_ms: 1,
      },
    ],
    viewport: { x: 120, y: 72, scale: 1 },
    locked: false,
    filters: createWorkbenchFilterState(widgetDefinitions),
    selectedWidgetId: null,
    theme: 'default',
  };
}

function dispatchPointerEvent(
  type: string,
  target: EventTarget,
  options: {
    button?: number;
    pointerId?: number;
    clientX?: number;
    clientY?: number;
  } = {},
): void {
  const EventCtor = typeof PointerEvent === 'function' ? PointerEvent : MouseEvent;
  const event = new EventCtor(type, {
    bubbles: true,
    button: options.button ?? 0,
    clientX: options.clientX ?? 24,
    clientY: options.clientY ?? 24,
  });

  if (!('pointerId' in event)) {
    Object.defineProperty(event, 'pointerId', {
      configurable: true,
      value: options.pointerId ?? 1,
    });
  }

  target.dispatchEvent(event);
}

function dispatchWheel(target: EventTarget, deltaY: number): WheelEvent {
  const event = new WheelEvent('wheel', {
    bubbles: true,
    cancelable: true,
    clientX: 320,
    clientY: 240,
    deltaY,
  });
  target.dispatchEvent(event);
  return event;
}

function mockCanvasRect(canvas: HTMLElement): void {
  Object.defineProperty(canvas, 'getBoundingClientRect', {
    configurable: true,
    value: () => ({
      left: 0,
      top: 0,
      right: 960,
      bottom: 640,
      width: 960,
      height: 640,
      x: 0,
      y: 0,
      toJSON: () => undefined,
    }),
  });

  Object.defineProperty(canvas, 'setPointerCapture', {
    configurable: true,
    value: vi.fn(),
  });
  Object.defineProperty(canvas, 'hasPointerCapture', {
    configurable: true,
    value: vi.fn(() => false),
  });
  Object.defineProperty(canvas, 'releasePointerCapture', {
    configurable: true,
    value: vi.fn(),
  });
}

async function flushWorkbenchInteraction(): Promise<void> {
  await Promise.resolve();
  if (typeof requestAnimationFrame === 'function') {
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  }
  await Promise.resolve();
}

describe('WorkbenchSurface canvas authority', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('tracks live scale and keeps a button zoom over an uncommitted wheel zoom', () => {
    vi.useFakeTimers();
    const host = document.createElement('div');
    document.body.appendChild(host);
    const [state, setState] = createSignal(createWorkbenchState());
    const dispose = render(() => (
      <WorkbenchSurface state={state} setState={setState} widgetDefinitions={widgetDefinitions} />
    ), host);
    try {
      const canvas = host.querySelector<HTMLElement>('.floe-infinite-canvas')!;
      mockCanvasRect(canvas);
      dispatchWheel(canvas, -120);
      vi.advanceTimersByTime(32);
      const scale = Math.exp(120 * 0.0014);
      expect(host.querySelector('.workbench-hud__scale')?.textContent).toBe(Math.round(scale * 100) + '%');
      expect(untrack(state).viewport.scale).toBe(1);
      host.querySelector<HTMLButtonElement>('.workbench-hud [aria-label="Zoom in"]')!.click();
      vi.advanceTimersByTime(160);
      expect(untrack(state).viewport.scale).toBeCloseTo(scale * 1.18);
    } finally {
      dispose();
      vi.useRealTimers();
    }
  });

  it('hands authority back to the canvas on blank-background clicks', async () => {
    const host = document.createElement('div');
    document.body.appendChild(host);

    let readState: () => WorkbenchState = createWorkbenchState;

    render(() => {
      const [state, setState] = createSignal(createWorkbenchState());
      readState = state;

      return <WorkbenchSurface state={state} setState={setState} widgetDefinitions={widgetDefinitions} />;
    }, host);

    await flushWorkbenchInteraction();

    const surfaceRoot = host.querySelector('.workbench-surface') as HTMLDivElement | null;
    const canvas = host.querySelector('.floe-infinite-canvas') as HTMLElement | null;
    const widgetRoot = host.querySelector(
      '[data-floe-workbench-widget-id="widget-input-1"]',
    ) as HTMLElement | null;
    const widgetBody = host.querySelector('[data-testid="widget-body"]') as HTMLElement | null;
    const widgetInput = host.querySelector('[data-testid="widget-input"]') as HTMLInputElement | null;

    expect(surfaceRoot).toBeTruthy();
    expect(canvas).toBeTruthy();
    expect(widgetRoot).toBeTruthy();
    expect(widgetBody).toBeTruthy();
    expect(widgetInput).toBeTruthy();

    mockCanvasRect(canvas!);

    widgetInput!.focus();
    dispatchPointerEvent('pointerdown', widgetBody!, { pointerId: 1 });
    await flushWorkbenchInteraction();

    expect(readState().selectedWidgetId).toBe('widget-input-1');
    expect(widgetRoot?.getAttribute(CANVAS_WHEEL_INTERACTIVE_ATTR)).toBe('true');
    expect(document.activeElement).toBe(widgetInput);

    const wheelWhileSelected = dispatchWheel(widgetBody!, -120);
    expect(wheelWhileSelected.defaultPrevented).toBe(false);

    dispatchPointerEvent('pointerdown', canvas!, { pointerId: 2 });
    dispatchPointerEvent('pointerup', canvas!, { pointerId: 2 });
    await flushWorkbenchInteraction();

    expect(readState().selectedWidgetId).toBeNull();
    expect(widgetRoot?.getAttribute(CANVAS_WHEEL_INTERACTIVE_ATTR)).toBeNull();
    expect(document.activeElement).toBe(surfaceRoot);

    const wheelAfterCanvasHandoff = dispatchWheel(widgetBody!, -120);
    expect(wheelAfterCanvasHandoff.defaultPrevented).toBe(true);
  });
});
