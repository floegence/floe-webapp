/* global window, document, getComputedStyle */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL, URL } from 'node:url';
import { chromium } from 'playwright';
const require = createRequire(new URL('../apps/demo/package.json', import.meta.url));
const { createServer } = await import(pathToFileURL(require.resolve('vite')).href);
const server = await createServer({ root: fileURLToPath(new URL('../apps/demo/', import.meta.url)), configFile: fileURLToPath(new URL('../apps/demo/vite.config.ts', import.meta.url)), server: { host: '127.0.0.1', port: 0 } });
await server.listen();
let browser;
try {
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/settings.html`);
  await page.getByRole('heading', { name: 'General', exact: true }).waitFor();
  const general = page.getByRole('button', { name: 'General', exact: true });
  const security = page.getByRole('button', { name: 'Security & permissions', exact: true });
  await page.evaluate(() => document.fonts.ready);
  const readLabel = (button) => button.evaluate(row => {
    const label = row.querySelector('span');
    const range = document.createRange();
    range.selectNodeContents(label);
    const { x, y, width, height } = range.getBoundingClientRect();
    const style = getComputedStyle(label);
    return {
      text: {
        family: style.fontFamily, size: style.fontSize, weight: style.fontWeight, style: style.fontStyle,
        lineHeight: style.lineHeight, spacing: style.letterSpacing, x, y, width, height,
      },
      ink: style.color, icon: getComputedStyle(row.querySelector('svg')).stroke, fill: getComputedStyle(row).backgroundColor,
    };
  });
  const idle = await readLabel(security);
  await security.hover();
  assert.deepEqual((await readLabel(security)).text, idle.text);
  await security.click();
  const selected = await readLabel(security);
  assert.deepEqual(selected.text, idle.text, 'Selecting a settings category must keep the rendered label stationary');
  assert.notEqual(selected.fill, idle.fill);
  assert.notEqual(selected.ink, idle.ink);
  assert.equal(idle.icon, idle.ink);
  assert.equal(selected.icon, selected.ink);
  await general.click();
  assert.deepEqual(await readLabel(security), idle);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await page.getByRole('heading', { name: 'Security & permissions', exact: true }).waitFor();
  assert.equal(await security.getAttribute('aria-current'), 'page');
  assert.deepEqual((await readLabel(security)).text, idle.text);
  assert.notEqual(await security.evaluate(row => getComputedStyle(row).outlineStyle), 'none');
  // IMPORTANT: Selection uses the row surface, never an edge rail. Keyboard
  // focus remains independent and visible.
  assert.equal(await page.locator('.floe-settings-navigation__item[aria-current]').evaluate(element => getComputedStyle(element, '::before').content), 'none');
  await page.emulateMedia({ forcedColors: 'active' });
  const forced = await readLabel(security);
  assert.notEqual(forced.fill, (await readLabel(general)).fill);
  assert.equal(forced.icon, forced.ink);
  assert.equal(await security.evaluate(row => getComputedStyle(row).outlineColor), forced.ink);
  await page.emulateMedia({ forcedColors: 'none' });
  await page.getByRole('textbox', { name: 'Search settings' }).fill('no match');
  await page.getByText('No settings found').waitFor();
  await page.getByRole('textbox', { name: 'Search settings' }).fill('');
  const themes = await page.evaluate(() => window.settingsFixture.themes.map(({ name, mode }) => ({ name, mode })));
  {
    for (const theme of themes) {
      await page.evaluate((value) => window.settingsFixture.theme.selectShellTheme(value.mode, value.name), theme);
      const input = page.getByRole('textbox', { name: 'Workspace directory', exact: true });
      await input.blur();
      const before = await input.boundingBox();
      await input.focus();
      assert.deepEqual(await input.boundingBox(), before, 'focus must not move or resize a field');
      assert.equal(await input.evaluate((element) => getComputedStyle(element).outlineStyle), 'none');
    }
  }
  for (const width of [1280, 900, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 720 });
    await page.waitForTimeout(50);
    const geometry = await page.evaluate(() => ({
      width: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
      controls: [...document.querySelectorAll('.floe-setting-row__control')].map((element) => ({ left: element.getBoundingClientRect().left, right: element.getBoundingClientRect().right, scroll: element.scrollWidth, width: element.clientWidth })),
    }));
    assert.ok(geometry.scrollWidth <= width, `page overflow at ${width}`);
    assert.ok(geometry.controls.every((control) => control.left >= 0 && control.right <= width && control.scroll <= control.width + 1), `control overflow at ${width}`);
  }
  await page.getByRole('combobox', { name: 'Settings page' }).selectOption('general');
  await page.getByRole('heading', { name: 'General', exact: true }).waitFor();
  await page.emulateMedia({ forcedColors: 'active' });
  assert.equal(await page.locator('.floe-settings-list').evaluate((element) => getComputedStyle(element).borderTopStyle), 'solid');
  assert.deepEqual(errors, []);
  console.log(`Settings acceptance passed: ${themes.length} themes, two surfaces, five widths, keyboard and mobile navigation.`);
} finally { await browser?.close(); await server.close(); }
