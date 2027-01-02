// Browser-level qualification of the built application. Run against a disposable local server.
import { chromium, webkit, firefox } from 'playwright';
import { strict as assert } from 'node:assert';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
const [, , url, engine, base = process.env.FLOEGENCE_TEST_REPORTS] = process.argv;
const capture = process.argv.includes('--capture');
const browser = await { chromium, webkit, firefox }[engine].launch();
try {
  for (const [width, height, scale, reduced] of [
    [960, 640, 2, false],
    [390, 760, 1, true],
    [1440, 900, 1.25, false],
  ]) {
    const out = join(base, engine + '-' + width);
    await mkdir(out, { recursive: true });
    const page = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: scale,
      reducedMotion: reduced ? 'reduce' : 'no-preference',
    });
    const errors = [];
    page.on('pageerror', (e) => {
      errors.push(e.message);
      console.error(e);
    });
    page.on('console', (msg) => {
      if (msg.type() === 'error') console.log(msg.text());
    });
    page.setDefaultTimeout(5000);
    const id = (k) => page.locator('[data-id="' + k + '"]');
    const shot = async (k) => {
      await page.waitForSelector('main[data-active=false]');
      if (capture) await page.screenshot({ caret: 'initial', path: join(out, k + '.png') });
    };
    const selected = async (k) => id(k).evaluate((el) => el.getAttribute('aria-selected'));
    const key = (k) => page.keyboard.press(k);
    const waitText = async (k, value) =>
      id(k)
        .getByText(value, { exact: true })
        .or(id(k).filter({ hasText: value }))
        .first()
        .waitFor({ state: 'attached' });
    await page.addInitScript(() => {
      window.violations = [];
      document.addEventListener('securitypolicyviolation', (e) =>
        window.violations.push(e.violatedDirective)
      );
    });
    await page.goto(url);
    await id('query').waitFor();
    await shot('library');
    const control = await id('query').boundingBox();
    const heading = await id('heading').boundingBox();
    for (const edge of [heading.x + 5, heading.x + heading.width - 5]) {
      await page.mouse.click(2, 2);
      await page.mouse.click(edge, control.y + control.height / 2);
      assert.equal(await page.evaluate(() => document.activeElement.dataset.id), 'query');
    }
    await page.keyboard.type('research');
    await waitText('summary', '4 collections');
    assert.deepEqual(await id('query').boundingBox(), control);
    await id('collections#4').click();
    await waitText('summary', 'Type specimens');
    await shot('filtered');
    await id('query').fill('没有 🎨');
    await id('reset').waitFor();
    await shot('empty');
    await id('reset').click();
    await waitText('summary', '12 collections');
    if (width > 680) {
      const divider = id('app/divider');
      const b = await divider.boundingBox();
      await page.mouse.move(b.x + 6, 200);
      await page.mouse.down();
      await page.mouse.move(b.x + 66, 200, { steps: 8 });
      await page.mouse.up();
      await page.waitForFunction(
        (x) => document.querySelector('[role=separator]').getBoundingClientRect().x === x,
        b.x + 60
      );
      assert.equal(await page.evaluate(() => getSelection().isCollapsed), true);
      await key('ArrowLeft');
      await page.waitForFunction(
        (x) => document.querySelector('[role=separator]').getBoundingClientRect().x === x,
        b.x + 52
      );
    }
    await id('nav.settings').click();
    await id('workspace').fill('Studio 中文 👩‍💻');
    await key('Tab');
    await page.waitForFunction(() => document.activeElement.dataset.id === 'show-details');
    await key('Space');
    await page.waitForSelector('[data-id=show-details][aria-checked=false]');
    await id('appearance').click();
    await page.waitForSelector('[data-id=appearance][aria-checked=true]');
    await shot('settings');
    await id('nav.overview').click();
    await waitText('heading', 'Studio 中文 👩‍💻');
    await shot('overview');
    const t = Date.now();
    await id('nav.activity').click();
    await id('events#0').waitFor();
    const first = Date.now() - t;
    assert.ok((await page.getByRole('option').count()) < 40);
    const item = id('events#1');
    const eventBox = await item.boundingBox();
    await item.click();
    await waitText('summary', 'Selected event 2');
    assert.equal(await selected('events#1'), 'true');
    await key('End');
    await id('events#99999').waitFor();
    await key('Enter');
    await waitText('summary', 'Selected event 100000');
    // Keyboard navigation changes the selection. The stationary pointer
    // remains over a different virtual row, just as in the desktop replay.
    await page.waitForFunction(({ x, y, width, height }) => {
      const id = document.elementFromPoint(x + width / 2, y + height / 2)?.dataset.id;
      return (
        id?.startsWith('events#') &&
        id !== 'events#99999' &&
        document.activeElement.dataset.id === 'events' &&
        document.querySelector('main').dataset.hovered === id
      );
    }, eventBox);
    await shot('end');
    await key('Home');
    await id('events#0').waitFor();
    const box = await id('events').boundingBox();
    await page.mouse.move(box.x + 24, box.y + 16);
    await page.mouse.wheel(0, 480);
    await id('events#0').waitFor({ state: 'detached' });
    const at = [box.x + 24, box.y + 16];
    await page.waitForFunction(
      ([x, y]) =>
        document.elementFromPoint(x, y)?.dataset.id ===
          document.querySelector('main').dataset.hovered &&
        !document.querySelector('main[data-active=true]'),
      at
    );
    const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x, y).dataset.id, at);
    assert.match(hit, /^events#\d+$/);
    await page.mouse.down();
    await page.mouse.up();
    await page.waitForFunction(
      (k) =>
        document.querySelector('[data-id="' + k + '"]').getAttribute('aria-selected') === 'true',
      hit
    );
    const firstRow = async () =>
      page
        .locator('[role=option]')
        .evaluateAll(
          (ns) =>
            ns.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)[0]
              .dataset.id
        );
    const anchor = await firstRow();
    const nextWidth = width === 390 ? 960 : 390;
    await page.setViewportSize({ width: nextWidth, height: 700 });
    await page.waitForFunction(
      (w) => document.querySelector('canvas').width === Math.round(w * devicePixelRatio),
      nextWidth
    );
    assert.equal(await id('app/divider').count(), Number(nextWidth >= 680));
    assert.equal(await firstRow(), anchor);
    await page.setViewportSize({ width, height });
    await page.waitForFunction(
      (w) => document.querySelector('canvas').width === w,
      Math.round(scale * width)
    );
    assert.equal(await id('app/divider').count(), Number(width >= 680));
    assert.equal(await firstRow(), anchor);
    await shot('scroll');
    // Reuse existing rows when scrolling up. The DOM reading order must follow
    // the displayed order, including new rows entering above the viewport.
    const previous = Number(anchor.split('#')[1]);
    await page.mouse.move(box.x + 24, box.y + 16);
    await page.mouse.wheel(0, -140);
    await page.waitForFunction(
      (row) => document.querySelector('[data-id="events#' + row + '"]'),
      previous - 1
    );
    const positions = await page
      .getByRole('option')
      .evaluateAll((els) => els.map((el) => Number(el.getAttribute('aria-posinset'))));
    assert.ok(positions.length > 1 && positions.every((p, i) => !i || positions[i - 1] + 1 === p));
    assert.equal(await page.evaluate(() => document.activeElement.dataset.id), 'events');
    await id('nav.settings').click();
    await id('defaults').click();
    await page.waitForFunction(() => document.querySelector('input')?.value === 'Northwind');
    await id('nav.library').click();
    await id('query').waitFor();
    await page.waitForSelector('main[data-active=false]');
    const rev = await page.locator('main').getAttribute('data-revision');
    await page.waitForTimeout(400);
    assert.equal(await page.locator('main').getAttribute('data-revision'), rev);
    assert.deepEqual(errors, []);
    const violations = await page.evaluate(() => window.violations);
    // Playwright injects a style element when taking WebKit screenshots. Always
    // run the separate no-capture pass with strict CSP assertions as well.
    if (capture && engine === 'webkit') assert.ok(violations.every((k) => k === 'style-src-elem'));
    else assert.deepEqual(violations, []);
    console.log(
      JSON.stringify({
        engine,
        version: browser.version(),
        width,
        height,
        scale,
        reduced,
        capture,
        violations,
        firstActivityIncludingDriverMs: first,
        rev,
      })
    );
    await page.close();
  }
} finally {
  await browser.close();
}
