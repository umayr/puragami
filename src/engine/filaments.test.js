import { expect, test, vi } from 'vite-plus/test';
import { gunzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import {
  colorLab,
  loadFilamentCatalog,
  personalSpool,
  changeSpoolEntries,
  suggestFilaments,
} from './filaments.js';
import { colorIndex, createDefaultProject, validateProject } from './project.js';
import { HEIGHT_MAP_SIZE, fieldValue } from './fields.js';
import { decodeDesignHash, encodeDesignHash } from '../share.js';

const bytes = readFileSync(new URL('../../public/filaments/catalog.bin', import.meta.url));
const catalog = JSON.parse(gunzipSync(bytes));

test('a failed filament catalog request can be retried under a Pages subpath', async () => {
  const fetchCatalog = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 404 }))
    .mockResolvedValueOnce(new Response(bytes));
  vi.stubGlobal('document', { baseURI: 'https://example.test/puragami/' });
  vi.stubGlobal('fetch', fetchCatalog);

  try {
    await expect(loadFilamentCatalog()).rejects.toThrow('could not be loaded');
    const retry = loadFilamentCatalog();
    expect(loadFilamentCatalog()).toBe(retry);
    const { info, records } = await retry;
    expect(fetchCatalog).toHaveBeenCalledTimes(2);
    expect(fetchCatalog).toHaveBeenLastCalledWith(
      new URL('https://example.test/puragami/filaments/catalog.bin'),
    );
    expect(records).toHaveLength(info.swatches);
    expect(records[0]).toMatchObject({ id: catalog.entries[0][0], colors: catalog.entries[0][5] });
  } finally {
    vi.unstubAllGlobals();
  }
});

test('bundled filament snapshot has consistent counts, valid swatches and unique stable identifiers', () => {
  expect(catalog.info.license).toBe('MIT');
  expect(catalog.info.swatches).toBe(catalog.entries.length);
  expect(catalog.info.sourceCommit).toMatch(/^[a-f0-9]{40}$/);
  expect(new Set(catalog.entries.map((row) => row[0])).size).toBe(catalog.entries.length);
  expect(
    catalog.entries.every((row) => row[5].every((color) => /^#[a-f0-9]{6}$/.test(color))),
  ).toBe(true);
  expect(catalog.entries.some((row) => row[6].some((x) => x.startsWith('EAN:')))).toBe(true);
});

test('suggests distinct nominal swatches and saves own spool names only locally', () => {
  const entries = [
    { make: 'Test', name: 'Blue', material: 'PETG', color: '#447799' },
    { make: 'Test', name: 'Rust', material: 'PLA', color: '#b94f45' },
  ].map((s, i) => personalSpool(s, `own:${String(i + 1).padStart(16, '0')}`));
  expect(suggestFilaments(entries, ['#447799', '#b94f45'])).toEqual(entries);
  expect(suggestFilaments(entries, ['#447799', '#447799', '#447799'])[2]).toBeNull();
  expect(colorLab('#ffffff')[0]).toBeCloseTo(1, 4);
  const p = createDefaultProject();
  p.palette.colors = entries.map((e) => e.colors[0]);
  p.palette.spools = entries.map((e) => e.id);
  expect(decodeDesignHash(encodeDesignHash(p)).palette).toEqual({
    ...p.palette,
    spools: p.palette.spools.map(() => null),
  });
  expect(JSON.stringify(decodeDesignHash(encodeDesignHash(p)))).not.toContain('Rust');
});

test('spool changes preserve unrelated entries and refuse unsafe writes', () => {
  const spool = personalSpool({ make: 'Test', name: 'Blue', material: 'PLA', color: '#4488bb' });
  const broken = () => JSON.parse('{');
  expect(() => changeSpoolEntries(broken, { add: spool })).toThrow();
  expect(changeSpoolEntries(broken, { reset: true })).toEqual([]);
  const list = changeSpoolEntries(() => [], { add: spool });
  expect(changeSpoolEntries(() => list, { reset: true })).toEqual([spool]);
  expect(changeSpoolEntries(() => list, { remove: 'unknown' })).toEqual([spool]);
  expect(changeSpoolEntries(() => list, { remove: spool.id })).toEqual([]);
  const full = Array.from({ length: 1000 }, (_, i) => ({
    ...spool,
    id: `own:${i.toString(16).padStart(16, '0')}`,
  }));
  expect(() => changeSpoolEntries(() => full, { add: spool })).toThrow(/1000/);
  for (const records of [
    [null],
    [{ ...spool, id: undefined }],
    [spool, spool],
    [{ ...spool, colors: [] }],
    [{ ...spool, make: '' }],
    [{ ...spool, id: 'bad' }],
  ]) {
    expect(() => changeSpoolEntries(() => records)).toThrow();
  }
  const legacy = { ...spool, identifiers: ['abc123'] };
  expect(changeSpoolEntries(() => [legacy])).toEqual([legacy]);
  expect(() => changeSpoolEntries(() => ({}), {})).toThrow(/invalid/);
});

test('colour randomness is independently seeded and stable through geometry edits', () => {
  const p = createDefaultProject(),
    grid = Array.from({ length: 50 }, (_, i) => ({ row: i % 10, column: i % 13 }));
  const colors = () => grid.map((t) => colorIndex(p, t));
  const baseline = colors();
  p.palette.randomAmount = 1;
  const scatter = colors();
  expect(scatter).not.toEqual(baseline);
  p.field.frequency = 12;
  p.shape.family = 'flared';
  p.layout.footprint = 'organic';
  p.layout.cellSeed++;
  expect(colors()).toEqual(scatter);
  p.palette.randomSeed++;
  expect(colors()).not.toEqual(scatter);
  p.palette.randomStyle = 'clusters';
  expect(colors()).not.toEqual(scatter);
  p.palette.randomAmount = 0;
  expect(colors()).toEqual(baseline);
});

test('uses only the shared 24 × 24 map and honours optional height bands', () => {
  const p = createDefaultProject(),
    n = HEIGHT_MAP_SIZE;
  Object.assign(p.field, {
    type: 'height-map',
    heightMap: ('0'.repeat(n / 2) + 'f'.repeat(n / 2)).repeat(n),
  });
  expect(fieldValue(p, 0.5, 0.3)).toBeCloseTo(0.5);
  p.field.levels = 4;
  expect(fieldValue(p, 0.5, 0.3)).toBeCloseTo(2 / 3);
  p.palette.anchor.field = { ...p.field };
  p.layout.silhouette = 'stencil';
  p.palette.mode = 'height';
  p.layout.stencil = '1'.repeat(48 * 48);
  const hash = encodeDesignHash(p);
  expect(decodeDesignHash(hash)).toEqual(validateProject(p));
  p.field.heightMap += '0';
  expect(() => validateProject(p)).toThrow(/height map/);
});
