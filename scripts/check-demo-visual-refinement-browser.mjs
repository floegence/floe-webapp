/* global window, document, getComputedStyle, KeyboardEvent, InputEvent */
import assert from 'node:assert/strict';
import { URL } from 'node:url';
import { chromium } from 'playwright';

const baseURL = process.env.FLOE_DEMO_URL ?? 'http://127.0.0.1:61210/';
const browser = await chromium.launch({
  headless: true,
  ...(process.env.FLOE_TEST_CHROMIUM_EXECUTABLE
    ? { executablePath: process.env.FLOE_TEST_CHROMIUM_EXECUTABLE }
    : { executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' }),
});
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));

async function checkFieldSpacing(root, minimum, context) {
  const fields = await root.locator('label[for]:visible').evaluateAll((labels) =>
    labels.map((label) => {
      const input = label.control;
      const face = input?.closest('[data-floe-input-surface]') ?? input;
      if (!face) return { name: label.innerText };
      const control = face.getBoundingClientRect();
      const caption = label.getBoundingClientRect();
      const field = label.parentElement.getBoundingClientRect();
      return {
        name: label.innerText,
        gap: control.top - caption.bottom,
        contained: control.left >= field.left - 1 && control.right <= field.right + 1,
      };
    })
  );
  assert(fields.length >= minimum, `${context}: expected at least ${minimum} labelled controls`);
  for (const field of fields) {
    assert(Math.abs(field.gap - 6) <= 0.5, `${context}: ${field.name} has ${field.gap}px label gap`);
    assert(field.contained, `${context}: ${field.name} fits its column`);
  }
}

try {
  await page.goto(new URL('?view=showcase&section=ui-buttons', baseURL).href);
  await page.getByRole('heading', { name: 'Buttons', exact: true }).waitFor();
  await page.evaluate(() => document.fonts.ready);

  const primary = page.getByRole('button', { name: 'Primary', exact: true }).first();
  await primary.scrollIntoViewIfNeeded();
  const geometry = () => primary.evaluate((element) => {
    const { transform, scale } = window.getComputedStyle(element);
    const { x, y, width, height } = element.getBoundingClientRect();
    return { transform, scale, x, y, width, height };
  });
  const before = await geometry();
  const bounds = await primary.boundingBox();
  assert.ok(bounds, 'primary action is visible in the showcase');
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.mouse.down();
  const duringPress = await geometry();
  await page.mouse.up();
  assert.deepEqual(duringPress, before, 'primary action keeps stable geometry while pressed');
  assert.deepEqual(await geometry(), before, 'primary action keeps stable geometry on release');

  await page.goto(new URL('?view=showcase&section=home', baseURL).href);
  const search = page.getByRole('button', { name: 'Search commands...', exact: true });
  await search.waitFor();
  await page.evaluate(() => document.fonts.ready);
  for (const width of [320, 375, 390, 460, 640, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    const bar = page.locator('[data-floe-shell-slot="top-bar"] > div');
    assert(await bar.evaluate((node) => node.scrollWidth <= node.clientWidth), `top bar at ${width}`);
    if (width === 320) {
      const tabs = page.locator('[data-floe-shell-slot="mobile-tab-bar"] [role="tab"]');
      await tabs.first().waitFor();
      assert.equal(await tabs.evaluateAll((items) => items.filter((item) => !item.tabIndex).length), 1);
    }
    if (width !== 390 && width !== 1440) continue;
    const modes = page.getByRole('tablist', { name: 'Display mode' });
    const activity = modes.getByRole('tab', { name: 'Activity' });
    await activity.focus();
    await page.keyboard.press('ArrowRight');
    assert(await modes.getByRole('tab', { name: 'Deck' }).evaluate((tab) => tab.matches(':focus')));
    assert.equal(await activity.getAttribute('aria-selected'), 'true', 'focus alone never switches modes');
    await search.focus();
    await page.keyboard.press('Enter');
    const palette = page.locator('[role="dialog"][data-floating-presence="open"]');
    const input = palette.getByRole('combobox');
    await palette.locator('[role="combobox"]:focus').waitFor();
    const options = palette.getByRole('option');
    const count = await options.count();
    assert(count > 1);
    for (let index = 0; index < count; index++) {
      if (index) await page.keyboard.press('ArrowDown');
      const option = options.nth(index);
      assert.equal(await input.getAttribute('aria-activedescendant'), await option.getAttribute('id'));
      assert.equal(await option.getAttribute('aria-selected'), 'true');
      assert(await option.evaluate((node) => {
        const list = node.closest('[role="listbox"]');
        const row = node.getBoundingClientRect();
        const bounds = list.getBoundingClientRect();
        return list.scrollWidth <= list.clientWidth && row.top >= bounds.top - 1 && row.bottom <= bounds.bottom + 1;
      }), `command ${index} is visible at ${width}`);
    }
    assert.match(await options.last().textContent(), /Switch to Activity/);
    await input.evaluate((field) => {
      for (const key of ['Enter', 'Escape']) {
        field.dispatchEvent(new KeyboardEvent('keydown', { key, isComposing: true, bubbles: true }));
      }
      field.value = 'no matching command';
      field.dispatchEvent(new InputEvent('input', { bubbles: true }));
      field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    await palette.getByRole('status').waitFor();
    assert.equal(await input.getAttribute('aria-activedescendant'), null);
    await page.keyboard.press('Escape');
    await page.locator('[data-floe-shell-slot="top-bar"] button[aria-haspopup="dialog"]:focus').waitFor();
    assert(await search.evaluate((trigger) => trigger.matches(':focus')));
  }

  await page.goto(new URL('?view=showcase&section=themes&theme=classic-dark', baseURL).href);
  const gallery = page.locator('#themes');
  const palette = gallery.getByRole('radiogroup', { name: 'Themes', exact: true });
  await palette.waitFor();
  await page.evaluate(() => document.fonts.ready);
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const [mode, count] of [['Light', 13], ['Dark', 16]]) {
      await gallery.getByRole('radio', { name: mode, exact: true }).click();
      const choices = palette.getByRole('radio');
      assert.equal(await choices.count(), count);
      const geometry = await palette.evaluate((group) => {
        const buttons = [...group.querySelectorAll('[data-theme-preset]')];
        const origin = group.closest('#themes');
        const gridTop = () => group.getBoundingClientRect().top - origin.getBoundingClientRect().top;
        const start = gridTop();
        return buttons.map(button => {
          button.click();
          const chips = [...button.querySelectorAll('.floe-theme-picker__preview-chart i')];
          const css = getComputedStyle(document.documentElement);
          const colorsMatch = chips.length === 5 && chips.every((chip, index) => {
            const color = css.getPropertyValue(`--chart-${index + 1}`).trim();
            const channels = color.match(/[a-f0-9]{2}/gi)?.map(value => parseInt(value, 16));
            return getComputedStyle(chip).backgroundColor === `rgb(${channels?.join(', ')})`;
          });
          return {
            name: button.dataset.themePreset,
            applied: document.documentElement.dataset.floeShellTheme,
            shift: gridTop() - start,
            overflow: origin.scrollWidth - origin.clientWidth,
            colorsMatch,
          };
        });
      });
      for (const row of geometry) {
        const label = `${row.name} at ${width}px`;
        assert.equal(row.applied, row.name, label);
        assert(row.colorsMatch, `${label}: all five preview series match the live palette`);
        assert(Math.abs(row.shift) <= 0.5 && row.overflow <= 1, `${label}: ${JSON.stringify(row)}`);
      }
      await choices.last().focus();
      await page.keyboard.press('Home');
      await page.keyboard.press('ArrowDown');
      const columns = await palette.evaluate(group => getComputedStyle(group).gridTemplateColumns.split(' ').length);
      assert(await choices.nth(columns).evaluate(button => button.matches(':focus[aria-checked="true"]')));
    }
    await gallery.getByRole('radio', { name: 'Editor', exact: true }).click();
    await gallery.locator('pre').waitFor();
    assert(await gallery.evaluate(root => root.scrollWidth <= root.clientWidth + 1));
    await gallery.getByRole('radio', { name: 'Chart', exact: true }).click();
  }
  await gallery.getByRole('button', { name: 'Try in workspace' }).click();
  await page.getByRole('heading', { name: 'Scenarios', exact: true }).waitFor();

  await page.goto(new URL('?view=showcase&section=ui-inputs', baseURL).href);
  const field = page.getByPlaceholder('Search with icon');
  await field.waitFor();
  const iconOffset = () => field.evaluate((node) => {
    const icon = node.parentElement.querySelector('svg').getBoundingClientRect();
    const input = node.getBoundingClientRect();
    return Math.abs(icon.y + icon.height / 2 - input.y - input.height / 2);
  });
  assert(await iconOffset() <= 0.5, 'helper text does not displace the input icon');
  await field.focus();
  assert(await iconOffset() <= 0.5, 'the input icon stays centered on focus');
  for (const [section, count] of [['ui-inputs', 13], ['ui-forms', 7], ['business-controls', 8]]) {
    await page.goto(new URL(`?view=showcase&section=${section}&mode=dark&theme=porcelain-dark`, baseURL).href);
    await page.locator('label[for]:visible').first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      await checkFieldSpacing(page, count, `${section} at ${width}`);
    }
  }
  for (const mode of ['light', 'dark']) {
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.goto(new URL('?view=showcase&section=ui-tabs&mode=' + mode, baseURL).href);
      const tab = page.getByRole('tab', { name: 'App.tsx Close App.tsx', exact: true });
      const compact = page.getByRole('tablist', { name: 'Project status' });
      const active = compact.getByRole('tab', { name: 'Active', exact: true });
      await active.click();
      await page.getByText('9 projects', { exact: true }).waitFor();
      assert.equal(await active.getAttribute('aria-selected'), 'true');
      const rails = page.locator('[data-floe-surface-part="tab-rail"]');
      assert.equal(await rails.count(), 5);
      assert(await rails.evaluateAll((lists) => lists.every((list) =>
        getComputedStyle(list).backgroundColor === 'rgba(0, 0, 0, 0)' &&
        getComputedStyle(list.parentElement).borderBottomWidth === '0px' &&
        [...list.children].every((child) => child.getAttribute('role') === 'tab')
      )), 'the default tabs have no solid rail, divider or slider');
      await tab.click();
      await page.waitForFunction(() =>
        [...document.querySelectorAll('[role="tab"]')].some(
          (el) => el.textContent.includes('App.tsx') && el.getAttribute('aria-selected') === 'true'
        )
      );
      const geometry = await page.locator('[data-floe-surface-part="tab"]').evaluateAll((tabs) =>
        tabs.map((el) => {
          const rect = el.getBoundingClientRect();
          const style = getComputedStyle(el);
          const content = [...el.children].filter(
            (child) =>
              getComputedStyle(child).position !== 'absolute' &&
              child.getBoundingClientRect().height > 0
          );
          return {
            label: el.textContent,
            marker: getComputedStyle(el, '::after').content,
            edge: style.borderBottomColor,
            top: style.borderTopWidth,
            bottom: style.borderBottomWidth,
            offsets: content.map((child) => {
              const box = child.getBoundingClientRect();
              return box.y + box.height / 2 - rect.y - rect.height / 2;
            }),
          };
        })
      );
      assert(geometry.length > 8, 'all catalog tab variations were measured');
      for (const item of geometry) {
        assert.equal(item.marker, 'none', item.label + ' has no default underline');
        assert.equal(item.edge, 'rgba(0, 0, 0, 0)', item.label + ' has no painted bottom edge');
        assert.equal(item.top, item.bottom, item.label + ' has balanced face borders');
        for (const offset of item.offsets)
          assert(Math.abs(offset) <= 0.5, item.label + ' centers its label/icon');
      }
      await page.getByRole('button', { name: 'Close App.tsx', exact: true }).click();
      await tab.waitFor({ state: 'detached' });
      await page.getByRole('button', { name: 'Add new tab', exact: true }).click();
      await page.getByRole('tab', { name: /NewFile/ }).waitFor();
      const files = page.getByRole('tablist', { name: 'Open files' });
      await files.getByRole('tab').first().focus();
      for (const count of [2, 1, 0]) {
        await page.keyboard.press('Delete');
        assert.equal(await files.getByRole('tab').count(), count);
      }
      assert(await page.getByRole('button', { name: 'Add new tab' }).evaluate((button) => button.matches(':focus')));
      await page.keyboard.press('Enter');
      await files.getByRole('tab', { name: /NewFile/, selected: true }).waitFor();
      const summary = page.getByRole('tablist', { name: 'Workspace summary' });
      await page.setViewportSize({ width: 320, height: 900 });
      const arrow = summary.locator('..').getByRole('button', { name: 'Scroll right' });
      await arrow.waitFor();
      await page.setViewportSize({ width: 390, height: 900 });
      await arrow.waitFor({ state: 'detached' });
      const overflow = page.getByRole('tablist', { name: 'Scrollable tabs' });
      await overflow.getByRole('tab').first().focus();
      await page.keyboard.press('End');
      const last = overflow.getByRole('tab', { name: 'Tab 15', selected: true });
      await last.waitFor();
      assert(await last.evaluate((element) => {
        const rail = element.parentElement.getBoundingClientRect();
        const box = element.getBoundingClientRect();
        return element.matches(':focus-visible') && getComputedStyle(element).boxShadow.includes('inset') &&
          box.left >= rail.left - 1 && box.right <= rail.right + 1;
      }));
      await page.emulateMedia({ forcedColors: 'active' });
      assert(await last.evaluate((element) => getComputedStyle(element).outlineStyle === 'solid' &&
        getComputedStyle(element).backgroundColor !== getComputedStyle(element.previousElementSibling).backgroundColor));
      await page.emulateMedia({ forcedColors: 'none' });
    }
  }
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(new URL('?view=showcase&section=ui-pagination', baseURL).href);
    const pages = page.getByRole('navigation', { name: 'Pagination', exact: true });
    await pages.first().waitFor();
    assert.equal(await pages.count(), 8);
    assert(await pages.evaluateAll((groups) => groups.every((group) =>
      new Set([...group.querySelectorAll('button')].map((button) => button.offsetTop)).size === 1
    )), `pagination arrows stay with page numbers at ${width}`);
    await pages.first().getByRole('button', { name: 'Next page' }).click();
    assert.equal(await pages.first().locator('[aria-current="page"]').textContent(), '2');
    assert.equal(await pages.nth(1).locator('[aria-current="page"]').textContent(), '1');
    await page.goto(new URL('?view=showcase&section=ui-stepper', baseURL).href);
    const steps = page.getByRole('navigation', { name: 'Progress' }).first();
    await steps.getByRole('button', { name: 'Review' }).click();
    assert.equal(await steps.locator('[aria-current="step"] [data-floe-step-state]').getAttribute('data-floe-step-state'), 'current');
    assert(await steps.locator('[data-floe-step-state]').evaluateAll((items) => items.every((item) => {
      const label = item.parentElement.nextElementSibling.getBoundingClientRect();
      const circle = item.getBoundingClientRect();
      return Math.abs(label.left + label.width / 2 - circle.left - circle.width / 2) <= 0.5;
    })), `step labels align to their own nodes at ${width}`);
  }
  await page.goto(new URL('?view=showcase&section=ui-segmented-control', baseURL).href);
  const json = page.getByRole('radio', { name: 'JSON', exact: true });
  await json.click();
  assert.equal(await json.getAttribute('aria-checked'), 'true');
  assert(await page.locator('.floe-segmented-control').evaluateAll((controls) => controls.every((rail) => {
    const buttons = rail.querySelectorAll('button');
    return rail.getBoundingClientRect().right - buttons[buttons.length - 1].getBoundingClientRect().right < 8;
  })), 'the segmented rail ends at the last choice');
  for (const mode of ['light', 'dark']) {
    for (const width of [390, 430, 768, 1280, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.goto(
        new URL('?view=showcase&section=scenarios&scenario=compositions&mode=' + mode, baseURL).href
      );
      await page.getByRole('heading', { name: 'Everyday building blocks' }).waitFor();
      const layout = await page.locator('.scenario-gallery').evaluate((root) => {
        const cards = [...root.querySelectorAll('[data-floe-card-variant]')];
        return {
          count: cards.length,
          overflows: cards
            .filter((card) => card.scrollWidth > card.clientWidth + 1)
            .map((card) => card.querySelector('h3').textContent),
          gaps: [...root.children].flatMap((column) =>
            [...column.children]
              .slice(1)
              .map(
                (card, index) =>
                  card.getBoundingClientRect().top -
                  column.children[index].getBoundingClientRect().bottom
              )
          ),
        };
      });
      assert.equal(layout.count, 9, 'all working compositions remain present');
      assert.deepEqual(
        layout.overflows,
        [],
        'cards keep their contents within the visible boundary'
      );
      // Compare vertical neighbors only. The final group becomes two columns on tablet.
      assert(
        layout.gaps.filter((gap) => gap >= 0).every((gap) => Math.abs(gap - 20) <= 1),
        'cards keep a consistent vertical gutter'
      );
      const gallery = page.locator('.scenario-gallery');
      const form = gallery.locator('.scenario-project-form');
      const name = form.getByRole('textbox', { name: 'Project name', exact: true });
      const submit = form.getByRole('button', { name: 'Create project', exact: true });
      const context = `${mode} project form at ${width}`;
      await checkFieldSpacing(form, 2, context);
      await form.getByText('Project name', { exact: true }).click();
      assert(await name.evaluate((input) => input.matches(':focus')), `${context}: label focuses input`);
      await submit.click();
      await form.getByRole('alert').waitFor();
      await checkFieldSpacing(form, 2, `${context} with validation error`);
      await name.fill('a-very-long-project-name-that-wraps-inside-its-card');
      const before = await gallery.boundingBox();
      const fieldBefore = await name.boundingBox();
      await submit.click();
      await form.locator('button[aria-busy="true"]').waitFor();
      await checkFieldSpacing(form, 2, `${context} while saving`);
      assert.deepEqual(await name.boundingBox(), fieldBefore, `${context}: stable pending geometry`);
      await page
        .getByText('a-very-long-project-name-that-wraps-inside-its-card', { exact: true })
        .waitFor();
      const after = await gallery.boundingBox();
      await checkFieldSpacing(form, 2, `${context} after saving`);
      assert.deepEqual(await name.boundingBox(), fieldBefore, `${context}: stable completed geometry`);
      assert.equal(before.width, after.width, 'long project names do not widen the gallery');
    }
  }
  assert.deepEqual(errors, [], 'showcase has no browser errors');
  console.log('Demo visual refinement browser acceptance passed');
} finally {
  await browser.close();
}
