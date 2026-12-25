// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { createSignal } from 'solid-js';
import { render } from 'solid-js/web';
import { FileItemIcon } from '../src/components/file-browser/FileIcons';

describe('live file artwork', () => {
  it('updates the gradient references when the size and open state change', () => {
    const host = document.createElement('div');
    const [size, setSize] = createSignal(16);
    const [open, setOpen] = createSignal(false);
    const dispose = render(() => <>
      <FileItemIcon item={{ type: 'file', name: 'data.json' }} size={size()} />
      <FileItemIcon item={{ type: 'folder', name: 'assets' }} size={size()} open={open()} />
    </>, host);
    try {
      for (const [width, expanded] of [[16, true], [40, false], [20, false], [24, true]] as const) {
        setSize(width);
        setOpen(expanded);
        expect(host.querySelectorAll('svg')).toHaveLength(2);
        expect(!!host.querySelector('svg:first-child defs')).toBe(width > 20);
        expect(host.querySelector('svg:last-child')?.hasAttribute('data-file-icon-open')).toBe(expanded);
        for (const svg of host.querySelectorAll('svg')) {
          const ids = [...svg.querySelectorAll('linearGradient')].map(g => g.id);
          const refs = [...svg.innerHTML.matchAll(/url\(#([^)]+)\)/g)].map(m => m[1]);
          expect(ids.sort()).toEqual([...new Set(refs)].sort());
        }
      }
    } finally { dispose(); }
  });
});
