/* global window, document, getComputedStyle, requestAnimationFrame */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL, URL } from 'node:url';
import { chromium } from 'playwright';
const require = createRequire(new URL('../packages/core/package.json', import.meta.url));
const { createServer } = await import(pathToFileURL(require.resolve('vite')).href);
const { default: solid } = await import('vite-plugin-solid');
const { default: tailwind } = await import(
  pathToFileURL(require.resolve('@tailwindcss/vite')).href
);
const server = await createServer({
  configFile: false,
  root: fileURLToPath(new URL('../packages/core/', import.meta.url)),
  plugins: [solid(), tailwind()],
  optimizeDeps: { entries: ['test/browser/file-loading.html'] },
  resolve: { dedupe: ['solid-js'] },
  server: { host: '127.0.0.1', port: 0 },
});
await server.listen();
const browser = await chromium.launch();
const paint = (page) =>
  page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  );
try {
  for (const mode of ['list', 'grid'])
    for (const width of [390, 700, 1200]) {
      const page = await browser.newPage({ viewport: { width, height: 700 } });
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(
        `http://127.0.0.1:${server.httpServer.address().port}/test/browser/file-loading.html?mode=${mode}`
      );
      await page.waitForFunction(() => !!window.fileLoading);
      await paint(page);
      const placeholder = page.locator('[data-file-browser-placeholder]').first();
      assert.ok(
        await placeholder.count(),
        `${mode}/${width} must render structural placeholders, not an empty result`
      );
      assert.equal(await page.getByText('This folder is empty').count(), 0);
      assert.equal(await page.locator('[data-file-browser-item-id]').count(), 0);
      assert.equal(await page.getByText('0 items', { exact: true }).count(), 0);
      const geometry = (element) => ({
        box: element.getBoundingClientRect().toJSON(),
        cells: [...element.children]
          .slice(0, element.hasAttribute('data-file-list-row') ? 3 : 2)
          .map((child) => child.getBoundingClientRect().toJSON()),
      });
      const before = await placeholder.evaluate(geometry);
      const status = await page.locator('[data-file-browser-status-bar]').boundingBox();
      await page.evaluate(() => window.fileLoading.complete());
      await paint(page);
      assert.deepEqual(
        await page.locator('[data-file-browser-item-id]').first().evaluate(geometry),
        before,
        `${mode}/${width}: item and cell geometry must match`
      );
      assert.deepEqual(
        await page.locator('[data-file-browser-status-bar]').boundingBox(),
        status,
        'Status height must not appear only after loading'
      );
      assert.equal(await page.locator('[data-file-browser-placeholder]').count(), 0);
      assert.equal(await page.getByText('12 items', { exact: true }).count(), 1);
      await page.reload();
      await page.waitForFunction(() => !!window.fileLoading);
      await page.evaluate(() => window.fileLoading.complete(true));
      await page.getByText('This folder is empty').waitFor();
      assert.equal(await page.locator('[data-file-browser-placeholder]').count(), 0);
      console.log(`PASS ${mode}/${width}: first-data geometry and successful empty result`);
      assert.deepEqual(errors, []);
      await page.close();
    }
  for (const mode of ['grid', 'list']) {
    const page = await browser.newPage({ viewport: { width: 1100, height: 800 } });
    await page.goto('http://127.0.0.1:' + server.httpServer.address().port + '/test/browser/file-loading.html?mode=' + mode);
    await page.waitForFunction(() => !!window.fileLoading);
    await page.evaluate(() => window.fileLoading.complete(false, 10000));
    await paint(page);
    const item = page.locator('[data-file-browser-item-id]').first();
    const scroll = async (top) => {
      await item.evaluate((node, top) => {
        let el = node.parentElement;
        while (getComputedStyle(el).overflowY !== 'auto') el = el.parentElement;
        el.scrollTop = top;
      }, top);
      await paint(page);
    };
    const metrics = () => item.evaluate(node => {
      const host = node.parentElement;
      let el = host;
      while (getComputedStyle(el).overflowY !== 'auto') el = el.parentElement;
      const rect = el.getBoundingClientRect();
      const first = node.getBoundingClientRect();
      const last = host.lastElementChild.getBoundingClientRect();
      const columns = getComputedStyle(host).gridTemplateColumns.split(' ').length;
      const pitch = host.children[columns].getBoundingClientRect().top - first.top;
      return {
        before: rect.top - first.top,
        after: last.bottom - rect.bottom,
        height: el.clientHeight,
        total: el.scrollHeight,
        start: node.dataset.fileBrowserItemId,
        count: host.childElementCount,
        visible: columns * (Math.ceil(rect.height / pitch) + 1),
      };
    });
    const track = page.locator('[data-floe-vertical-scrollbar]');
    assert.equal(await track.count(), 1, mode + ' has one overlay on the virtual scrollport');
    assert.equal(await page.locator('[data-floe-horizontal-scrollbar]').count(), 0);
    assert.ok(await track.evaluate(el => {
      const viewport = document.getElementById(el.getAttribute('aria-controls'));
      return viewport.contains(el) && viewport.clientWidth === viewport.offsetWidth;
    }));
    await scroll(25000);
    assert.equal(await track.getAttribute('aria-valuenow'), '25000');
    const down = await metrics();
    assert.ok(down.after >= down.height * 2 && down.before >= down.height, JSON.stringify(down));
    assert.ok(down.count <= down.visible + 240);
    await scroll(25012);
    assert.equal((await metrics()).start, down.start, 'Small scrolls reuse the mounted window');
    for (const delta of [1400, -1400]) {
      const travel = await item.evaluate((node, delta) => {
        let el = node.parentElement;
        while (getComputedStyle(el).overflowY !== 'auto') el = el.parentElement;
        const y = node.getBoundingClientRect().top;
        const top = el.scrollTop;
        el.scrollTop += delta;
        // Read before the next scroll event to model a compositor ahead of painting.
        return { native: el.scrollTop - top, painted: y - node.getBoundingClientRect().top };
      }, delta);
      assert.equal(travel.native, delta);
      assert.ok(Math.abs(travel.painted) <= 180, JSON.stringify(travel));
      await paint(page);
      const settled = await metrics();
      assert.ok(settled.before > 0 && settled.after > 0, JSON.stringify(settled));
    }
    const edge = await item.evaluate(node => {
      let el = node.parentElement;
      while (getComputedStyle(el).overflowY !== 'auto') el = el.parentElement;
      const bounds = el.getBoundingClientRect();
      const buttons = [...node.parentElement.children];
      const index = buttons.findIndex(child => child.getBoundingClientRect().top >= bounds.bottom);
      buttons[index - 1].focus({ preventScroll: true });
      return buttons[index].dataset.fileBrowserItemId;
    });
    await page.keyboard.press('Tab');
    await paint(page);
    const focused = page.locator('[data-file-browser-item-id="' + edge + '"]');
    assert.ok(await focused.evaluate(el => el === document.activeElement));
    assert.ok(await focused.evaluate(el => {
      let viewport = el.parentElement;
      while (getComputedStyle(viewport).overflowY !== 'auto') viewport = viewport.parentElement;
      return el.getBoundingClientRect().bottom <= viewport.getBoundingClientRect().bottom + 1;
    }), 'Native keyboard focus reveals a row beyond the viewport');
    const upper = await item.evaluate(node => {
      let el = node.parentElement;
      while (getComputedStyle(el).overflowY !== 'auto') el = el.parentElement;
      const bounds = el.getBoundingClientRect();
      const buttons = [...node.parentElement.children];
      const index = buttons.findLastIndex(child => child.getBoundingClientRect().bottom <= bounds.top);
      buttons[index + 1].focus({ preventScroll: true });
      return buttons[index].dataset.fileBrowserItemId;
    });
    await page.keyboard.press('Shift+Tab');
    await paint(page);
    assert.ok(await page.locator('[data-file-browser-item-id="' + upper + '"]').evaluate(el => {
      let viewport = el.parentElement;
      while (getComputedStyle(viewport).overflowY !== 'auto') viewport = viewport.parentElement;
      return el === document.activeElement && el.getBoundingClientRect().top >= viewport.getBoundingClientRect().top - 1;
    }), 'Reverse keyboard focus reveals a row above the viewport');
    await scroll(19000);
    const up = await metrics();
    assert.ok(up.before >= up.height * 2 && up.after >= up.height, JSON.stringify(up));
    assert.equal(up.total, down.total);
    const anchor = () => item.evaluate(node => {
      const host = node.parentElement;
      let el = host;
      while (getComputedStyle(el).overflowY !== 'auto') el = el.parentElement;
      const y = el.getBoundingClientRect().top + 20;
      return [...host.children].filter(child => {
        const r = child.getBoundingClientRect();
        return r.top <= y && r.bottom > y;
      }).map(child => child.dataset.fileBrowserItemId);
    });
    if (mode === 'grid') await page.setViewportSize({ width: 700, height: 800 });
    await paint(page);
    await scroll(Math.floor((await metrics()).total * 0.82));
    const narrow = await anchor();
    assert.ok(narrow.length);
    await item.evaluate(node => {
      const host = node.parentElement;
      let el = host;
      while (getComputedStyle(el).overflowY !== 'auto') el = el.parentElement;
      window.fileResizeFrames = [];
      // Registered after the production observers, before the first resized paint.
      const observer = new window.ResizeObserver(() => {
        const y = el.getBoundingClientRect().top + 20;
        window.fileResizeFrames.push([...host.children].filter(child => {
          const r = child.getBoundingClientRect();
          return r.top <= y && r.bottom > y;
        }).map(child => child.dataset.fileBrowserItemId));
      });
      observer.observe(el);
      observer.observe(host);
    });
    await paint(page);
    await page.evaluate(() => { window.fileResizeFrames = []; });
    await page.setViewportSize({ width: 1100, height: 800 });
    await paint(page);
    const wide = await anchor();
    assert.ok(wide.includes(narrow[0]), JSON.stringify({ narrow, wide }));
    if (mode === 'grid') {
      const frames = await page.evaluate(() => window.fileResizeFrames);
      assert.ok(frames[0]?.includes(narrow[0]), JSON.stringify({ narrow, frames }));
    }
    for (const size of [20, 16]) {
      await page.evaluate(size => {
        window.fileResizeFrames = [];
        document.documentElement.style.fontSize = size + 'px';
      }, size);
      await paint(page);
      const resized = await anchor();
      assert.ok(resized.includes(wide[0]), JSON.stringify({ wide, resized }));
      const frames = await page.evaluate(() => window.fileResizeFrames);
      assert.ok(frames[0]?.includes(wide[0]), JSON.stringify({ wide, frames }));
    }
    await scroll(1e7);
    assert.ok(Math.abs((await metrics()).after) <= 16, 'Final row reaches the viewport edge');
    if (mode === 'grid') {
      await page.evaluate(() => { document.documentElement.style.fontSize = '20px'; });
      await paint(page);
      await scroll(1e7);
      const enlarged = await metrics();
      assert.ok(Math.abs(enlarged.total - down.total * 1.25) <= 1, JSON.stringify(enlarged));
    }
    const shrink = await page.evaluate(async () => {
      const positions = () => {
        const nodes = [...document.querySelectorAll('[data-file-browser-item-id]')];
        let viewport = nodes[0].parentElement;
        while (getComputedStyle(viewport).overflowY !== 'auto') viewport = viewport.parentElement;
        const bounds = viewport.getBoundingClientRect();
        return [nodes[0].getBoundingClientRect().top - bounds.top, bounds.bottom - nodes.at(-1).getBoundingClientRect().bottom];
      };
      window.fileLoading.complete(false, 8);
      const result = [positions()];
      for (let frame = 0; frame < 2; frame++) {
        await new Promise(resolve => requestAnimationFrame(resolve));
        result.push(positions());
      }
      return result;
    });
    assert.ok(shrink.every(([top, remaining]) => top >= -1 && top <= 16 && remaining >= -1), JSON.stringify(shrink));
    await paint(page);
    assert.equal(await page.locator('[data-file-browser-item-id]').count(), 8);
    assert.equal(await item.getAttribute('data-file-browser-item-id'), '0');
    await page.close();
    console.log('PASS', mode, 'bounded directional overscan, jump, reversal and count shrink');
  }
  for (const touch of [false, true]) {
    const page = await browser.newPage({ viewport: { width: 1200, height: 700 }, hasTouch: touch });
    await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/test/browser/file-loading.html?mode=list`);
    await page.waitForFunction(() => !!window.fileLoading);
    await page.evaluate(() => window.fileLoading.complete(false, 1000));
    for (const rootSize of [16, 18, 20, 32]) {
      await page.evaluate(size => { document.documentElement.style.fontSize = `${size}px`; }, rootSize);
      await paint(page);
      // Density is a design token, not a pixel snapshot: read the pitch the row
      // declares from a probe in the same body scope (the coarse-pointer block
      // overrides the token per input modality). Comparing against a literal
      // 1.75rem froze the previous design's row pitch into the gate, so a
      // deliberate density change failed as if rows had stopped honouring root
      // font scaling. The root-relative scaling and the touch floor stay real.
      const expected = await page.evaluate(() => {
        const probe = document.createElement('div');
        probe.style.cssText =
          'position:absolute;visibility:hidden;width:0;height:var(--floe-row-height)';
        document.body.appendChild(probe);
        const value = parseFloat(getComputedStyle(probe).height);
        probe.remove();
        return value;
      });
      assert.ok(expected > 0, `row height token resolves at root ${rootSize}px`);
      // The resolved pitch must stay proportional to the root size: a token that
      // stops tracking root font size would silently break enlarged-text layouts.
      assert.ok(
        Math.abs(expected / rootSize - (touch ? 2.75 : 1.875)) < 0.01,
        `row pitch tracks root font size at ${rootSize}px (measured ${expected}px)`
      );
      if (touch) assert.ok(expected >= 44, `touch rows keep a 44px target (measured ${expected}px)`);
      const first = page.locator('[data-file-browser-item-id]').first();
      assert.equal(
        await first.evaluate(node => node.getBoundingClientRect().height),
        expected,
        `row consumes --floe-row-height at root ${rootSize}px`
      );
      await first.evaluate(node => {
        let viewport = node.parentElement;
        while (getComputedStyle(viewport).overflowY !== 'auto') viewport = viewport.parentElement;
        viewport.scrollTop = viewport.scrollHeight;
      });
      await paint(page);
      await page.locator('[data-file-browser-item-id="999"]').waitFor();
      const tail = await page.locator('[data-file-browser-item-id="999"]').evaluate(node => {
        let viewport = node.parentElement;
        while (getComputedStyle(viewport).overflowY !== 'auto') viewport = viewport.parentElement;
        return { bottom: node.getBoundingClientRect().bottom, viewportBottom: viewport.getBoundingClientRect().bottom, height: viewport.scrollHeight };
      });
      assert.ok(Math.abs(tail.bottom - tail.viewportBottom) <= 1, 'The final virtual row reaches the viewport edge');
      assert.ok(Math.abs(tail.height - 1000 * expected) <= 1, 'Virtual offsets match fractional rendered row heights');
    }
    await page.close();
  }
  console.log('File list density passed: desktop, touch, enlarged text and final virtual row.');
} finally {
  await browser.close();
  await server.close();
}
