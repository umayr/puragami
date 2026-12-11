import { expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

export function ready(page) {
  return expect(page.getByText('Preview ready', { exact: true })).toBeVisible({ timeout: 20000 });
}

export async function openSection(page, name) {
  const summary = page.locator('summary').filter({ hasText: name });
  if ((await summary.locator('..').getAttribute('open')) === null) await summary.click();
}

// The sidebar keeps one section open; reveal a control's section before using it.
export async function reveal(locator) {
  await locator.first().evaluate((el) => {
    const section = el.closest('details');
    if (section && !section.open) section.querySelector('summary').click();
  });
}

export async function setNumber(page, label, value) {
  await reveal(page.locator(`input[aria-label="${label} value"]`));
  const input = page.getByRole('spinbutton', { name: `${label} value`, exact: true });
  await input.fill(String(value));
  await input.press('Tab');
}

export async function downloaded(page, action) {
  const [download] = await Promise.all([page.waitForEvent('download'), action()]);
  return { name: download.suggestedFilename(), bytes: await readFile(await download.path()) };
}

export function watchPageFailures(page, origin) {
  const failures = [];
  page.on('pageerror', (error) => failures.push(error.message));
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (['http:', 'https:'].includes(url.protocol) && url.origin !== origin) {
      failures.push(`Unexpected external request: ${request.url()}`);
    }
  });
  return failures;
}
