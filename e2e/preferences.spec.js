import { test, expect } from '@playwright/test';
import { downloaded, openSection, ready, setNumber } from './helpers.js';

test('inches change displayed design sizes only and persist on this device', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  const hud = page.getByLabel('Design measurements');
  await expect(hud).toContainText('619 × 619 mm');

  await openSection(page, 'Project settings');
  await page.getByLabel('Display units', { exact: true }).selectOption('in');
  await expect(hud).toContainText('24.37 × 24.37 in');
  await openSection(page, 'Layout');
  await expect(page.getByRole('spinbutton', { name: 'Tile size value' })).toHaveValue('1.181');
  // Printer settings stay in millimetres, like slicers.
  await openSection(page, 'Print profile');
  await expect(page.getByRole('spinbutton', { name: 'Bed width value' })).toHaveValue('220');

  // 1.5 in tiles: 20 × 38.1 mm + 19 × 1 mm gaps = 781 mm = 30.75 in.
  await setNumber(page, 'Tile size', 1.5);
  await expect(hud).toContainText('30.75 × 30.75 in');
  await ready(page);

  // The project itself is stored in millimetres.
  const saved = await downloaded(page, () =>
    page.getByRole('button', { name: 'Save', exact: true }).click(),
  );
  expect(JSON.parse(saved.bytes.toString()).layout.tileSize).toBeCloseTo(38.1, 6);

  await expect(page.getByText('Saved locally', { exact: true })).toBeVisible();
  await page.reload();
  await ready(page);
  await expect(page.getByLabel('Design measurements')).toContainText('30.75 × 30.75 in');
});

test('first-run guide explains the workflow once per device', async ({ page }) => {
  await page.goto('/');
  const guide = page.getByRole('region', { name: 'How Puragami works' });
  await expect(guide.getByRole('listitem')).toHaveCount(4);
  await guide.getByRole('button', { name: 'Got it' }).click();
  await expect(guide).toHaveCount(0);
  await page.reload();
  await ready(page);
  await expect(page.getByRole('region', { name: 'How Puragami works' })).toHaveCount(0);
});
