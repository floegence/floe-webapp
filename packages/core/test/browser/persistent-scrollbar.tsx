import { createSignal } from 'solid-js';
import { OverlayScrollbars, PersistentHorizontalScrollbar } from '../../src/components/ui';
import { render } from 'solid-js/web';
import '../../src/styles/globals.css';

function Fixture() {
  const standalone = location.search === '?standalone';
  const [wide, setWide] = createSignal(true);
  const [scaled, setScaled] = createSignal(false);
  const [viewport, setViewport] = createSignal<HTMLDivElement>();
  return (
    <>
      <button onClick={() => setWide(!wide())}>Toggle content width</button>
      <button onClick={() => setScaled(!scaled())}>Toggle scale</button>
      <div
        style={{
          width: '480px',
          transform: scaled() ? 'scale(0.65)' : undefined,
          'transform-origin': 'top left',
        }}
      >
        <div
          id="viewport"
          class="border-2 p-2 rounded-lg"
          ref={setViewport}
          style={{ height: '240px', overflow: 'auto' }}
        >
          {!standalone && (
            <OverlayScrollbars
              viewport={viewport()}
              horizontalLabel="Scroll content horizontally"
              verticalLabel="Scroll content vertically"
            />
          )}
          <div style={{ width: wide() ? '1800px' : '100%', height: '900px' }}>
            Long selectable content
          </div>
        </div>
        {standalone && (
          <PersistentHorizontalScrollbar
            viewport={viewport()}
            aria-label="Scroll content horizontally"
          />
        )}
      </div>
    </>
  );
}
render(() => <Fixture />, document.getElementById('root')!);
