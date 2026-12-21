// @vitest-environment jsdom

import { createEffect, createSignal, onCleanup, onMount } from 'solid-js';
import { render } from 'solid-js/web';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { WorkbenchCanvas } from '../src/components/workbench/WorkbenchCanvas';
import type {
  WorkbenchWidgetDefinition,
  WorkbenchWidgetSurfaceMetrics,
} from '../src/components/workbench/types';

const observedProjectedMetrics: WorkbenchWidgetSurfaceMetrics[] = [];
const bodyMounts = new Map<string, number>();
const bodyCleanups = new Map<string, number>();

function dispatchPointerEvent(
  type: string,
  target: EventTarget,
  options: {
    pointerId?: number;
    clientX?: number;
    clientY?: number;
    buttons?: number;
    button?: number;
  } = {}
): void {
  const EventCtor = typeof PointerEvent === 'function' ? PointerEvent : MouseEvent;
  const event = new EventCtor(type, {
    bubbles: true,
    button: options.button ?? 0,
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

const widgetDefinitions: readonly WorkbenchWidgetDefinition[] = [
  {
    type: 'custom.canvas',
    label: 'Canvas',
    icon: () => null,
    body: () => <div data-testid="canvas-body">Canvas body</div>,
    defaultTitle: 'Canvas',
    defaultSize: { width: 320, height: 220 },
  },
  {
    type: 'custom.preview',
    label: 'Preview',
    icon: () => null,
    body: (props) => {
      onMount(() => {
        bodyMounts.set(props.widgetId, (bodyMounts.get(props.widgetId) ?? 0) + 1);
      });
      onCleanup(() => {
        bodyCleanups.set(props.widgetId, (bodyCleanups.get(props.widgetId) ?? 0) + 1);
      });
      createEffect(() => {
        if (props.surfaceMetrics) {
          const metrics = props.surfaceMetrics();
          if (metrics) {
            observedProjectedMetrics.push(metrics);
          }
        }
      });
      return <div data-testid="projected-body">Projected body</div>;
    },
    defaultTitle: 'Preview',
    defaultSize: { width: 400, height: 260 },
    renderMode: 'projected_surface',
  },
];

const visibilityWidgetDefinitions: readonly WorkbenchWidgetDefinition[] = [
  'custom.filtered',
  'custom.visible',
  'custom.default-visible',
].map((type) => ({
  type,
  label: type,
  icon: () => null,
  body: () => <div>{type}</div>,
  defaultTitle: type,
  defaultSize: { width: 320, height: 220 },
  renderMode: 'projected_surface' as const,
}));

function readWidgetIds(host: ParentNode, selector = '[data-floe-workbench-widget-id]'): string[] {
  return Array.from(host.querySelectorAll<HTMLElement>(selector))
    .map((element) => element.dataset.floeWorkbenchWidgetId ?? '')
    .filter(Boolean)
    .sort();
}

function mockCanvasRect(canvas: HTMLElement): void {
  Object.defineProperty(canvas, 'getBoundingClientRect', {
    configurable: true,
    value: () => ({
      left: 0,
      top: 0,
      right: 1200,
      bottom: 800,
      width: 1200,
      height: 800,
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
    clientX: 600,
    clientY: 400,
    deltaY,
  });
  target.dispatchEvent(event);
  return event;
}

describe('Workbench projected surfaces', () => {
  afterEach(() => {
    observedProjectedMetrics.length = 0;
    bodyMounts.clear();
    bodyCleanups.clear();
    vi.useRealTimers();
    document.body.innerHTML = '';
  });

  it('keeps projected widget filtering independent from the layout lock', async () => {
    const host = document.createElement('div');
    document.body.appendChild(host);

    const dispose = render(() => {
      const [locked, setLocked] = createSignal(true);

      return (
        <>
          <button
            type="button"
            data-testid="toggle-lock"
            onClick={() => setLocked((value) => !value)}
          >
            Toggle lock
          </button>
          <WorkbenchCanvas
            widgetDefinitions={visibilityWidgetDefinitions}
            widgets={[
              {
                id: 'widget-filtered',
                type: 'custom.filtered',
                title: 'Filtered',
                x: 20,
                y: 30,
                width: 320,
                height: 220,
                z_index: 1,
                created_at_unix_ms: 1,
              },
              {
                id: 'widget-visible',
                type: 'custom.visible',
                title: 'Visible',
                x: 380,
                y: 30,
                width: 320,
                height: 220,
                z_index: 2,
                created_at_unix_ms: 2,
              },
              {
                id: 'widget-default-visible',
                type: 'custom.default-visible',
                title: 'Default visible',
                x: 740,
                y: 30,
                width: 320,
                height: 220,
                z_index: 3,
                created_at_unix_ms: 3,
              },
            ]}
            viewport={{ x: 0, y: 0, scale: 1 }}
            canvasFrameSize={{ width: 1200, height: 800 }}
            selectedWidgetId={null}
            visualFrontOwnerId={null}
            locked={locked()}
            filters={{
              'custom.filtered': false,
              'custom.visible': true,
            }}
            setCanvasFrameRef={() => {}}
            onViewportCommit={vi.fn()}
            onCanvasContextMenu={vi.fn()}
            onSelectWidget={vi.fn()}
            onWidgetContextMenu={vi.fn()}
            onClaimVisualFrontOwner={vi.fn()}
            onCommitFront={vi.fn()}
            onCommitMove={vi.fn()}
            onCommitResize={vi.fn()}
            onRequestOverview={vi.fn()}
            onRequestFit={vi.fn()}
            onRequestDelete={vi.fn()}
          />
        </>
      );
    }, host);

    const toggleLock = host.querySelector('[data-testid="toggle-lock"]') as HTMLButtonElement;
    const assertVisibility = () => {
      expect(readWidgetIds(host, '.is-filtered-out[data-floe-workbench-widget-id]')).toEqual([
        'widget-filtered',
      ]);
      expect(
        readWidgetIds(host).filter(
          (id) =>
            !host
              .querySelector(`[data-floe-workbench-widget-id="${id}"]`)
              ?.classList.contains('is-filtered-out')
        )
      ).toEqual(['widget-default-visible', 'widget-visible']);
    };

    await Promise.resolve();
    assertVisibility();

    toggleLock.click();
    await Promise.resolve();
    assertVisibility();

    toggleLock.click();
    await Promise.resolve();
    assertVisibility();

    dispose();
  });

  it('renders exactly one placement preview in projected and world modes', async () => {
    const cases = [
      {
        name: 'projected',
        widgets: [
          {
            id: 'widget-preview',
            type: 'custom.preview',
            title: 'Preview',
            x: 20,
            y: 30,
            width: 400,
            height: 260,
            z_index: 1,
            created_at_unix_ms: 1,
          },
        ],
        transform: 'translate3d(130px, 95px, 0)',
        width: '600px',
        height: '390px',
      },
      {
        name: 'world',
        widgets: [
          {
            id: 'widget-canvas',
            type: 'custom.canvas',
            title: 'Canvas',
            x: 20,
            y: 30,
            width: 320,
            height: 220,
            z_index: 1,
            created_at_unix_ms: 1,
          },
        ],
        transform: 'translate3d(20px, 30px, 0)',
        width: '400px',
        height: '260px',
      },
    ] as const;

    for (const testCase of cases) {
      const host = document.createElement('div');
      document.body.appendChild(host);
      const dispose = render(
        () => (
          <WorkbenchCanvas
            widgetDefinitions={widgetDefinitions}
            widgets={testCase.widgets}
            placementPreview={{
              kind: 'widget',
              label: 'Preview',
              x: 20,
              y: 30,
              width: 400,
              height: 260,
              dropAllowed: true,
            }}
            viewport={{ x: 100, y: 50, scale: 1.5 }}
            canvasFrameSize={{ width: 1200, height: 800 }}
            selectedWidgetId={null}
            visualFrontOwnerId={null}
            locked={false}
            filters={{}}
            setCanvasFrameRef={() => {}}
            onViewportCommit={vi.fn()}
            onCanvasContextMenu={vi.fn()}
            onSelectWidget={vi.fn()}
            onWidgetContextMenu={vi.fn()}
            onClaimVisualFrontOwner={vi.fn()}
            onCommitFront={vi.fn()}
            onCommitMove={vi.fn()}
            onCommitResize={vi.fn()}
            onRequestOverview={vi.fn()}
            onRequestFit={vi.fn()}
            onRequestDelete={vi.fn()}
          />
        ),
        host
      );

      await Promise.resolve();
      const previews = host.querySelectorAll<HTMLElement>('.workbench-placement-preview');
      expect(previews, testCase.name).toHaveLength(1);
      expect(previews[0]?.style.transform).toBe(testCase.transform);
      expect(previews[0]?.style.width).toBe(testCase.width);
      expect(previews[0]?.style.height).toBe(testCase.height);

      dispose();
      host.remove();
    }
  });

  it('keeps wheel zoom disabled while locked and enabled after unlocking', async () => {
    vi.useFakeTimers();
    const host = document.createElement('div');
    document.body.appendChild(host);
    let readViewport = () => ({ x: 0, y: 0, scale: 1 });

    const dispose = render(() => {
      const [locked, setLocked] = createSignal(true);
      const [viewport, setViewport] = createSignal({ x: 0, y: 0, scale: 1 });
      readViewport = viewport;

      return (
        <>
          <button type="button" data-testid="unlock" onClick={() => setLocked(false)}>
            Unlock
          </button>
          <WorkbenchCanvas
            widgetDefinitions={[]}
            widgets={[]}
            viewport={viewport()}
            canvasFrameSize={{ width: 1200, height: 800 }}
            selectedWidgetId={null}
            visualFrontOwnerId={null}
            locked={locked()}
            filters={{}}
            setCanvasFrameRef={() => {}}
            onViewportCommit={setViewport}
            onCanvasContextMenu={vi.fn()}
            onSelectWidget={vi.fn()}
            onWidgetContextMenu={vi.fn()}
            onClaimVisualFrontOwner={vi.fn()}
            onCommitFront={vi.fn()}
            onCommitMove={vi.fn()}
            onCommitResize={vi.fn()}
            onRequestOverview={vi.fn()}
            onRequestFit={vi.fn()}
            onRequestDelete={vi.fn()}
          />
        </>
      );
    }, host);

    const canvas = host.querySelector('.floe-infinite-canvas') as HTMLElement;
    mockCanvasRect(canvas);

    const lockedWheel = dispatchWheel(canvas, -120);
    vi.advanceTimersByTime(100);
    await Promise.resolve();
    expect(lockedWheel.defaultPrevented).toBe(false);
    expect(readViewport().scale).toBe(1);

    (host.querySelector('[data-testid="unlock"]') as HTMLButtonElement).click();
    await Promise.resolve();

    const unlockedWheel = dispatchWheel(canvas, -120);
    vi.advanceTimersByTime(100);
    await Promise.resolve();
    expect(unlockedWheel.defaultPrevented).toBe(true);
    expect(readViewport().scale).toBeGreaterThan(1);

    dispose();
  });

  it('renders projected widgets outside the scaled viewport while preserving projected metrics', async () => {
    const host = document.createElement('div');
    document.body.appendChild(host);

    const dispose = render(
      () => (
        <WorkbenchCanvas
          widgetDefinitions={widgetDefinitions}
          widgets={[
            {
              id: 'widget-canvas',
              type: 'custom.canvas',
              title: 'Canvas',
              x: 40,
              y: 20,
              width: 320,
              height: 220,
              z_index: 1,
              created_at_unix_ms: 1,
            },
            {
              id: 'widget-preview',
              type: 'custom.preview',
              title: 'Preview',
              x: 20,
              y: 30,
              width: 400,
              height: 260,
              z_index: 2,
              created_at_unix_ms: 2,
            },
          ]}
          viewport={{ x: 100, y: 50, scale: 1.5 }}
          canvasFrameSize={{ width: 1200, height: 800 }}
          selectedWidgetId="widget-preview"
          visualFrontOwnerId={null}
          locked={false}
          filters={{
            'custom.canvas': true,
            'custom.preview': true,
          }}
          setCanvasFrameRef={() => {}}
          onViewportCommit={vi.fn()}
          onCanvasContextMenu={vi.fn()}
          onSelectWidget={vi.fn()}
          onWidgetContextMenu={vi.fn()}
          onClaimVisualFrontOwner={vi.fn()}
          onCommitFront={vi.fn()}
          onCommitMove={vi.fn()}
          onCommitResize={vi.fn()}
          onRequestDelete={vi.fn()}
        />
      ),
      host
    );

    await Promise.resolve();

    const viewport = host.querySelector('.floe-infinite-canvas__viewport') as HTMLElement | null;
    const projectedLayer = host.querySelector(
      '.workbench-canvas__projected-layer'
    ) as HTMLElement | null;
    const projectedWidget = host.querySelector(
      '[data-floe-workbench-widget-id="widget-preview"]'
    ) as HTMLElement | null;
    const canvasWidget = host.querySelector(
      '[data-floe-workbench-widget-id="widget-canvas"]'
    ) as HTMLElement | null;

    expect(viewport).toBeTruthy();
    expect(projectedLayer).toBeTruthy();
    expect(projectedWidget).toBeTruthy();
    expect(canvasWidget).toBeTruthy();

    expect(viewport?.contains(canvasWidget!)).toBe(true);
    expect(viewport?.contains(projectedWidget!)).toBe(false);
    expect(projectedLayer?.contains(projectedWidget!)).toBe(true);

    expect(projectedWidget?.dataset.floeWorkbenchRenderMode).toBe('projected_surface');
    expect(projectedWidget?.style.left).toBe('');
    expect(projectedWidget?.style.top).toBe('');
    expect(projectedWidget?.style.transform).toBe('translate(130px, 95px) scale(1.5)');

    expect(observedProjectedMetrics.at(-1)).toEqual({
      ready: true,
      rect: {
        widgetId: 'widget-preview',
        worldX: 20,
        worldY: 30,
        worldWidth: 400,
        worldHeight: 260,
        screenX: 130,
        screenY: 95,
        screenWidth: 600,
        screenHeight: 390,
        viewportScale: 1.5,
      },
    });

    dispose();
  });

  it('keeps projected widget bodies mounted while viewport updates only change projected geometry', async () => {
    const host = document.createElement('div');
    document.body.appendChild(host);

    const dispose = render(() => {
      const [viewport, setViewport] = createSignal({ x: 100, y: 50, scale: 1.2 });

      return (
        <>
          <button
            type="button"
            data-testid="shift-viewport"
            onClick={() =>
              setViewport((current) => ({ ...current, x: current.x + 80, y: current.y + 40 }))
            }
          >
            Shift viewport
          </button>
          <button
            type="button"
            data-testid="zoom-viewport"
            onClick={() => setViewport((current) => ({ ...current, scale: 1.7 }))}
          >
            Zoom viewport
          </button>
          <WorkbenchCanvas
            widgetDefinitions={widgetDefinitions}
            widgets={[
              {
                id: 'widget-preview',
                type: 'custom.preview',
                title: 'Preview',
                x: 20,
                y: 30,
                width: 400,
                height: 260,
                z_index: 2,
                created_at_unix_ms: 2,
              },
            ]}
            viewport={viewport()}
            canvasFrameSize={{ width: 1200, height: 800 }}
            selectedWidgetId="widget-preview"
            visualFrontOwnerId={null}
            locked={false}
            filters={{
              'custom.canvas': true,
              'custom.preview': true,
            }}
            setCanvasFrameRef={() => {}}
            onViewportCommit={setViewport}
            onCanvasContextMenu={vi.fn()}
            onSelectWidget={vi.fn()}
            onWidgetContextMenu={vi.fn()}
            onClaimVisualFrontOwner={vi.fn()}
            onCommitFront={vi.fn()}
            onCommitMove={vi.fn()}
            onCommitResize={vi.fn()}
            onRequestOverview={vi.fn()}
            onRequestFit={vi.fn()}
            onRequestDelete={vi.fn()}
          />
        </>
      );
    }, host);

    await Promise.resolve();

    expect(bodyMounts.get('widget-preview')).toBe(1);
    expect(bodyCleanups.get('widget-preview') ?? 0).toBe(0);

    const button = host.querySelector('[data-testid="shift-viewport"]') as HTMLButtonElement | null;
    expect(button).toBeTruthy();
    button!.click();
    await Promise.resolve();

    expect(bodyMounts.get('widget-preview')).toBe(1);
    expect(bodyCleanups.get('widget-preview') ?? 0).toBe(0);
    expect(observedProjectedMetrics.at(-1)).toMatchObject({
      rect: {
        screenX: 204,
        screenY: 126,
      },
    });
    const projectedWidget = host.querySelector(
      '[data-floe-workbench-widget-id="widget-preview"]'
    ) as HTMLElement | null;
    expect(projectedWidget?.style.transform).toBe('translate(204px, 126px) scale(1.2)');

    const zoomButton = host.querySelector(
      '[data-testid="zoom-viewport"]'
    ) as HTMLButtonElement | null;
    expect(zoomButton).toBeTruthy();
    zoomButton!.click();
    await Promise.resolve();

    expect(bodyMounts.get('widget-preview')).toBe(1);
    expect(bodyCleanups.get('widget-preview') ?? 0).toBe(0);
    expect(projectedWidget?.style.transform).toBe('translate(214px, 141px) scale(1.7)');
    expect(observedProjectedMetrics.at(-1)).toMatchObject({
      rect: {
        screenX: 214,
        screenY: 141,
        screenWidth: 680,
        screenHeight: 442,
        viewportScale: 1.7,
      },
    });

    dispose();
  });

  it('keeps sibling projected widget bodies mounted while dragging one projected widget shell', async () => {
    const host = document.createElement('div');
    document.body.appendChild(host);

    const dispose = render(
      () => (
        <WorkbenchCanvas
          widgetDefinitions={widgetDefinitions}
          widgets={[
            {
              id: 'widget-preview-a',
              type: 'custom.preview',
              title: 'Preview A',
              x: 20,
              y: 30,
              width: 400,
              height: 260,
              z_index: 2,
              created_at_unix_ms: 2,
            },
            {
              id: 'widget-preview-b',
              type: 'custom.preview',
              title: 'Preview B',
              x: 480,
              y: 60,
              width: 400,
              height: 260,
              z_index: 3,
              created_at_unix_ms: 3,
            },
          ]}
          viewport={{ x: 100, y: 50, scale: 1.5 }}
          canvasFrameSize={{ width: 1200, height: 800 }}
          selectedWidgetId="widget-preview-a"
          visualFrontOwnerId={null}
          locked={false}
          filters={{
            'custom.canvas': true,
            'custom.preview': true,
          }}
          setCanvasFrameRef={() => {}}
          onViewportCommit={vi.fn()}
          onCanvasContextMenu={vi.fn()}
          onSelectWidget={vi.fn()}
          onWidgetContextMenu={vi.fn()}
          onClaimVisualFrontOwner={vi.fn()}
          onCommitFront={vi.fn()}
          onCommitMove={vi.fn()}
          onCommitResize={vi.fn()}
          onRequestOverview={vi.fn()}
          onRequestFit={vi.fn()}
          onRequestDelete={vi.fn()}
        />
      ),
      host
    );

    await Promise.resolve();

    expect(bodyMounts.get('widget-preview-a')).toBe(1);
    expect(bodyMounts.get('widget-preview-b')).toBe(1);

    const widgetAHeader = host.querySelector(
      '[data-floe-workbench-widget-id="widget-preview-a"] .workbench-widget__header'
    ) as HTMLElement | null;
    expect(widgetAHeader).toBeTruthy();

    dispatchPointerEvent('pointerdown', widgetAHeader!, {
      pointerId: 21,
      clientX: 10,
      clientY: 10,
      buttons: 1,
    });
    dispatchPointerEvent('pointermove', document, {
      pointerId: 21,
      clientX: 48,
      clientY: 34,
      buttons: 1,
    });
    dispatchPointerEvent('pointerup', document, {
      pointerId: 21,
      clientX: 48,
      clientY: 34,
      buttons: 0,
    });
    await Promise.resolve();

    expect(bodyMounts.get('widget-preview-a')).toBe(1);
    expect(bodyMounts.get('widget-preview-b')).toBe(1);
    expect(bodyCleanups.get('widget-preview-a') ?? 0).toBe(0);
    expect(bodyCleanups.get('widget-preview-b') ?? 0).toBe(0);

    dispose();
  });

  it.each(['settle_sharp_zoom', 'compact_zoom'] as const)('preserves the body while changing projection with %s', async (behavior) => {
    vi.useFakeTimers();

    const host = document.createElement('div');
    document.body.appendChild(host);

    const [scale, setScale] = createSignal(1.5);
    const [offset, setOffset] = createSignal(100);
    const projectionDefinitions: readonly WorkbenchWidgetDefinition[] = [
      widgetDefinitions[0]!,
      {
        ...widgetDefinitions[1]!,
        projectedSurfaceScaleBehavior: behavior,
      },
    ];

    const dispose = render(
      () => (
        <WorkbenchCanvas
          widgetDefinitions={projectionDefinitions}
          widgets={[
            {
              id: 'widget-preview',
              type: 'custom.preview',
              title: 'Preview',
              x: 20,
              y: 30,
              width: 400,
              height: 260,
              z_index: 2,
              created_at_unix_ms: 2,
            },
          ]}
          viewport={{ x: offset(), y: 50, scale: scale() }}
          canvasFrameSize={{ width: 1200, height: 800 }}
          selectedWidgetId="widget-preview"
          visualFrontOwnerId={null}
          locked={false}
          filters={{
            'custom.canvas': true,
            'custom.preview': true,
          }}
          setCanvasFrameRef={() => {}}
          onViewportCommit={vi.fn()}
          onCanvasContextMenu={vi.fn()}
          onSelectWidget={vi.fn()}
          onWidgetContextMenu={vi.fn()}
          onClaimVisualFrontOwner={vi.fn()}
          onCommitFront={vi.fn()}
          onCommitMove={vi.fn()}
          onCommitResize={vi.fn()}
          onRequestOverview={vi.fn()}
          onRequestFit={vi.fn()}
          onRequestDelete={vi.fn()}
        />
      ),
      host
    );

    await Promise.resolve();

    const projectedWidget = host.querySelector(
      '[data-floe-workbench-widget-id="widget-preview"]'
    ) as HTMLElement | null;
    const projectedSurface = projectedWidget?.querySelector(
      '.workbench-widget__surface'
    ) as HTMLElement | null;

    expect(projectedWidget).toBeTruthy();
    expect(projectedSurface).toBeTruthy();
    expect(projectedWidget?.style.transform).toBe('translate(130px, 95px) scale(1.5)');
    expect(projectedWidget?.style.width).toBe('400px');
    expect(projectedWidget?.style.height).toBe('260px');
    expect(bodyMounts.get('widget-preview')).toBe(1);
    expect(bodyCleanups.get('widget-preview') ?? 0).toBe(0);

    vi.advanceTimersByTime(160);
    await Promise.resolve();

    if (behavior === 'settle_sharp_zoom') {
      expect(projectedWidget?.style.transform).toBe('translate(130px, 95px)');
      expect(projectedWidget?.style.width).toBe('600px');
      expect(projectedWidget?.style.height).toBe('390px');
    } else {
      expect(projectedWidget?.style.transform).toBe('translate(130px, 95px) scale(1.5)');
      setScale(0.4);
      await Promise.resolve();
      expect(projectedWidget?.style.transform).toBe('translate(108px, 62px) scale(0.4)');
      expect(projectedWidget?.style.width).toBe('400px');
      vi.advanceTimersByTime(200);
      expect(projectedWidget?.style.transform).toBe('translate(108px, 62px)');
      expect(projectedWidget?.style.width).toBe('160px');
      expect(projectedWidget?.style.height).toBe('104px');
      expect(projectedSurface?.style.width).toBe('400px');
      expect(projectedSurface?.style.height).toBe('260px');
      expect(projectedSurface?.style.transform).toBe('scale(0.4)');
      const body = host.querySelector('[data-testid="projected-body"]');
      setScale(0.5);
      vi.advanceTimersByTime(100);
      setScale(0.6);
      vi.advanceTimersByTime(100);
      expect(projectedWidget?.style.width).toBe('160px');
      expect(projectedSurface?.style.transform).toBe('scale(0.4)');
      expect(projectedWidget?.style.transform).toContain('translate(112px, 68px) scale(');
      vi.advanceTimersByTime(100);
      expect(projectedWidget?.style.width).toBe('240px');
      expect(projectedSurface?.style.transform).toBe('scale(0.6)');
      expect(host.querySelector('[data-testid="projected-body"]')).toBe(body);
      setOffset(1400);
      setScale(0.7);
      vi.advanceTimersByTime(250);
      expect(projectedWidget?.style.width).toBe('240px');
      setOffset(100);
      vi.advanceTimersByTime(200);
      expect(projectedWidget?.style.width).toBe('280px');
      setScale(1);
      vi.advanceTimersByTime(200);
      expect(projectedWidget?.style.transform).toBe('translate(120px, 80px) scale(1)');
    }
    expect(bodyMounts.get('widget-preview')).toBe(1);
    expect(bodyCleanups.get('widget-preview') ?? 0).toBe(0);

    dispose();
    vi.useRealTimers();
  });
});
