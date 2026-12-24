import { createRoot, createSignal, untrack } from 'solid-js';
import { describe, expect, it, vi } from 'vitest';
import { createUIFirstSelection, type UIFirstSelectionPhase } from '../src/utils/uiFirstSelection';

describe('createUIFirstSelection', () => {
  it('commits only the last reusable target before paint and reports both presentations afterwards', () => {
    const frames: FrameRequestCallback[] = [];
    const painted: VoidFunction[] = [];
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => frames.push(callback));
    try {
      createRoot((dispose) => {
        const [value, setValue] = createSignal('home');
        const phases: string[] = [];
        const commit = vi.fn((id: string) => { setValue(id); });
        const selection = createUIFirstSelection({
          committed: value, commit,
          commitBeforePaint: id => id !== 'cold',
          scheduleAfterPaint: callback => painted.push(callback),
          onEvent: e => phases.push(e.phase),
        });
        selection.request('cold');
        selection.request('b');
        selection.request('home');
        frames.splice(0).forEach(frame => frame(0));
        painted.splice(0).forEach(callback => callback());
        expect(commit).not.toHaveBeenCalled();
        selection.request('b');
        selection.request('c');
        expect(untrack(value)).toBe('home');
        frames.splice(0).forEach(frame => frame(0));
        expect(untrack(value)).toBe('c');
        expect(commit).toHaveBeenCalledTimes(1);
        expect(phases.slice(-3)).toEqual(['requested', 'commit_started', 'committed']);
        expect(phases).not.toContain('intent_presented');
        painted.splice(0).forEach(callback => callback());
        expect(phases.slice(-2)).toEqual(['intent_presented', 'content_presented']);
        selection.request('b');
        dispose();
        frames.splice(0).forEach(frame => frame(0));
        expect(commit).toHaveBeenCalledTimes(1);
      });
    } finally { vi.unstubAllGlobals(); }
  });

  it('rejects evicted views and reentrant requests supersede queued commits', () => {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => frames.push(callback));
    try {
      createRoot((dispose) => {
        const [value, setValue] = createSignal('home');
        const live = new Set(['a', 'b', 'c']);
        const commit = vi.fn((id: string) => { setValue(id); });
        const selection = createUIFirstSelection({
          committed: value, commit, commitBeforePaint: id => live.has(id),
          onEvent: event => {
            if (event.value === 'b' && event.phase === 'commit_started') selection.request('c');
          },
        });
        selection.request('a');
        live.delete('a');
        frames.shift()?.(0);
        expect(selection.visual()).toBe('home');
        expect(selection.pending()).toBe(false);
        selection.request('b');
        frames.shift()?.(1);
        frames.shift()?.(2);
        expect(commit.mock.calls.map(args => args[0])).toEqual(['c']);
        dispose();
      });
    } finally { vi.unstubAllGlobals(); }
  });

  it.each(['cancel', 'replace', 'commitNow'])('keeps a newer request from a cancellation callback during %s', action => {
    const scheduled: VoidFunction[] = [];
    createRoot((dispose) => {
      const [committed, setCommitted] = createSignal('home');
      const commits: string[] = [];
      const selection = createUIFirstSelection({
        committed,
        commit: id => { commits.push(id); setCommitted(id); },
        scheduleAfterPaint: callback => scheduled.push(callback),
        onEvent: event => {
          if (event.phase === 'cancelled' && event.value === 'a') selection.request('c');
        },
      });
      selection.request('a');
      if (action === 'cancel') selection.cancel();
      else if (action === 'replace') selection.request('b');
      else selection.commitNow('b');
      expect(selection.visual()).toBe('c');
      expect(selection.pending()).toBe(true);
      while (scheduled.length) scheduled.shift()?.();
      expect(commits).toEqual(['c']);
      expect(selection.pending()).toBe(false);
      dispose();
    });
  });

  it('presents intent before committing and content presentation', () => {
    const scheduled: Array<() => void> = [];
    const phases: UIFirstSelectionPhase[] = [];
    let dispose = () => undefined;

    createRoot((rootDispose) => {
      dispose = rootDispose;
      const [committed, setCommitted] = createSignal('files');
      const selection = createUIFirstSelection({
        committed,
        commit: setCommitted,
        scheduleAfterPaint: (callback) => scheduled.push(callback),
        onEvent: (event) => phases.push(event.phase),
      });

      selection.request('terminal');
      expect(selection.visual()).toBe('terminal');
      expect(selection.committed()).toBe('files');
      expect(selection.pending()).toBe(true);
      expect(phases).toEqual(['requested']);

      scheduled.shift()?.();
      expect(selection.committed()).toBe('terminal');
      expect(phases).toEqual(['requested', 'intent_presented', 'commit_started', 'committed']);

      scheduled.shift()?.();
      expect(selection.pending()).toBe(false);
      expect(phases.at(-1)).toBe('content_presented');
    });

    dispose();
  });

  it('cancels stale requests so only the latest target commits', () => {
    const scheduled: Array<() => void> = [];
    const commits = vi.fn();

    createRoot((dispose) => {
      const [committed, setCommitted] = createSignal('files');
      const selection = createUIFirstSelection({
        committed,
        commit: (value: string) => {
          commits(value);
          setCommitted(value);
        },
        scheduleAfterPaint: (callback) => scheduled.push(callback),
      });

      selection.request('terminal');
      selection.request('monitor');
      expect(selection.visual()).toBe('monitor');
      scheduled.splice(0).forEach((callback) => callback());
      scheduled.splice(0).forEach((callback) => callback());
      expect(commits).toHaveBeenCalledTimes(1);
      expect(commits).toHaveBeenCalledWith('monitor');
      dispose();
    });
  });

  it('supports pointer previews without changing canonical state', () => {
    createRoot((dispose) => {
      const [committed] = createSignal('one');
      const selection = createUIFirstSelection({ committed, commit: vi.fn() });
      selection.preview('two');
      expect(selection.visual()).toBe('two');
      expect(selection.committed()).toBe('one');
      selection.resetPreview();
      expect(selection.visual()).toBe('one');
      dispose();
    });
  });

  it('keeps pending intent when a derived canonical accessor reruns without changing value', () => {
    const scheduled: Array<() => void> = [];
    const phases: UIFirstSelectionPhase[] = [];

    createRoot((dispose) => {
      const [state, setState] = createSignal({ selected: 'files', revision: 0 });
      const selection = createUIFirstSelection({
        committed: () => state().selected,
        commit: (selected: string) => setState((current) => ({ ...current, selected })),
        scheduleAfterPaint: (callback) => scheduled.push(callback),
        onEvent: (event) => phases.push(event.phase),
      });

      selection.request('terminal');
      setState((current) => ({ ...current, revision: current.revision + 1 }));
      expect(selection.visual()).toBe('terminal');
      expect(selection.pending()).toBe(true);
      expect(phases).toEqual(['requested']);

      scheduled.shift()?.();
      scheduled.shift()?.();
      expect(selection.committed()).toBe('terminal');
      expect(selection.pending()).toBe(false);
      dispose();
    });
  });

  it('can defer activation side effects for a value that is already canonical', () => {
    const scheduled: Array<() => void> = [];
    const commit = vi.fn();

    createRoot((dispose) => {
      const [committed] = createSignal('files');
      const selection = createUIFirstSelection({
        committed,
        commit,
        commitEqualRequests: true,
        scheduleAfterPaint: (callback) => scheduled.push(callback),
      });

      selection.request('files');
      expect(selection.pending()).toBe(true);
      expect(commit).not.toHaveBeenCalled();
      scheduled.shift()?.();
      expect(commit).toHaveBeenCalledWith('files', undefined);
      dispose();
    });
  });
});
