// Serve only the built artifact under a GitHub project-style prefix. No SPA
// fallback: a broken relative asset, worker or link must fail the smoke check.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { chromium } from '@playwright/test';
import { decodeDesignHash } from '../src/share.js';

const root = resolve('dist'),
  prefix = '/puragami/';
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.txt': 'text/plain; charset=utf-8',
};
const server = createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (!path.startsWith(prefix)) throw Error('Wrong base path');
    const file = resolve(root, path.slice(prefix.length) || 'index.html');
    if (!file.startsWith(root + sep)) throw Error('Not a release file');
    const data = await readFile(file);
    res
      .writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' })
      .end(data);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((done, fail) => {
  server.once('error', fail);
  server.listen(0, '127.0.0.1', done);
});
const origin = `http://127.0.0.1:${server.address().port}`,
  url = origin + prefix;
let browser;
try {
  browser = await chromium.launch({
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } }),
    failures = [];
  await page.exposeFunction('reportPolicyViolation', (directive) =>
    failures.push('CSP: ' + directive),
  );
  await page.addInitScript(() =>
    document.addEventListener('securitypolicyviolation', (event) =>
      window.reportPolicyViolation(event.effectiveDirective),
    ),
  );
  page.on('pageerror', (error) => failures.push(error.message));
  page.on('request', (request) => {
    if (/^https?:/.test(request.url()) && !request.url().startsWith(url))
      failures.push(`Unexpected request: ${request.url()}`);
  });
  page.on('response', (response) => {
    if (response.status() >= 400) failures.push(`HTTP ${response.status()} for ${response.url()}`);
  });
  const licenses = await Promise.all(
    [
      'LICENSE.txt',
      'THIRD_PARTY_NOTICES.txt',
      'filaments/LICENSE.txt',
      'filaments/source.json',
    ].map(async (path) => {
      const response = await fetch(url + path);
      assert(response.ok, `Missing release notice: ${path}`);
      return response.text();
    }),
  );
  assert(
    licenses[0].includes('MIT License') &&
      licenses[1].includes('@react-three/fiber') &&
      licenses[2].includes('MIT License'),
  );
  assert.equal(JSON.parse(licenses[3]).license, 'MIT');
  await page.goto(url + 'showcase.html');
  const policy = page.locator('meta[http-equiv="Content-Security-Policy"]');
  assert.match(await policy.getAttribute('content'), /default-src 'none'/);
  const card = page.getByRole('link', { name: /Coral Shoal/ });
  const design = new URL(await card.getAttribute('href'), url);
  assert.equal(design.pathname, prefix);
  assert.equal(decodeDesignHash(design.hash).layout.gap, 0.25);
  const img = card.locator('img');
  await img.evaluate(async (element) => {
    await element.decode();
  });
  await card.click();
  await page.getByText('Preview ready', { exact: true }).waitFor();
  assert.match(await policy.getAttribute('content'), /script-src 'self';/);
  // The sidebar keeps one section open; the filament picker lives in Palette.
  await page.locator('summary').filter({ hasText: 'Palette' }).click();
  await page.getByRole('button', { name: 'Match filament colours' }).click();
  await page.getByText(/nominal swatches from/).waitFor();
  assert.deepEqual(failures, []);
  console.log(
    `Verified static project subpath ${prefix}: notices, gallery image, exact design link, worker preview and lazy filament catalog.`,
  );
} finally {
  await browser?.close();
  await new Promise((done) => server.close(done));
}
