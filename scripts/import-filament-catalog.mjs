// Run explicitly on a verified public SpoolmanDB-Community snapshot; no runtime requests upstream.
import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';

const [input, license, revision] = process.argv.slice(2);
if (!input || !license || !revision)
  throw Error(
    'Usage: node scripts/import-filament-catalog.mjs <filaments.json> <LICENSE> <source revision>',
  );
const data = await readFile(input),
  rows = JSON.parse(data),
  copyright = await readFile(license, 'utf8');
if (!Array.isArray(rows) || !copyright.includes('MIT License'))
  throw Error('Expected SpoolmanDB-Community entries and an MIT license.');
const clean = (value) => (typeof value === 'string' ? value.trim() : '');
const hex = (value) =>
  /^[\da-f]{6}$/i.test(clean(value)) ? `#${value.trim().toLowerCase()}` : null;
const groups = new Map();
for (const row of rows) {
  const make = clean(row.manufacturer),
    name = clean(row.name),
    material = clean(row.material),
    finish = clean(row.finish);
  const other = Array.isArray(row.color_hexes)
    ? row.color_hexes
    : clean(row.color_hexes).split(',');
  const colors = [...new Set([hex(row.color_hex), ...other.map(hex)].filter(Boolean))];
  if (!make || !name || !material || !colors.length) continue;
  const key = [make, name, material, finish, colors.join(',')].join('\u001f');
  if (!groups.has(key))
    groups.set(key, {
      make,
      name,
      material,
      finish,
      colors,
      identifiers: new Set(),
      diameters: new Set(),
    });
  const g = groups.get(key),
    diameter = row.diameter;
  if (Number.isFinite(diameter) && diameter > 0) g.diameters.add(diameter);
  for (const [prefix, values] of [
    ['code', row.codes],
    ['EAN', row.eans],
    ['refill EAN', row.eans_refill],
  ]) {
    if (Array.isArray(values))
      for (const value of values) if (clean(value)) g.identifiers.add(`${prefix}:${value.trim()}`);
  }
}
const entries = [...groups]
  .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
  .map(([key, g]) => [
    `sm:${createHash('sha256').update(key).digest('hex').slice(0, 16)}`,
    g.make,
    g.name,
    g.material,
    g.finish,
    g.colors,
    [...g.identifiers].sort(),
    [...g.diameters].sort((a, b) => a - b),
  ]);
const out = new URL('../public/filaments/', import.meta.url);
await mkdir(out, { recursive: true });
const info = {
  source: 'SpoolmanDB-Community',
  sourceUrl: 'https://icezaza2543.github.io/SpoolmanDB-Community/filaments.json',
  sourceCommit: revision,
  sha256: createHash('sha256').update(data).digest('hex'),
  license: 'MIT',
  rawVariants: rows.length,
  swatches: entries.length,
  brands: new Set(entries.map((row) => row[1])).size,
  normalization:
    'Group identical make/name/material/finish/swatches; retain optional identifiers and known diameters. Nominal colors are not calibrated.',
};
const gz = gzipSync(JSON.stringify({ version: 1, info, entries }), { level: 9 });
await writeFile(new URL('catalog.bin', out), gz);
await writeFile(new URL('source.json', out), JSON.stringify(info, null, 2) + '\n');
await writeFile(new URL('LICENSE.txt', out), copyright);
console.log(
  `Wrote ${entries.length} normalized swatches (${info.brands} makes), ${gz.byteLength} bytes compressed.`,
);
