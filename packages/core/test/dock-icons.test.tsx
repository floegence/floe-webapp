// @vitest-environment jsdom
import { createSignal } from 'solid-js';
import { render } from 'solid-js/web';
import { expect, it } from 'vitest';
import {
  DockFolder,
  DockCpu,
  DockTerminal,
  DockGlobe,
  DockLayoutDashboard,
  DockLayers,
  DockText,
  DockRegion,
  DockMessageSquare,
  DockDocument,
  DockProjects,
  DockAutomation,
  DockContainers,
} from '../src/components/icons';

it('keeps paint references local to each mounted Dock, overflow and header instance', () => {
  const host = document.createElement('div');
  const [size, setSize] = createSignal(42);
  const group = [
    DockFolder,
    DockCpu,
    DockTerminal,
    DockGlobe,
    DockLayoutDashboard,
    DockLayers,
    DockText,
    DockRegion,
    DockMessageSquare,
    DockDocument,
    DockProjects,
    DockAutomation,
    DockContainers,
  ];
  const dispose = render(
    () => [...group, ...group].map((Icon) => <Icon size={size()} class="slot" />),
    host
  );
  try {
    const nodes = [...host.querySelectorAll<SVGSVGElement>('svg.slot')];
    const ids = [...host.querySelectorAll('[id]')].map((node) => node.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(nodes).toHaveLength(group.length * 2);
    setSize(36);
    for (const svg of nodes) {
      expect(svg.getAttribute('width')).toBe('36');
      expect(svg.getAttribute('aria-hidden')).toBe('true');
      expect(svg.querySelector('[data-floe-dock-surface]')?.getAttribute('rx')).toBe('12');
      const references = [...svg.innerHTML.matchAll(/url\(#([^)]+)\)/g)];
      expect(references.length).toBeGreaterThan(0);
      for (const [, id] of references) expect(svg.getElementById(id)).toBeTruthy();
    }
  } finally {
    dispose();
  }
});

it('leaves the compact slot free of surface paint and keeps the original glyph', () => {
  const host = document.createElement('div');
  const dispose = render(() => <DockProjects size={14} compact />, host);
  try {
    expect(host.querySelector('[data-floe-dock-base]')).toBeNull();
    expect(host.querySelector('svg')?.getAttribute('viewBox')).toBe('5 5 38 38');
    expect(host.querySelector('[data-floe-dock-glyph] path')).toBeTruthy();
  } finally {
    dispose();
  }
});
