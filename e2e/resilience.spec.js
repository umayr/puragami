import { test, expect } from '@playwright/test';
import { downloaded, openSection, ready, setNumber } from './helpers.js';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await ready(page);
});

test('export cancellation at the stress limit recovers the editor', async ({ page }) => {
  await openSection(page, 'Print profile');
  await page.getByLabel('Engrave rear IDs', { exact: true }).uncheck();
  await setNumber(page, 'Rows', 100);
  await setNumber(page, 'Columns', 100);
  await ready(page);
  await page.getByRole('button', { name: 'Export parts', exact: true }).click();
  await page.getByRole('button', { name: 'Download package' }).click();
  await page.getByRole('button', { name: 'Cancel export', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Download package' })).toBeVisible();
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await setNumber(page, 'Rows', 2);
  await setNumber(page, 'Columns', 2);
  await ready(page);
  await expect(page.getByLabel('Rows value', { exact: true })).toHaveValue('2');
  await expect(page.getByRole('button', { name: 'Inspect first tile', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'Inspect first tile', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Export selected STL', exact: true }),
  ).toBeEnabled();
});

test('local editor waits for the saved project before exposing edit controls', async ({ page }) => {
  await openSection(page, 'Project settings');
  await page.getByLabel('Project title').fill('Previously saved design');
  await expect(page.getByText('Saved locally', { exact: true })).toBeVisible();
  await page.addInitScript(() => {
    const open = IDBFactory.prototype.open;
    const pending = [];
    window.releaseDatabase = () => pending.splice(0).forEach((release) => release());
    IDBFactory.prototype.open = function (...args) {
      const request = open.apply(this, args);
      request.addEventListener(
        'success',
        (event) => {
          event.stopImmediatePropagation();
          pending.push(() => request.onsuccess?.call(request, event));
        },
        { once: true },
      );
      return request;
    };
    window.databasePending = () => pending.length > 0;
  });
  await page.reload();
  await page.waitForFunction(() => window.databasePending());
  await expect(page.getByRole('status')).toHaveText('Opening local project…');
  await expect(page.getByRole('button', { name: 'Randomize design' })).toHaveCount(0);
  await page.evaluate(() => window.releaseDatabase());
  await openSection(page, 'Project settings');
  await expect(page.getByLabel('Project title')).toHaveValue('Previously saved design');
});

test('unreadable spool library stays intact until confirmed reset', async ({ page }) => {
  const key = 'puragami.own-filaments.v1',
    raw = '[{"name":"unreadable entry"}]';
  await page.evaluate(([key, raw]) => localStorage.setItem(key, raw), [key, raw]);
  await openSection(page, 'Palette');
  await page.getByRole('button', { name: 'Match filament colours' }).click();
  await page.getByLabel('Filament source').selectOption('own');
  await page.getByText('Manage my spools (0)').click();
  await expect(page.getByRole('button', { name: 'Save spool locally' })).toBeDisabled();
  await page.getByLabel('Spool make').fill('Maker');
  await page.getByLabel('Spool colour name').fill('Blue');
  await page.getByLabel('Spool colour name').press('Enter');
  const reset = page.getByRole('button', { name: 'Reset saved spool list' });
  page.once('dialog', (dialog) => dialog.dismiss());
  await reset.click();
  expect(await page.evaluate((key) => localStorage.getItem(key), key)).toBe(raw);
  page.once('dialog', (dialog) => dialog.accept());
  await reset.click();
  await expect(page.getByRole('button', { name: 'Save spool locally' })).toBeEnabled();
  // The original remains available as a backup; reopening reads the committed empty IDB library.
  await page.getByRole('button', { name: 'Hide filament palette' }).click();
  await openSection(page, 'Palette');
  await page.getByRole('button', { name: 'Match filament colours' }).click();
  await page.getByLabel('Filament source').selectOption('own');
  await page.getByText('Manage my spools (0)').click();
  await expect(page.getByRole('button', { name: 'Save spool locally' })).toBeEnabled();
  expect(await page.evaluate((key) => localStorage.getItem(key), key)).toBe(raw);
});

test('unsupported autosave is preserved until explicit recovery', async ({ page }) => {
  await expect(page.getByText('Saved locally', { exact: true })).toBeVisible();
  await page.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const r = indexedDB.open('relief-studio', 1);
      r.onsuccess = () => resolve(r.result);
      r.onerror = reject;
    });
    await new Promise((resolve, reject) => {
      const tx = db.transaction('projects', 'readwrite');
      tx.objectStore('projects').put(
        { schemaVersion: 99, title: 'Original future project' },
        'autosave',
      );
      tx.oncomplete = resolve;
      tx.onerror = reject;
    });
    db.close();
  });
  await page.reload();
  await ready(page);
  await expect(page.getByText('Autosave needs recovery', { exact: true })).toBeVisible();
  await (
    await openSection(page, 'Project settings').then(() => page.getByLabel('Project title'))
  ).fill('New working copy');
  await expect(page.getByText('Autosave needs recovery', { exact: true })).toBeVisible();
  const original = await downloaded(page, () =>
    page.getByRole('button', { name: 'Download original autosave' }).click(),
  );
  expect(JSON.parse(original.bytes.toString()).schemaVersion).toBe(99);
  const stored = await page.evaluate(async () => {
    const db = await new Promise((resolve) => {
      const r = indexedDB.open('relief-studio', 1);
      r.onsuccess = () => resolve(r.result);
    });
    const value = await new Promise((resolve) => {
      const r = db.transaction('projects').objectStore('projects').get('autosave');
      r.onsuccess = () => resolve(r.result);
    });
    db.close();
    return value;
  });
  expect(stored.schemaVersion).toBe(99);
});

test('a stale tab keeps its draft without replacing a newer autosave', async ({
  page,
  context,
}) => {
  await expect(page.getByText('Saved locally', { exact: true })).toBeVisible();
  const stale = await context.newPage();
  await stale.goto('/');
  await expect(stale.getByText('Saved locally', { exact: true })).toBeVisible();
  await openSection(page, 'Project settings');
  await page.getByLabel('Project title').fill('First tab version');
  await expect(page.getByText('Saved locally', { exact: true })).toBeVisible();
  await openSection(stale, 'Project settings');
  await stale.getByLabel('Project title').fill('Second tab draft');
  await expect(stale.getByRole('alert').filter({ hasText: 'Another tab saved' })).toBeVisible();
  const draft = await downloaded(stale, () =>
    stale.getByRole('button', { name: 'Save', exact: true }).click(),
  );
  expect(JSON.parse(draft.bytes.toString()).title).toBe('Second tab draft');
  stale.once('dialog', (dialog) => dialog.accept());
  await stale.reload();
  await openSection(stale, 'Project settings');
  await expect(stale.getByLabel('Project title')).toHaveValue('First tab version');
});

test('worker failure disables stale exports and retry restores them', async ({ page }) => {
  await page.addInitScript(() => {
    const Original = window.Worker;
    window.Worker = class extends Original {
      postMessage(data, ...rest) {
        if (data.type === 'generate' && window.__failNextGeneration) {
          window.__failNextGeneration = false;
          queueMicrotask(() =>
            this.dispatchEvent(
              new ErrorEvent('error', { cancelable: true, message: 'Injected worker failure' }),
            ),
          );
          return;
        }
        return super.postMessage(data, ...rest);
      }
    };
  });
  await page.reload();
  await ready(page);
  await page.getByRole('button', { name: 'Inspect first tile' }).click();
  await page.evaluate(() => {
    window.__failNextGeneration = true;
  });
  await setNumber(page, 'Rows', 3);
  await expect(page.getByRole('alert').filter({ hasText: 'worker stopped' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Export selected STL' })).toBeDisabled();
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  await ready(page);
  await expect(page.getByRole('button', { name: 'Export selected STL' })).toBeEnabled();
});

test('sidebar responds to drag and keyboard and restores saved width after reload', async ({
  page,
}) => {
  const handle = page.getByRole('separator', { name: 'Resize design sidebar' });
  const sidebar = page.getByRole('complementary', { name: 'Design controls' });
  const width = async () => Math.round((await sidebar.boundingBox()).width);
  await expect.poll(width).toBe(340);
  const bounds = await handle.boundingBox();
  const x = bounds.x + bounds.width / 2,
    y = bounds.y + bounds.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 112, y, { steps: 8 });
  await page.mouse.up();
  await expect.poll(width).toBe(452);
  await handle.focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(width).toBe(468);
  await page.reload();
  await ready(page);
  await expect.poll(width).toBe(468);
  await page.setViewportSize({ width: 850, height: 760 });
  await expect.poll(width).toBe(430);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await expect.poll(width).toBe(468);
  await handle.focus();
  await page.keyboard.press('Home');
  await expect(handle).toHaveAttribute('aria-valuenow', '240');
  await page.keyboard.press('End');
  await expect(handle).toHaveAttribute('aria-valuenow', '560');
  await handle.dblclick();
  await expect.poll(width).toBe(340);
});

test('compact editor keeps actions accessible, with drawer focus returning on Escape', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 675 });
  await page.goto('/');
  for (const name of ['Share design', 'Export parts', 'Open controls'])
    await expect(page.getByRole('button', { name, exact: true })).toBeInViewport({ ratio: 1 });
  const trigger = page.getByRole('button', { name: 'Open controls' });
  await trigger.click();
  await expect(page.getByRole('button', { name: 'Close controls' })).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(
    page.locator('#design-sidebar summary').filter({ hasText: 'Project settings' }),
  ).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Close controls' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test('export actions stay in place while plate options load', async ({ page }) => {
  let release;
  const loaded = new Promise((resolve) => (release = resolve));
  await page.route('**/assets/PlateExport-*.js', async (route) => {
    await loaded;
    await route.continue();
  });
  await page.goto('/');
  await ready(page);
  await page.getByRole('button', { name: 'Export parts', exact: true }).click();
  const action = page.getByRole('button', { name: 'Download package' });
  await expect(page.getByText('Loading plate options')).toBeVisible();
  const before = await action.boundingBox();
  release();
  await expect(page.getByRole('button', { name: 'Download 3MF plates' })).toBeVisible();
  expect(await action.boundingBox()).toEqual(before);
});

test('preview tools stay usable when WebGL2 is unavailable', async ({ page }) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      return /webgl/i.test(type) ? null : getContext.call(this, type, ...rest);
    };
  });
  await page.goto('/');
  await ready(page);
  await expect(page.getByRole('alert').filter({ hasText: '3D preview unavailable' })).toBeVisible();
  // The fallback must not cover the measurements or camera tools.
  const summary = page.getByLabel('Design measurements');
  expect(
    await summary.evaluate((el) => {
      // The HUD ignores pointer events; enable them only for this hit test.
      const hud = el.parentElement,
        r = el.getBoundingClientRect();
      hud.style.pointerEvents = 'auto';
      const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      hud.style.pointerEvents = '';
      return el.contains(hit);
    }),
  ).toBe(true);
  await page
    .getByRole('button', { name: 'Maximize preview', exact: true })
    .click({ timeout: 5000 });
  await expect(page.getByRole('button', { name: 'Exit maximized preview' })).toBeVisible();
});
