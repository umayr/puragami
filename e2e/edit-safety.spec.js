import { encodeDesignHash } from '../src/share.js';
import { createDefaultProject } from '../src/engine/project.js';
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
    if (chunk === 'FilamentPicker') {
      await openSection(page, 'Palette');
      await page.getByRole('button', { name: 'Match filament colours' }).click();
    }
    if (chunk === 'PlateExport')
      await page.getByRole('button', { name: 'Export parts', exact: true }).click();
    await expect(page.getByRole('alert').filter({ hasText: `${name} unavailable` })).toBeVisible();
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

test('fragment transitions commit pending local edits before Back and Forward', async ({
  page,
}) => {
  await page.goto('/');
  await openSection(page, 'Project settings');
  await expect(page.getByText('Saved locally', { exact: true })).toBeVisible();
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  await page.getByLabel('Project title').fill('Fragment draft');
  await page.evaluate((hash) => {
    location.hash = hash;
  }, encodeDesignHash(createDefaultProject()));
  await expect(page.getByText('Shared copy', { exact: true })).toBeVisible();
  await page.evaluate(() => history.back());
  await expect(page.getByText('Saved locally', { exact: true })).toBeVisible();
  await openSection(page, 'Project settings');
  await expect(page.getByLabel('Project title')).toHaveValue('Fragment draft');
  await page.evaluate(() => history.forward());
  await expect(page.getByText('Shared copy', { exact: true })).toBeVisible();
});

test('shared drafts guard reload and cancelled traversals preserve both destinations', async ({
  page,
  browserName,
}) => {
  // Exercise the history.state fallback as well as native navigation indices.
  if (browserName === 'firefox')
    await page.addInitScript(() =>
      Object.defineProperty(window, 'navigation', { value: undefined }),
    );
  const shared = (title) => encodeDesignHash({ ...createDefaultProject(), title });
  const a = shared('Shared A'),
    b = shared('Shared B');
  const hash = () => page.evaluate(() => location.hash);
  const title = page.getByLabel('Project title');
  const guarded = () =>
    page.evaluate(() => !window.dispatchEvent(new Event('beforeunload', { cancelable: true })));
  await page.goto('/');
  await expect(page.getByText('Saved locally', { exact: true })).toBeVisible();
  for (const target of [a, b]) {
    await page.evaluate((h) => {
      location.hash = h;
    }, target);
    // Navigation switches designs asynchronously; wait for the remount before opening sections.
    await expect(title).toHaveValue(target === a ? 'Shared A' : 'Shared B');
    await openSection(page, 'Project settings');
  }
  await page.evaluate(() => history.back());
  await expect(title).toHaveValue('Shared A');
  await openSection(page, 'Project settings');
  expect(await guarded()).toBe(false);
  await title.fill('Unsaved shared draft');
  expect(await guarded()).toBe(true);
  if (browserName === 'chromium') {
    const warning = page.waitForEvent('dialog').then(async (d) => {
      await d.dismiss();
      return d.type();
    });
    await page.evaluate(() => location.reload());
    expect(await warning).toBe('beforeunload');
  }
  const traverse = async (direction, discard) => {
    const dialog = page.waitForEvent('dialog').then(async (d) => {
      if (discard) await d.accept();
      else await d.dismiss();
      return d.type();
    });
    await page.evaluate((n) => history.go(n), direction);
    expect(await dialog).toBe('confirm');
  };
  for (const direction of [-1, 1]) {
    await traverse(direction, false);
    await expect.poll(hash).toBe(a);
    await expect(title).toHaveValue('Unsaved shared draft');
    await traverse(direction, true);
    if (direction === -1) {
      await expect(page.getByText('Saved locally', { exact: true })).toBeVisible();
      await openSection(page, 'Project settings');
      await expect(title).not.toHaveValue('Unsaved shared draft');
      await page.evaluate(() => history.forward());
      await expect(title).toHaveValue('Shared A');
      await openSection(page, 'Project settings');
      await title.fill('Unsaved shared draft');
    } else {
      await expect.poll(hash).toBe(b);
      await expect(title).toHaveValue('Shared B');
      await openSection(page, 'Project settings');
    }
  }
});

test('a failed fragment save can be cancelled without losing the draft', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'indexedDB', { value: undefined }));
  await page.goto('/');
  await openSection(page, 'Project settings');
  await page.getByLabel('Project title').fill('Keep unsaved');
  const confirmation = page.waitForEvent('dialog').then(async (dialog) => {
    await dialog.dismiss();
    return dialog.type();
  });
  await page.evaluate((hash) => {
    location.hash = hash;
  }, encodeDesignHash(createDefaultProject()));
  expect(await confirmation).toBe('confirm');
  await expect.poll(() => page.evaluate(() => location.hash)).toBe('');
  await expect(page.getByLabel('Project title')).toHaveValue('Keep unsaved');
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
  await expect(page.getByRole('alert').filter({ hasText: 'Package exceeds budget' })).toBeVisible();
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
    await openSection(tab, 'Palette');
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
  await openSection(page, 'Palette');
  await page.getByRole('button', { name: 'Match filament colours' }).click();
  await page.getByRole('button', { name: 'Suggest palette' }).click();
  await expect(page.getByRole('button', { name: 'Apply suggested colours' })).toBeVisible();
  await page.getByRole('button', { name: 'Add colour' }).click();
  await expect(page.getByRole('button', { name: 'Apply suggested colours' })).toHaveCount(0);
});
