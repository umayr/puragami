import { chromium } from '@playwright/test';
import { readdir, mkdir, readFile, writeFile } from 'node:fs/promises';
import { unzipSync } from 'fflate';
import { createDefaultProject } from '../src/engine/project.js';
const baseURL = process.argv[2] || 'http://127.0.0.1:4173';
const workerAsset = (await readdir('dist/assets')).find((name) =>
  /^studio\.worker-.*\.js$/.test(name),
);
if (!workerAsset) throw Error('Build the application before benchmarking.');
const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl'],
});
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => {
    window.__glMetrics = { created: 0, deleted: 0, draws: 0 };
    for (const [name, key] of [
      ['createBuffer', 'created'],
      ['deleteBuffer', 'deleted'],
      ['drawArrays', 'draws'],
      ['drawElements', 'draws'],
    ]) {
      const original = WebGL2RenderingContext.prototype[name];
      WebGL2RenderingContext.prototype[name] = function (...args) {
        window.__glMetrics[key]++;
        return original.apply(this, args);
      };
    }
  });
  await page.goto(baseURL);
  await page.getByRole('button', { name: 'Download PNG' }).waitFor();
  await page.waitForFunction(
    () => !document.querySelector('button[aria-label="Download PNG"]').disabled,
  );
  const project = createDefaultProject(),
    cases = [];
  for (const size of [10, 25, 50, 100]) {
    project.layout.rows = size;
    project.layout.columns = size;
    const result = await page.evaluate(
      async ({ project, url }) => {
        const worker = new Worker(url, { type: 'module' }),
          times = [];
        let revision = 0,
          last;
        for (let n = 0; n < 8; n++) {
          const start = performance.now();
          const response = await new Promise((resolve, reject) => {
            worker.onerror = (e) => reject(Error(e.message));
            worker.onmessage = (event) => {
              if (event.data.type === 'error') reject(Error(event.data.message));
              if (event.data.type === 'panel') resolve(event.data);
            };
            worker.postMessage({
              type: 'generate',
              revision: ++revision,
              geometryKey: 'benchmark',
              project,
            });
          });
          if (n >= 2) times.push(performance.now() - start);
          last = response.panel;
        }
        worker.terminate();
        times.sort((a, b) => a - b);
        return {
          tiles: last.count,
          triangles: last.positions.length / 9,
          positionBytes: last.positions.byteLength,
          workerRoundTripMedianMs: times[Math.floor(times.length / 2)],
          workerRoundTripP95Ms: times.at(-1),
        };
      },
      { project, url: `${baseURL}/assets/${workerAsset}` },
    );
    cases.push(result);
  }
  project.layout.rows = 50;
  project.layout.columns = 50;
  const exported = await page.evaluate(
    async ({ project, url }) => {
      const worker = new Worker(url, { type: 'module' }),
        start = performance.now();
      const bytes = await new Promise((resolve, reject) => {
        worker.onerror = (e) => reject(Error(e.message));
        worker.onmessage = (event) => {
          if (event.data.type === 'download') resolve(event.data.bytes);
          if (event.data.type === 'error') reject(Error(event.data.message));
        };
        worker.postMessage({
          type: 'export',
          kind: 'package',
          id: 'benchmark',
          filename: 'benchmark',
          project,
        });
      });
      worker.terminate();
      window.__benchmarkZip = bytes;
      return { ms: performance.now() - start, byteLength: bytes.byteLength };
    },
    { project, url: `${baseURL}/assets/${workerAsset}` },
  );
  await mkdir('/tmp/relief-validation', { recursive: true });
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.evaluate(() => {
      const url = URL.createObjectURL(
        new Blob([window.__benchmarkZip], { type: 'application/zip' }),
      );
      delete window.__benchmarkZip;
      const link = document.createElement('a');
      link.href = url;
      link.download = 'benchmark-parts.zip';
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }),
  ]);
  const zip = await readFile(await download.path()),
    files = unzipSync(zip);
  const firstPart = Object.keys(files).find((name) => name.endsWith('.stl'));
  await writeFile('/tmp/relief-validation/browser-export.stl', files[firstPart]);
  const report = {
    environment: {
      browser: browser.version(),
      viewport: '1440x1000',
      renderer: 'headless Chromium / SwiftShader; not a physical-GPU FPS certification',
      baseURL,
      engraving: project.print.engrave,
    },
    cases,
    export2500: {
      ms: exported.ms,
      zipBytes: zip.byteLength,
      stlParts: Object.keys(files).filter((n) => n.endsWith('.stl')).length,
    },
    errors,
  };
  // Measure real UI updates separately from isolated worker round trips.
  for (const label of ['Rows', 'Columns']) {
    await page.getByRole('spinbutton', { name: `${label} value`, exact: true }).fill('50');
    await page.getByRole('spinbutton', { name: `${label} value`, exact: true }).blur();
  }
  await page.getByText('Preview ready', { exact: true }).waitFor();
  const timings = [];
  for (let i = 0; i < 8; i++) {
    const start = performance.now();
    await page
      .getByRole('spinbutton', { name: 'Maximum height value', exact: true })
      .fill(String(61 + i));
    await page.getByRole('spinbutton', { name: 'Maximum height value', exact: true }).blur();
    await page.getByText('Preview ready', { exact: true }).waitFor();
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );
    timings.push(performance.now() - start);
  }
  timings.sort((a, b) => a - b);
  report.ui2500 = {
    medianMs: timings[4],
    p95Ms: timings.at(-1),
    includes: 'Playwright input overhead and two animation frames; software renderer',
  };
  const palette = page.getByRole('button', { name: 'Use Ocean palette' });
  await palette.scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => ({ ...window.__glMetrics }));
  for (let i = 0; i < 30; i++)
    await page
      .getByRole('button', { name: i % 2 ? 'Use Terracotta palette' : 'Use Ocean palette' })
      .click();
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
  const after = await page.evaluate(() => ({ ...window.__glMetrics }));
  report.paletteLifecycle = {
    edits: 30,
    buffersBefore: before.created - before.deleted,
    buffersAfter: after.created - after.deleted,
  };
  report.idleDrawCalls = await page.evaluate(async () => {
    const frames = () =>
      new Promise((resolve) => {
        let n = 0;
        const frame = () => {
          if (++n >= 40) resolve();
          else requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
      });
    await frames();
    const before = window.__glMetrics.draws;
    await frames();
    return window.__glMetrics.draws - before;
  });
  await page.getByRole('button', { name: 'Tidal rhythm', exact: true }).click();
  await page.getByText('Preview ready', { exact: true }).waitFor();
  await page.locator('#design-sidebar').evaluate((element) => {
    element.scrollTop = 0;
  });
  await page.getByText('Saved locally', { exact: true }).waitFor();
  await mkdir('test-results/benchmark', { recursive: true });
  await page.screenshot({ path: 'test-results/benchmark/desktop.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForFunction(
    () => document.querySelector('#design-sidebar').getBoundingClientRect().right <= 0,
  );
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
  await page.screenshot({ path: 'test-results/benchmark/mobile.png', fullPage: true });
  await writeFile(
    'test-results/benchmark/performance.json',
    JSON.stringify(report, null, 2) + '\n',
  );
  console.log(JSON.stringify(report, null, 2));
  if (errors.length) process.exitCode = 1;
} finally {
  await browser.close();
}
