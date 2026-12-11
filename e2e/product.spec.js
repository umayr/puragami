import { test, expect } from '@playwright/test';
import { strFromU8, unzipSync } from 'fflate';
import { decodeDesignHash } from '../src/share.js';
import { downloaded, openSection, ready, setNumber, watchPageFailures } from './helpers.js';

const projectName = 'Coral Shoal — print study';

async function heightMap(page) {
  const base64 = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 32;
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, 16, 32);
    context.fillStyle = '#444';
    context.fillRect(16, 0, 16, 32);
    return canvas.toDataURL().split(',')[1];
  });
  return { name: 'height-map.png', mimeType: 'image/png', buffer: Buffer.from(base64, 'base64') };
}

test('design, share, save and fabricate a relief from the showcase', async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(90000);
  const failures = watchPageFailures(page, new URL(baseURL).origin);
  const button = (name) => page.getByRole('button', { name, exact: true });
  const exportDialog = page.getByRole('dialog', { name: 'Export parts' });
  let source, project, shareURL;

  await test.step('open a design and edit its geometry and print profile', async () => {
    await page.goto('/showcase.html');
    await page.getByRole('link', { name: /Coral Shoal/ }).click();
    await ready(page);
    await expect(page.getByText('Shared copy · Save to keep edits')).toBeVisible();
    const footprint = page.getByLabel('Footprint', { exact: true });
    const gap = page.getByRole('spinbutton', { name: 'Gap value' });
    await expect(footprint).toHaveValue('organic');
    await expect(gap).toHaveValue('0.25');
    await footprint.selectOption('circle');
    await expect(gap).toHaveValue('0.5');
    await button('Undo').click();
    await expect(footprint).toHaveValue('organic');
    await expect(gap).toHaveValue('0.25');
    await setNumber(page, 'Rows', 3);
    await setNumber(page, 'Columns', 3);
    await setNumber(page, 'Cell seed', 927);
    await expect(page.getByLabel('Shape', { exact: true })).toHaveValue('flared');
    await setNumber(page, 'Rim tilt', 0.5);
    await openSection(page, 'Pattern');
    await page.getByLabel('Pattern', { exact: true }).selectOption('height-map');
    await page.getByLabel('Load height map image').setInputFiles(await heightMap(page));
    await page.getByLabel('Height bands').selectOption('6');
    await openSection(page, 'Print profile');
    await page.getByLabel('Printer', { exact: true }).selectOption('a1-mini');
    await ready(page);
  });

  await test.step('match filament, save a private spool, and change colour distribution', async () => {
    await openSection(page, 'Palette');
    await button('Match filament colours').click();
    await expect(page.getByText(/nominal swatches from/)).toBeVisible();
    await page.getByLabel('Make', { exact: true }).selectOption('Bambu Lab');
    await page.getByLabel('Palette target').selectOption('Warm reef');
    await button('Suggest palette').click();
    await expect(page.getByRole('list', { name: 'Suggested filaments' })).toContainText(
      'Bambu Lab',
    );
    await button('Apply suggested colours').click();
    await page.getByLabel('Filament source').selectOption('own');
    await page.getByText('Manage my spools (0)').click();
    await page.getByLabel('Spool make').fill('Local test');
    await page.getByLabel('Spool colour name').fill('Private swatch');
    await button('Save spool locally').click();
    await expect(page.getByRole('list', { name: 'My spools' })).toContainText('Private swatch');
    await button('Hide filament palette').click();
    await setNumber(page, 'Colour randomness', 0.65);
    const distribution = page.getByLabel('Colour distribution');
    await distribution.selectOption('clusters');
    await button('Undo').click();
    await expect(distribution).toHaveValue('scatter');
    await button('Redo').click();
    await expect(distribution).toHaveValue('clusters');
  });

  await test.step('use the canvas, inspect a tile, and download PNG and STL', async () => {
    await button('Maximize preview').click();
    await expect(button('Exit maximized preview')).toBeVisible();
    await button('Back').click();
    await expect(button('Back')).toHaveAttribute('aria-pressed', 'true');
    await button('Front').click();
    await button('Wireframe').click();
    await expect(button('Wireframe')).toHaveAttribute('aria-pressed', 'true');
    await button('Wireframe').click();
    await button('Exit maximized preview').click();
    await button('Inspect first tile').press('Enter');
    const inspector = page.getByRole('complementary', { name: 'Part inspector' });
    await expect(inspector.getByRole('heading')).toHaveText('R01-C01');
    const picker = page.getByLabel('Inspect part', { exact: true });
    await expect(picker).toBeFocused();
    await picker.press('ArrowRight');
    await expect(inspector.getByRole('heading')).toHaveText('R01-C02');
    const stl = await downloaded(page, () => button('Export selected STL').press('Enter'));
    expect(stl.name).toBe('R01-C02.stl');
    expect(stl.bytes.length).toBe(84 + stl.bytes.readUInt32LE(80) * 50);
    const png = await downloaded(page, () => button('Download PNG').click());
    expect(png.bytes.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    await button('Dismiss part inspector').click();
    await expect(inspector).toHaveCount(0);
  });

  await test.step('save project JSON and open a self-contained share link', async () => {
    await openSection(page, 'Project settings');
    await page.getByLabel('Project title').fill(projectName);
    await page.getByLabel('Project title').press('Tab');
    source = await downloaded(page, () => button('Save').click());
    project = JSON.parse(source.bytes.toString());
    expect(project).toMatchObject({
      title: projectName,
      layout: { rows: 3, columns: 3, cellSeed: 927, gap: 0.25 },
      print: { preset: 'a1-mini', spacing: 3 },
      shape: { family: 'flared', rimTilt: 0.5 },
      field: { type: 'height-map', levels: 6 },
      palette: { randomAmount: 0.65, randomStyle: 'clusters' },
    });
    expect(project.field.heightMap).toHaveLength(24 ** 2);
    expect(project.field.heightMap).toMatch(/^f+4+/);
    expect(project.palette.spools.some((id) => id?.startsWith('sm:'))).toBe(true);
    expect(source.bytes.toString()).not.toContain('Private swatch');
    await button('Share design').click();
    shareURL = await page.getByLabel('Design URL').inputValue();
    expect(decodeDesignHash(new URL(shareURL).hash)).toEqual(project);
    await page.keyboard.press('Escape');
    await expect(button('Share design')).toBeFocused();
    const guest = await browser.newContext();
    try {
      const copy = await guest.newPage();
      await copy.goto(shareURL);
      await ready(copy);
      await openSection(copy, 'Project settings');
      await expect(copy.getByLabel('Project title')).toHaveValue(projectName);
    } finally {
      await guest.close();
    }
  });

  await test.step('import the saved design into the local editor and verify autosave', async () => {
    await page.goto(new URL('/', baseURL).href);
    await page.getByLabel('Open project file').setInputFiles({
      name: source.name,
      mimeType: 'application/json',
      buffer: source.bytes,
    });
    await openSection(page, 'Project settings');
    await expect(page.getByLabel('Project title')).toHaveValue(projectName);
    await expect(page.getByText('Saved locally', { exact: true })).toBeVisible();
    await page.reload();
    await ready(page);
    await openSection(page, 'Project settings');
    await expect(page.getByLabel('Project title')).toHaveValue(projectName);
  });

  await test.step('package numbered parts and packed 3MF plates', async () => {
    await button('Export parts').click();
    const archive = unzipSync(
      (await downloaded(page, () => button('Download package').click())).bytes,
    );
    expect(JSON.parse(strFromU8(archive['project.json']))).toEqual(project);
    const manifest = JSON.parse(strFromU8(archive['manifest.json']));
    expect(manifest.parts).toHaveLength(9);
    expect(new Set(manifest.parts.map((part) => part.dimensions[0])).size).toBe(9);
    expect(strFromU8(archive['assembly-rear.svg'])).toContain('R01-C01');
    await exportDialog.getByLabel('Group plates').selectOption('mixed');
    const packed = unzipSync(
      (await downloaded(page, () => button('Download 3MF plates').click())).bytes,
    );
    const plan = JSON.parse(strFromU8(packed['manifest.json']));
    const firstPlate = unzipSync(packed[plan.plates[0].filename]);
    expect(strFromU8(firstPlate['3D/3dmodel.model'])).toContain('unit="millimeter"');
    expect(plan.plates.flatMap((plate) => plate.parts)).toHaveLength(9);
    await button('Close export dialog').click();
    await expect(exportDialog).toHaveCount(0);
  });

  expect(failures).toEqual([]);
});
