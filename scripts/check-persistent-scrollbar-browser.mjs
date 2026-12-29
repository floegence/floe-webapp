/* global document, getComputedStyle, requestAnimationFrame */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL, URL } from 'node:url';
import { chromium, webkit } from 'playwright';

const require = createRequire(new URL('../packages/core/package.json', import.meta.url));
const { createServer } = await import(pathToFileURL(require.resolve('vite')).href);
const { default: solid } = await import('vite-plugin-solid');
const { default: tailwind } = await import(
  pathToFileURL(require.resolve('@tailwindcss/vite')).href
);
const server = await createServer({
  configFile: false,
  root: fileURLToPath(new URL('../packages/core/', import.meta.url)),
  optimizeDeps: {
    entries: ['test/browser/persistent-scrollbar.html'],
    include: ['clsx', 'tailwind-merge'],
  },
  plugins: [solid(), tailwind()],
  resolve: { dedupe: ['solid-js'] },
  server: { host: '127.0.0.1', port: 0 },
});
await server.listen();
let browser;
try {
  const engine = process.argv.includes('--webkit') ? webkit : chromium;
  browser = await engine.launch({
    headless: true,
    ...(engine === chromium && { ignoreDefaultArgs: ['--hide-scrollbars'] }),
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  let navigations = 0;
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('framenavigated', (frame) => {
    if (frame === page.mainFrame()) navigations += 1;
  });
  const fixture = `http://127.0.0.1:${server.httpServer.address().port}/test/browser/persistent-scrollbar.html`;
  await page.goto(fixture + '?rail');
  const rail = page.locator('nav');
  await rail.waitFor();
  for (const width of [40, 56]) {
    for (const height of [460, 195]) {
      const geometry = await rail.evaluate(
        async (el, { width, height }) => {
          el.style.width = width + 'px';
          el.style.height = height + 'px';
          const list = el.firstElementChild;
          list.scrollTop = list.scrollHeight;
          await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
          const center = (node) => {
            const rect = node.getBoundingClientRect();
            return rect.x + rect.width / 2;
          };
          return {
            size: [list.clientWidth, list.clientHeight, list.scrollHeight],
            overflow: list.scrollHeight > list.clientHeight,
            gutter: list.offsetWidth - list.clientWidth,
            centers: [...el.querySelectorAll('button, button > svg, button > span')].map(center),
            axis: el.getBoundingClientRect().x + el.clientWidth / 2,
          };
        },
        { width, height }
      );
      assert.equal(geometry.centers.length, 21, 'measure buttons, icons and selection plates');
      assert.equal(geometry.overflow, height === 195);
      assert.ok(
        geometry.centers.every((x) => Math.abs(x - geometry.axis) < 0.5),
        JSON.stringify(geometry)
      );
      assert.equal(geometry.gutter, 0);
      const control = rail.getByRole('scrollbar', { name: 'Navigation' });
      assert.equal(await control.count(), Number(geometry.overflow));
      if (geometry.overflow) {
        assert.equal((await control.boundingBox()).width, 8);
        await control.press('Home');
        assert.equal(await rail.evaluate((el) => el.firstElementChild.scrollTop), 0);
        await control.press('End');
        assert.ok(await rail.evaluate((el) => el.firstElementChild.scrollTop > 0));
      }
    }
  }
  await page.goto(fixture);
  const bar = page.getByRole('scrollbar', { name: 'Scroll content horizontally' });
  const viewport = page.locator('#viewport');
  const left = () => viewport.evaluate((el) => el.scrollLeft);
  await bar.waitFor({ timeout: 3000 });
  assert.equal(await bar.getAttribute('aria-controls'), 'viewport');
  assert.equal(await viewport.evaluate((el) => getComputedStyle(el).paddingLeft), '8px');
  assert.equal(await viewport.evaluate((el) => getComputedStyle(el).borderLeftWidth), '2px');
  await page.waitForFunction(() => {
    const viewport = document.querySelector('#viewport');
    return (
      Number(document.querySelector('[role=scrollbar]').getAttribute('aria-valuemax')) ===
      viewport.scrollWidth - viewport.clientWidth
    );
  });
  const metrics = await viewport.evaluate((el) => ({
    maximum: el.scrollWidth - el.clientWidth,
    width: el.clientWidth,
  }));
  const geometry = () =>
    viewport.evaluate((el) => ({
      gutterX: el.offsetWidth - el.clientWidth - 4,
      gutterY: el.offsetHeight - el.clientHeight - 4,
      width: el.clientWidth,
      height: el.clientHeight,
      content: el.lastElementChild.getBoundingClientRect().toJSON(),
    }));
  const before = await geometry();
  const vertical = page.getByRole('scrollbar', { name: 'Scroll content vertically' });
  await vertical.waitFor();
  const trackBoxes = async () => [await bar.boundingBox(), await vertical.boundingBox()];
  const tracks = await trackBoxes();
  const region = await viewport.boundingBox();
  assert.ok(tracks[0].y + tracks[0].height <= region.y + region.height);
  assert.ok(tracks[1].x + tracks[1].width <= region.x + region.width);
  assert.ok(tracks[0].x + tracks[0].width <= tracks[1].x, 'axes never share a hit target');
  for (const track of [bar, vertical]) {
    assert.equal(
      await track.evaluate((el) => getComputedStyle(el).backgroundColor),
      'rgba(0, 0, 0, 0)'
    );
    const thumb = track.locator('.floe-scrollbar-thumb');
    const thickness = () =>
      thumb.evaluate((el) => {
        const style = getComputedStyle(el);
        return el.parentElement.getAttribute('aria-orientation') === 'vertical'
          ? el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
          : el.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
      });
    const settled = () =>
      thumb.evaluate(async (el) => {
        el.getBoundingClientRect();
        await Promise.all(el.getAnimations().map((animation) => animation.finished));
      });
    assert.equal(await track.evaluate((el) => Math.min(el.clientHeight, el.clientWidth)), 12);
    assert.equal(await thickness(), 2);
    await thumb.hover();
    await settled();
    assert.equal(await thickness(), 4);
    assert.deepEqual(await geometry(), before);
    await page.mouse.move(180, 80);
    await settled();
    assert.equal(await thickness(), 2);
    assert.deepEqual(await trackBoxes(), tracks);
  }
  await vertical.hover();
  await page.mouse.wheel(0, 50);
  await page.waitForFunction(() => document.querySelector('#viewport').scrollTop > 0);
  await vertical.focus();
  await page.keyboard.press('End');
  assert.equal(
    await viewport.evaluate((el) => el.scrollTop),
    Number(await vertical.getAttribute('aria-valuemax'))
  );
  assert.deepEqual(await trackBoxes(), tracks, 'padding and scrolling do not shift controls');
  await page.keyboard.press('Home');
  assert.equal(await viewport.evaluate((el) => el.scrollTop), 0);
  assert.equal(before.gutterX, 0, 'vertical overflow must not reserve a gutter');
  assert.equal(before.gutterY, 0, 'horizontal overflow must not reserve a gutter');
  assert.equal(await vertical.getAttribute('aria-controls'), 'viewport');
  const nativeEnd = await viewport.evaluate((el) => {
    el.scrollLeft = el.scrollWidth;
    const end = el.scrollLeft;
    el.scrollLeft = 0;
    return end;
  });
  for (const scaled of [false, true]) {
    if (scaled) await page.getByRole('button', { name: 'Toggle scale' }).click();
    const verticalBox = await vertical.boundingBox();
    const verticalThumb = await vertical
      .locator('[data-floe-vertical-scrollbar-thumb]')
      .boundingBox();
    const centerX = verticalBox.x + verticalBox.width / 2;
    await page.mouse.move(centerX, verticalThumb.y + verticalThumb.height / 2);
    await page.mouse.down();
    await page.mouse.move(centerX - 40, verticalBox.y + verticalBox.height / 2, { steps: 8 });
    assert.equal(await vertical.getAttribute('data-dragging'), 'true');
    await page.mouse.up();
    assert.equal(await vertical.getAttribute('data-dragging'), null);
    const midpoint = Number(await vertical.getAttribute('aria-valuemax')) / 2;
    assert.ok(
      Math.abs((await viewport.evaluate((el) => el.scrollTop)) - midpoint) < 8,
      'vertical drag outside the track'
    );
    await page.keyboard.press('Home');
    const originalTracks = await trackBoxes();
    await bar.focus();
    await page.keyboard.press('End');
    assert.equal(await left(), nativeEnd);
    assert.deepEqual(
      await trackBoxes(),
      originalTracks,
      'the horizontal endpoint keeps both controls fixed'
    );
    await page.keyboard.press('Home');
    assert.equal(await left(), 0);
    await page.keyboard.press('ArrowRight');
    assert.equal(await left(), 48);
    await page.keyboard.press('PageDown');
    assert.equal(await left(), 48 + metrics.width);
    await page.keyboard.press('Home');
    const thumb = bar.locator('[data-floe-horizontal-scrollbar-thumb]');
    const trackBox = await bar.boundingBox();
    const thumbBox = await thumb.boundingBox();
    const delta = (trackBox.width - thumbBox.width) / 2;
    await page.mouse.move(thumbBox.x + thumbBox.width / 2, thumbBox.y + thumbBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      thumbBox.x + thumbBox.width / 2 + delta,
      thumbBox.y + thumbBox.height / 2,
      { steps: 8 }
    );
    await page.mouse.up();
    assert.ok(
      Math.abs((await left()) - metrics.maximum / 2) < 8,
      'thumb drag honors rendered canvas scale'
    );
    await page.mouse.click(trackBox.x + trackBox.width - 2, trackBox.y + trackBox.height / 2);
    assert.ok((await left()) > metrics.maximum - 20, 'track click reaches the content end');
  }
  await viewport.evaluate((el) => {
    el.scrollLeft = 240;
    el.scrollTop = 400;
  });
  await page.waitForFunction(
    () => document.querySelector('[role="scrollbar"]').getAttribute('aria-valuenow') === '240'
  );
  assert.equal(await viewport.evaluate((el) => el.scrollTop), 400);
  await page.getByRole('button', { name: 'Toggle content width' }).click();
  await bar.waitFor({ state: 'detached' });
  await page.getByRole('button', { name: 'Toggle content width' }).click();
  await bar.waitFor();
  await viewport.evaluate((el) => {
    el.style.width = '2000px';
  });
  await bar.waitFor({ state: 'detached' });
  await viewport.evaluate((el) => {
    el.style.width = '480px';
  });
  await bar.waitFor();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  assert.equal(
    await bar
      .locator('[data-floe-horizontal-scrollbar-thumb]')
      .evaluate((el) => getComputedStyle(el).transitionDuration),
    '0s'
  );
  if (engine === chromium) {
    await page.emulateMedia({ forcedColors: 'active' });
    assert.equal(
      await bar
        .locator('.floe-scrollbar-thumb')
        .evaluate((el) => getComputedStyle(el).forcedColorAdjust),
      'none'
    );
  }
  await viewport.evaluate((el) => {
    el.lastElementChild.style.height = '60px';
  });
  await vertical.waitFor({ state: 'detached' });
  await page.getByRole('button', { name: 'Toggle content width' }).click();
  await bar.waitFor({ state: 'detached' });
  assert.equal(await viewport.locator('.floe-scrollbar-overlay').count(), 0);
  assert.equal(navigations, 2, 'dependency optimization does not reload the test page');
  await page.goto(page.url() + '?standalone');
  await bar.waitFor();
  await bar.focus();
  await page.keyboard.press('End');
  assert.equal(await left(), Number(await bar.getAttribute('aria-valuemax')));
  assert.equal(await vertical.count(), 0);
  assert.deepEqual(errors, []);
  console.log(
    engine.name(),
    'passed overlay geometry, hover, native wheel, keyboard, scaled drag, reduced motion and standalone controls.'
  );
} finally {
  await browser?.close();
  await server.close();
}
