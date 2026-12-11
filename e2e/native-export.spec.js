import { test, expect } from '@playwright/test';
import { unzipSync, strFromU8, strToU8, zipSync } from 'fflate';
import { createDefaultProject, reassignColours } from '../src/engine/project.js';
import { downloaded, ready } from './helpers.js';

test('optional native mixed plates use template filaments and download individually', async ({
  page,
}) => {
  await page.goto('/');
  const source = createDefaultProject();
  Object.assign(source.layout, { rows: 2, columns: 2 });
  source.palette.colors = ['#b06040', '#008abd'];
  await page.getByLabel('Open project file', { exact: true }).setInputFiles({
    name: 'mixed.puragami.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(reassignColours(source, 'position'))),
  });
  await expect(page.getByText('4 parts', { exact: true })).toBeVisible();
  await ready(page);
  await page.getByRole('button', { name: 'Export parts', exact: true }).click();
  const estimate = page.getByRole('region', { name: 'Filament estimate' });
  await expect(estimate).toContainText(/≈ \d+ g · \d+ m · ~\d+ (min|h) printing/);
  await expect(estimate.getByRole('listitem')).toHaveText([
    /Colour 1\s*2 parts · ≈ \d+ g/,
    /Colour 2\s*2 parts · ≈ \d+ g/,
  ]);
  const format = page.getByLabel('Plate format', { exact: true });
  await expect(format).toHaveValue('portable');
  await page.getByLabel('Group plates', { exact: true }).selectOption('row');
  await expect(
    page.getByRole('img', { name: 'Packed plate 1, 2 parts', exact: true }),
  ).toBeVisible();
  await format.selectOption('bambu');
  await expect(
    page.getByRole('button', { name: 'Download this plate', exact: true }),
  ).toBeDisabled();
  const template = zipSync({
    'Metadata/project_settings.config': strToU8(
      JSON.stringify({
        printer_settings_id: 'A1 mini E2E',
        printable_area: ['0x0', '180x0', '180x180', '0x180'],
        printable_height: 180,
        nozzle_diameter: ['0.4'],
        filament_settings_id: ['Terra PLA', 'Blue PLA'],
        future_slicer_option: 'from a newer release',
      }),
    ),
    'Metadata/model_settings.config': strToU8('<config/>'),
  });
  const input = page.getByLabel('Load native template', { exact: true });
  await input.evaluate((element) => {
    const transfer = new DataTransfer();
    transfer.items.add(new File([new Uint8Array(16 * 1024 * 1024 + 1)], 'large.3mf'));
    element.files = transfer.files;
    element.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await expect(page.getByRole('alert').filter({ hasText: 'under 16 MiB' })).toBeVisible();
  await input.setInputFiles({
    name: 'wrong.3mf',
    mimeType: 'model/3mf',
    buffer: Buffer.from(zipSync({ '3D/3dmodel.model': strToU8('<model/>') })),
  });
  await expect(
    page.getByRole('alert').filter({ hasText: 'not a Bambu Studio project' }),
  ).toBeVisible();
  await input.setInputFiles({
    name: 'a1-mini.3mf',
    mimeType: 'model/3mf',
    buffer: Buffer.from(template),
  });
  await expect(page.getByText(/A1 mini E2E.*2 configured filament slots/)).toBeVisible();
  await expect(page.getByText('Template: a1-mini.3mf', { exact: true })).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'not recognised' })).toContainText(
    '1 setting not recognised (likely from a newer slicer) was left out; the slicer will use its defaults: future_slicer_option.',
  );
  await page.getByLabel('Group plates', { exact: true }).selectOption('mixed');
  await expect(
    page.getByRole('button', { name: 'Download this plate', exact: true }),
  ).toBeDisabled();
  await page.getByLabel('Filament slot for colour 1', { exact: true }).selectOption('2');
  await page.getByLabel('Filament slot for colour 2', { exact: true }).selectOption('1');
  await expect(
    page.getByRole('img', { name: 'Packed plate 1, 4 parts', exact: true }),
  ).toBeVisible();
  const artifact = await downloaded(page, () =>
    page.getByRole('button', { name: 'Download this plate', exact: true }).click(),
  );
  expect(artifact.name).toMatch(/plate-001-mixed-bambu\.3mf$/);
  const pkg = unzipSync(artifact.bytes);
  expect(strFromU8(pkg['Metadata/model_settings.config'])).toMatch(/key="extruder" value="2"/);
  expect(strFromU8(pkg['Metadata/project_settings.config'])).toContain('A1 mini E2E');
  await format.selectOption('prusa');
  const prusaTemplate = zipSync({
    'Metadata/Slic3r_PE.config': strToU8(
      '; printer_settings_id = MK4S E2E\n; printer_technology = FFF\n; bed_shape = 0x0,250x0,250x210,0x210\n; max_print_height = 220\n; nozzle_diameter = 0.4,0.4\n',
    ),
    'Metadata/Slic3r_PE_model.config': strToU8('<config/>'),
  });
  await page
    .getByLabel('Load native template', { exact: true })
    .setInputFiles({ name: 'mk4s.3mf', mimeType: 'model/3mf', buffer: Buffer.from(prusaTemplate) });
  await page.getByLabel('Filament slot for colour 1', { exact: true }).selectOption('1');
  await page.getByLabel('Filament slot for colour 2', { exact: true }).selectOption('2');
  const prusaFile = await downloaded(page, () =>
    page.getByRole('button', { name: 'Download this plate', exact: true }).click(),
  );
  const prusa3MF = unzipSync(prusaFile.bytes);
  expect(prusaFile.name).toMatch(/plate-001-mixed-prusa\.3mf$/);
  expect(strFromU8(prusa3MF['Metadata/Slic3r_PE.config'])).toContain(
    '; printer_settings_id = MK4S E2E',
  );
  expect(strFromU8(prusa3MF['Metadata/Slic3r_PE_model.config'])).toContain(
    'key="extruder" value="2"',
  );
});
