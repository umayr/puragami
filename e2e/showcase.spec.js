import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { designs } from '../scripts/showcase-designs.mjs';
import { decodeDesignHash } from '../src/share.js';

const ready = (page) => expect(page.getByText('Preview ready')).toBeVisible({ timeout: 20000 });
const readSaved = async (page) => {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Save', exact: true }).click(),
  ]);
  return JSON.parse(await readFile(await download.path(), 'utf8'));
};
test('static showcase works without JavaScript and links every exact project', async ({
  page,
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  let editorLink;
  try {
    const gallery = await context.newPage();
    const response = await gallery.goto('/showcase.html');
    expect(response.ok()).toBe(true);
    await expect(gallery.getByRole('heading', { name: 'Design showcase' })).toBeVisible();
    const cards = gallery.getByRole('list', { name: 'Editable relief designs' }).getByRole('link');
    await expect(cards).toHaveCount(designs.length);
    for (const [index, design] of designs.entries()) {
      const card = cards.nth(index);
      const path = await card.getAttribute('href');
      expect(decodeDesignHash(new URL(path, baseURL).hash)).toEqual(design.project);
      const image = card.locator('img');
      await image.scrollIntoViewIfNeeded();
      await expect.poll(() => image.evaluate((el) => el.naturalWidth)).toBe(1120);
      if (index === 0) editorLink = path;
    }
  } finally {
    await context.close();
  }
  await page.goto('/');
  await page.getByRole('link', { name: 'Showcase' }).click();
  await page.getByRole('link', { name: /Porcelain Tide/ }).click();
  expect(new URL(page.url()).hash).toBe(new URL(editorLink, baseURL).hash);
  await ready(page);
  expect(await readSaved(page)).toEqual(designs[0].project);
});
