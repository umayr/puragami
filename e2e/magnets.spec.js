import { test, expect } from '@playwright/test';
import { strFromU8, unzipSync } from 'fflate';
import { createDefaultProject } from '../src/engine/project.js';
import { downloaded, openSection, ready, setNumber } from './helpers.js';

test('magnet pockets are configured in the print profile and reported in the package', async ({
  page,
}) => {
  await page.goto('/');
  const source = createDefaultProject();
  Object.assign(source.layout, { rows: 2, columns: 2 });
  await page.getByLabel('Open project file', { exact: true }).setInputFiles({
    name: 'magnets.puragami.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(source)),
  });
  await expect(page.getByText('4 parts', { exact: true })).toBeVisible();
  await ready(page);

  await openSection(page, 'Print profile');
  await page.getByLabel('Magnet pockets', { exact: true }).check();
  // The default 2 mm base is too thin for 2 mm magnets; the profile says how to fix it.
  await expect(
    page.getByText(/at least 2\.8 mm \(currently 2 mm; raise Shape › Base thickness\)/),
  ).toBeVisible();
  await openSection(page, 'Shape');
  await setNumber(page, 'Base thickness', 3);
  await openSection(page, 'Print profile');
  await expect(page.getByText(/at least 2\.8 mm\s*\. Print one test part/)).toBeVisible();
  await ready(page);

  await page.getByRole('button', { name: 'Export parts', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Export parts' });
  await expect(dialog).toContainText('Each part gets a 6 × 2 mm magnet pocket where it fits.');
  const zip = await downloaded(page, () =>
    dialog.getByRole('button', { name: 'Download package' }).click(),
  );
  const files = unzipSync(zip.bytes);
  const manifest = JSON.parse(strFromU8(files['manifest.json']));
  expect(manifest.magnets).toEqual({ diameter: 6, thickness: 2, placed: 4, missing: 0 });
  expect(strFromU8(files['README.txt'])).toContain('Magnet pockets: 4 of 4 part(s)');
});
