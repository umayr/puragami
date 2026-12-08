import { test, expect } from '@playwright/test';
import { downloaded, openSection, ready } from './helpers.js';

for (const [chunk, name] of [
  ['FilamentPicker', 'Filament picker'],
  ['PlateExport', 'Plate options'],
  ['Viewport', '3D preview'],
]) {
  test(`missing ${chunk} does not prevent project download`, async ({ page }) => {
    await page.route(`**/assets/${chunk}-*.js`, (route) => route.abort());
    await page.goto('/');
    await openSection(page, 'Project settings');
    await page.getByLabel('Project title').fill('Still editable');
    if (chunk === 'FilamentPicker')
      await page.getByRole('button', { name: 'Match filament colours' }).click();
    if (chunk === 'PlateExport')
      await page.getByRole('button', { name: 'Export parts', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText(`${name} unavailable`);
    if (chunk === 'PlateExport') {
      await page.keyboard.press('Escape');
      await expect(page.getByRole('button', { name: 'Export parts', exact: true })).toBeFocused();
    }
    const draft = await downloaded(page, () =>
      page.getByRole('button', { name: 'Save', exact: true }).click(),
    );
    expect(JSON.parse(draft.bytes.toString()).title).toBe('Still editable');
  });
}

test('pending local edits guard navigation until committed', async ({ page, browserName }) => {
  await page.goto('/');
  await openSection(page, 'Project settings');
  await expect(page.getByText('Saved locally', { exact: true })).toBeVisible();
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  await page.getByLabel('Project title').fill('Keep pending draft');
  const guarded = () =>
    page.evaluate(() => !window.dispatchEvent(new Event('beforeunload', { cancelable: true })));
  expect(await guarded()).toBe(true);
  if (browserName === 'chromium') {
    await Promise.all([
      page.waitForEvent('dialog').then(async (dialog) => {
        const type = dialog.type();
        await dialog.dismiss();
        expect(type).toBe('beforeunload');
      }),
      page.evaluate(() => location.reload()),
    ]);
    await expect(page.getByLabel('Project title')).toHaveValue('Keep pending draft');
  }
  // The debounce clock is frozen. Hiding the document should still start the write.
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.getByText('Saved locally', { exact: true })).toBeVisible();
  expect(await guarded()).toBe(false);
  await page.reload();
  await openSection(page, 'Project settings');
  await expect(page.getByLabel('Project title')).toHaveValue('Keep pending draft');
});

test('failed package does not block the next plate download', async ({ page }) => {
  await page.addInitScript(() => {
    const Worker = window.Worker;
    window.Worker = class extends Worker {
      postMessage(message, ...rest) {
        if (message.type === 'export' && message.kind === 'package') {
          queueMicrotask(() =>
            this.dispatchEvent(
              new MessageEvent('message', {
                data: { type: 'error', id: message.id, message: 'Package exceeds budget' },
              }),
            ),
          );
          return;
        }
        super.postMessage(message, ...rest);
      }
    };
  });
  await page.goto('/');
  await ready(page);
  await page.getByRole('button', { name: 'Export parts', exact: true }).click();
  await page.getByRole('button', { name: 'Download package' }).click();
  await expect(page.getByRole('alert')).toHaveText('Package exceeds budget');
  const file = await downloaded(page, () =>
    page.getByRole('button', { name: 'Download this plate' }).click(),
  );
  expect(file.name).toMatch(/\.3mf$/);
});

test('two open spool libraries preserve concurrent additions and a stale removal', async ({
  page,
  context,
}) => {
  await context.addInitScript(() =>
    localStorage.setItem(
      'puragami.own-filaments.v1',
      JSON.stringify([
        {
          id: 'own:0000000000000001',
          name: 'Legacy',
          make: 'Test',
          material: 'PLA',
          colors: ['#ffaa00'],
        },
      ]),
    ),
  );
  const other = await context.newPage();
  for (const [tab, name] of [
    [page, 'Ruby'],
    [other, 'Amber'],
  ]) {
    await tab.goto('/');
    await tab.getByRole('button', { name: 'Match filament colours' }).click();
    await tab.getByLabel('Filament source').selectOption('own');
    await tab.getByText('Manage my spools (1)').click();
    await tab.getByLabel('Spool make').fill('Test');
    await tab.getByLabel('Spool colour name').fill(name);
  }
  await Promise.all(
    [page, other].map((tab) => tab.getByRole('button', { name: 'Save spool locally' }).click()),
  );
  const names = () =>
    page.evaluate(
      () =>
        new Promise((resolve, reject) => {
          const open = indexedDB.open('relief-studio', 1);
          open.onsuccess = () => {
            const db = open.result,
              req = db.transaction('projects').objectStore('projects').get('spools');
            req.onsuccess = () => {
              db.close();
              resolve((req.result ?? []).map((s) => s.name).sort());
            };
            req.onerror = () => reject(req.error);
          };
          open.onerror = () => reject(open.error);
        }),
    );
  await expect.poll(names).toEqual(['Amber', 'Legacy', 'Ruby']);
  await page.getByRole('button', { name: 'Remove Test · Ruby' }).click();
  await expect.poll(names).toEqual(['Amber', 'Legacy']);
});

test('changing current palette hides stale spool suggestions', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Match filament colours' }).click();
  await page.getByRole('button', { name: 'Suggest palette' }).click();
  await expect(page.getByRole('button', { name: 'Apply suggested colours' })).toBeVisible();
  await page.getByRole('button', { name: 'Add colour' }).click();
  await expect(page.getByRole('button', { name: 'Apply suggested colours' })).toHaveCount(0);
});
