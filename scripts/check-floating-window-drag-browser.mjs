/* global document, window, requestAnimationFrame, PointerEvent, Event, getComputedStyle */
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL, URL } from 'node:url';
import solid from 'vite-plugin-solid';
import { chromium, webkit } from 'playwright';

const root = resolve(import.meta.dirname, '..');
const require = createRequire(new URL('../packages/core/package.json', import.meta.url));
const { createServer } = await import(pathToFileURL(require.resolve('vite')).href);
const fixture = await mkdtemp(resolve(root, 'packages/core/.window-drag-test-'));
let server;
try {
  await writeFile(resolve(fixture, 'index.html'), '<!doctype html><div id="root"></div><script type="module" src="./main.tsx"></script>');
  await writeFile(resolve(fixture, 'main.tsx'), [
    "import { render } from 'solid-js/web';",
    "import { FloeProvider } from '../dist/app.js';",
    "import { FloatingWindow } from '../dist/ui.js';",
    "import '../dist/styles.css';",
    "import { createSignal } from 'solid-js';",
    "const [open, setOpen] = createSignal(true); window.setWindowOpen = setOpen; window.exits = 0;",
    "render(() => <FloeProvider><FloatingWindow open={open()} title='Drag acceptance' onOpenChange={setOpen} onExitComplete={() => window.exits++} defaultPosition={{x:180,y:140}} defaultSize={{width:420,height:300}} viewportInsets={{top:48,right:20,bottom:24,left:16}}><textarea aria-label='Draft' /></FloatingWindow></FloeProvider>,document.getElementById('root'));",
  ].join(' '));
  server = await createServer({ configFile: false, root: resolve(root, 'packages/core'), plugins: [solid()],
    optimizeDeps: { entries: [resolve(fixture, 'index.html')] }, server: { host: '127.0.0.1', port: 0 } });
  await server.listen();
  // Static generated fixtures must not reload during frame or focus measurements.
  await server.watcher.close();
  for (const engine of [chromium, webkit]) {
    const browser = await engine.launch(engine === chromium && process.env.FLOE_CHROMIUM_EXECUTABLE ? { executablePath: process.env.FLOE_CHROMIUM_EXECUTABLE } : {});
    try {
      const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      const panel = page.locator('[data-floe-geometry-surface="floating-window"]');
      const titlebar = panel.locator('[data-floe-floating-window-titlebar]');
      const maximize = panel.locator('[data-floe-floating-window-control="maximize"]');
      const settle = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const reset = async () => {
        await page.goto(server.resolvedUrls.local[0] + fixture.split('/').pop() + '/');
        await panel.waitFor();
        await panel.locator('[data-floe-floating-window-surface]').evaluate(el => { el.style.borderRadius = '20px'; el.style.overflow = 'hidden'; });
        await page.waitForTimeout(220);
        await panel.evaluate(async el => { await Promise.all(el.getAnimations({ subtree: true }).map(animation => animation.finished.catch(() => undefined))); });
      };
      const within = async () => {
        await page.waitForFunction(() => {
          const rect = document.querySelector('[data-floe-geometry-surface="floating-window"]').getBoundingClientRect();
          return rect.left >= 15.5 && rect.top >= 47.5 && rect.right <= window.innerWidth - 19.5 && rect.bottom <= window.innerHeight - 23.5;
        });
      };
      await reset();
      await page.evaluate(() => window.setWindowOpen(false));
      await panel.waitFor({ state: 'detached' });
      const motion = await page.evaluate(async () => {
        const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
        window.setWindowOpen(true);
        await frame();
        const root = document.querySelector('[data-floe-geometry-surface="floating-window"]');
        const surface = root.firstElementChild;
        const draft = surface.querySelector('textarea');
        draft.value = 'Retained during reversal';
        const transitions = root.getAnimations({ subtree: true });
        const sample = (time) => {
          for (const animation of transitions) animation.currentTime = time;
          const body = draft.getBoundingClientRect();
          return { x: body.x, y: body.y, w: body.width, edge: parseFloat(getComputedStyle(root, '::before').left),
            opacity: Number(getComputedStyle(root).opacity), clip: getComputedStyle(surface).clipPath };
        };
        const first = sample(0);
        const middle = sample(50);
        const late = sample(100);
        window.setWindowOpen(false);
        const inert = root.inert;
        await frame();
        const retained = root.isConnected;
        window.setWindowOpen(true);
        await frame();
        return { first, middle, late, inert, retained, exits: window.exits,
          resumed: !root.inert && root.isConnected && draft.value === 'Retained during reversal' };
      });
      assert.ok(motion.inert && motion.retained && motion.resumed, JSON.stringify(motion));
      assert.equal(motion.exits, 1);
      assert.ok(motion.first.edge > motion.middle.edge && motion.middle.edge > motion.late.edge, JSON.stringify(motion));
      assert.ok(Math.abs(motion.middle.opacity - .5) < .04 && Math.abs(motion.late.opacity - .82) < .04);
      assert.notEqual(motion.first.clip, motion.middle.clip);
      for (const key of ['x', 'y', 'w']) assert.equal(motion.first[key], motion.late[key]);
      console.log(engine.name() + ': window reveal', motion);
      for (const direction of ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw']) {
        await reset();
        const handle = panel.locator('[data-floe-floating-window-resize-handle="' + direction + '"]');
        assert(await handle.evaluate(el => {
          const rect = el.getBoundingClientRect();
          return document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2) === el;
        }), direction + ': rounded panel must not clip the resize hit target');
        const bodyStyle = await page.evaluate(() => {
          document.body.style.cursor = 'crosshair';
          document.body.style.userSelect = 'text';
          return document.body.style.cssText;
        });
        const before = await panel.boundingBox();
        const hit = await handle.boundingBox();
        const dx = direction.includes('e') ? 40 : direction.includes('w') ? -40 : 0;
        const dy = direction.includes('s') ? 30 : direction.includes('n') ? -30 : 0;
        await page.mouse.move(hit.x + hit.width / 2, hit.y + hit.height / 2);
        await page.mouse.down();
        assert.equal(await page.evaluate(() => document.body.style.cssText), bodyStyle, 'resize must not invalidate inherited document styles');
        const cursor = await handle.evaluate(el => getComputedStyle(el).cursor);
        assert.deepEqual(await page.evaluate(() => {
          const style = getComputedStyle(document.elementFromPoint(8, 8));
          return [style.cursor, style.userSelect || style.webkitUserSelect];
        }), [cursor, 'none'], direction + ': resize cursor survives leaving the handle');
        await page.mouse.move(hit.x + hit.width / 2 + dx, hit.y + hit.height / 2 + dy);
        await page.mouse.up();
        await settle();
        assert.equal(await page.evaluate(() => getComputedStyle(document.elementFromPoint(8, 8)).cursor), 'crosshair');
        const after = await panel.boundingBox();
        assert.equal(after.width, before.width + Math.abs(dx), direction + ': horizontal resize follows pointer');
        assert.equal(after.height, before.height + Math.abs(dy), direction + ': vertical resize follows pointer');
        assert.equal(await page.locator('html').getAttribute('data-floe-hot-interaction'), null);
      }
      for (const reason of ['pointercancel', 'lostpointercapture', 'blur', 'close']) {
        await reset();
        const handle = panel.locator('[data-floe-floating-window-resize-handle="e"]');
        const hit = await handle.boundingBox();
        await page.mouse.move(hit.x + hit.width / 2, hit.y + hit.height / 2);
        await page.mouse.down();
        await page.mouse.move(10, 10);
        await settle();
        assert.equal(await page.evaluate(() => getComputedStyle(document.elementFromPoint(10, 10)).cursor), 'ew-resize');
        await handle.evaluate((el, reason) => {
          if (reason === 'blur') window.dispatchEvent(new Event('blur'));
          else if (reason === 'close') window.setWindowOpen(false);
          else el.dispatchEvent(new PointerEvent(reason, { bubbles: true, pointerId: 1 }));
        }, reason);
        assert.equal(await page.locator('html').getAttribute('data-floe-hot-interaction'), null, reason);
        assert.notEqual(await page.evaluate(() => getComputedStyle(document.elementFromPoint(10, 10)).cursor), 'ew-resize', reason);
        await page.mouse.up();
      }
      for (const target of [{ x: -600, y: -600 }, { x: 1800, y: 1400 }]) {
        await reset();
        await page.mouse.move(260, 156);
        await page.mouse.down();
        await page.mouse.move(target.x, target.y);
        await settle();
        const held = await panel.boundingBox();
        assert(held);
        assert(target.x < 0 ? held.x < 16 : held.x + held.width > 1180, 'drag can cross the horizontal safe edge');
        assert(target.y < 0 ? held.y < 48 : held.y + held.height > 776, 'drag can cross the vertical safe edge');
        assert(Math.min(held.x + held.width, 1180) - Math.max(held.x, 16) >= 160, 'titlebar stays horizontally reachable');
        const header = await titlebar.boundingBox();
        assert(Math.min(header.y + header.height, 776) - Math.max(header.y, 48) >= 23, 'titlebar stays vertically reachable');
        assert(Math.abs(held.x - 180) < Math.abs(target.x - 260), 'overscroll resists pointer movement');
        // Observe release in the browser. A test-runner round trip can outlive
        // the 180 ms animation on a busy WebKit worker. Retain its identity and
        // reject cancellation rather than requiring it to still be running.
        await panel.evaluate(el => {
          window.returnAnimationEvidence = new Promise(resolve => {
            document.addEventListener('pointerup', () => {
              const animation = el.getAnimations().find(value => value.playState === 'running');
              if (!animation) { resolve({ started: false }); return; }
              const completed = animation.finished.then(() => true, () => false);
              requestAnimationFrame(() => requestAnimationFrame(async () => {
                const afterCommit = animation.playState;
                resolve({ started: true, afterCommit, completed: await completed });
              }));
            }, { capture: true, once: true });
          });
        });
        await page.mouse.up();
        const recovery = await page.evaluate(() => window.returnAnimationEvidence);
        assert.equal(recovery.started, true, 'release starts the return animation');
        assert(['running', 'finished'].includes(recovery.afterCommit), 'return animation survives the reactive geometry commit');
        assert.equal(recovery.completed, true, 'return animation finishes without cancellation');
        await within();
      }
      await reset();
      const draft = page.getByRole('textbox', { name: 'Draft' });
      await draft.fill('Retained draft');
      await draft.evaluate(el => { window.retainedDraft = el; });
      await maximize.click();
      const maximized = await panel.boundingBox();
      await page.mouse.click(598, 64);
      assert.deepEqual(await panel.boundingBox(), maximized, 'plain titlebar click keeps maximization');
      await page.mouse.move(598, 64);
      await page.mouse.down();
      await page.mouse.move(599, 65);
      await settle();
      assert.deepEqual(await panel.boundingBox(), maximized, 'pointer tremor keeps maximization');
      await page.mouse.move(638, 144);
      await settle();
      const restored = await panel.boundingBox();
      await settle();
      assert.deepEqual(await panel.boundingBox(), restored, 'deferred rendering must not overwrite pointer geometry');
      assert.equal(restored.width, 420);
      assert.equal(restored.height, 300);
      assert(Math.abs(restored.x - 428) < 1 && Math.abs(restored.y - 128) < 1, 'restored header follows the original grab point');
      await page.mouse.move(658, 164);
      await settle();
      const moved = await panel.boundingBox();
      assert(Math.abs(moved.x - restored.x - 20) < 1 && Math.abs(moved.y - restored.y - 20) < 1);
      await page.mouse.up();
      await within();
      assert(await draft.evaluate(el => el === window.retainedDraft && el.value === 'Retained draft'));
      await maximize.click();
      await maximize.click();
      assert.deepEqual(await panel.boundingBox(), moved, 'subsequent maximize restores the dragged position');
      await titlebar.dblclick({ position: { x: 80, y: 16 } });
      assert.equal((await panel.boundingBox()).width, 1164, 'double-click still maximizes');
      await titlebar.dblclick({ position: { x: 80, y: 16 } });
      assert.deepEqual(await panel.boundingBox(), moved, 'double-click still restores');
      for (const reason of ['pointercancel', 'lostpointercapture', 'blur']) {
        console.log(engine.name() + ': checking ' + reason);
        await reset();
        await page.mouse.move(260, 156);
        await page.mouse.down();
        await page.mouse.move(-600, -600);
        await settle();
        await titlebar.evaluate((el, reason) => {
          if (reason === 'blur') window.dispatchEvent(new Event('blur'));
          else el.dispatchEvent(new PointerEvent(reason, { bubbles: true, pointerId: 1, clientX: -600, clientY: -600 }));
        }, reason);
        await within();
        assert.equal(await page.locator('html').getAttribute('data-floe-hot-interaction'), null);
        await page.mouse.up();
      }
      await reset();
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.mouse.move(260, 156);
      await page.mouse.down();
      await page.mouse.move(1800, 1400);
      await page.setViewportSize({ width: 900, height: 650 });
      await settle();
      await page.mouse.up();
      await within();
      assert.equal(await panel.evaluate(el => el.getAnimations().length), 0, 'reduced motion settles immediately');
      assert.deepEqual(errors, []);
      await page.close();
      console.log(engine.name() + ': resistance, reachable header, release recovery, drag restore, retained content and reduced motion passed');
    } finally { await browser.close(); }
  }
} finally {
  await server?.close();
  await rm(fixture, { recursive: true, force: true });
}
