import { expect, test } from 'vite-plus/test';
import { unzipSync, strFromU8 } from 'fflate';
import { encodeDesignHash, decodeDesignHash } from '../share.js';
import { buildPackage } from '../export/fabrication.js';
import { generatePanel, generateTile, panelPlan, tilePlacement, validateMesh } from './geometry.js';
import { organicCells } from './organicLayout.js';
import { PRESETS, createDefaultProject, validateProject } from './project.js';

const shoal = () => structuredClone(PRESETS.find((p) => p.id === 'coral-shoal').project);

test('V5 sponge projects keep their geometry and assignments', () => {
  const modern = structuredClone(PRESETS.find((p) => p.id === 'sponge-bed').project),
    old = structuredClone(modern);
  old.schemaVersion = old.generatorVersion = 5;
  for (const key of ['cellJitter', 'cellSeed']) delete old.layout[key];
  for (const key of ['rimThickness', 'rimTilt']) delete old.shape[key];
  for (const key of ['randomAmount', 'randomStyle', 'randomSeed', 'spools'])
    delete old.palette[key];
  for (const field of [old.field, old.palette.anchor.field])
    for (const key of ['heightMap', 'levels']) delete field[key];
  expect(generateTile(old, 3, 3).positions).toEqual(generateTile(modern, 3, 3).positions);
  expect(decodeDesignHash(encodeDesignHash(old))).toEqual(modern);
});

test('irregular cells vary, stay inside the panel and preserve the requested separation', () => {
  for (const [tileSize, gap] of [
    [5, 20],
    [36, 0.25],
    [200, 0.25],
  ]) {
    const { layout } = shoal();
    Object.assign(layout, { rows: 6, columns: 7, tileSize, gap });
    const { cells, width, height } = organicCells(layout);
    expect(new Set(cells.map((p) => p.w.toFixed(3))).size).toBeGreaterThan(20);
    for (const [i, a] of cells.entries()) {
      for (const [x, y] of a.ring) {
        expect(Math.abs(x + a.x)).toBeLessThanOrEqual(width / 2 + 1e-7);
        expect(Math.abs(y + a.y)).toBeLessThanOrEqual(height / 2 + 1e-7);
      }
      for (const b of cells.slice(i + 1)) {
        const d = Math.hypot(b.x - a.x, b.y - a.y),
          nx = (b.x - a.x) / d,
          ny = (b.y - a.y) / d;
        const max = Math.max(...a.ring.map(([x, y]) => x * nx + y * ny)),
          min = Math.min(...b.ring.map(([x, y]) => d + x * nx + y * ny));
        if (min - max < gap - 1e-7) throw Error(`Cell separation ${min - max} is below ${gap}`);
      }
    }
  }
});

test('Coral Shoal closes visible seams without changing print clearance or old V6 links', () => {
  const now = shoal(),
    previous = structuredClone(now);
  previous.layout.gap = 0.65;
  delete previous.layout.cellRounding;
  const fill = (layout) => {
    const { cells, width, height } = organicCells(layout);
    return (
      cells.reduce(
        (sum, { ring }) =>
          sum +
          ring.reduce((area, [x, y], i) => {
            const [u, v] = ring[(i + 1) % ring.length];
            return area + (x * v - y * u) / 2;
          }, 0),
        0,
      ) /
      (width * height)
    );
  };
  expect(validateProject(previous).layout.cellRounding).toBe(1);
  expect(now.print.spacing).toBe(previous.print.spacing);
  expect(fill(now.layout) - fill(validateProject(previous).layout)).toBeGreaterThan(0.02);
  const newTile = generateTile(now, 2, 3),
    oldTile = generateTile(previous, 2, 3);
  expect(newTile.id).toBe(oldTile.id);
  expect(validateMesh(newTile.positions).valid).toBe(true);
  now.layout.footprint = 'triangle';
  expect(() => validateProject(now)).toThrow(/Gap/);
});

test('flared cups preserve exact packing bounds, valid mesh and IDs after masking', async () => {
  const p = shoal();
  Object.assign(p.layout, { rows: 3, columns: 3 });
  const a = generateTile(p, 1, 1);
  expect(validateMesh(a.positions).valid).toBe(true);
  p.layout.silhouette = 'oval';
  const tile = generateTile(p, 1, 1);
  expect(tile.positions).toEqual(a.positions);
  const { min, max } = validateMesh(tile.positions).bounds;
  for (let i = 0; i < 3; i++) {
    expect(min[i]).toBeCloseTo(0, 4);
    expect(max[i]).toBeCloseTo(tile.dimensions[i], 4);
  }
  expect(decodeDesignHash(encodeDesignHash(p))).toEqual(p);
  p.layout.silhouette = 'full';
  const files = unzipSync(await buildPackage(p, { packed: true, group: 'mixed' }));
  const manifest = JSON.parse(strFromU8(files['manifest.json']));
  expect(manifest.parts).toHaveLength(9);
  expect(new Set(manifest.parts.map((p) => p.dimensions[0])).size).toBe(9);
  expect(manifest.parts.some((p) => p.mark.marked)).toBe(true);
  expect(strFromU8(files['assembly-rear.svg'])).toContain('R02-C02');
});

test('dense flared previews keep the printable cup cavity under the triangle budget', () => {
  const p = shoal();
  Object.assign(p.layout, { footprint: 'circle', gap: 0.5, rows: 100, columns: 100 });
  Object.assign(p.shape, {
    base: 'step',
    detail: 3,
    pose: 'fixed',
    paramVariation: 0,
    rimTilt: 0,
    cupDepth: 0.82,
  });
  const plan = panelPlan(p, true),
    low = plan.first,
    full = generateTile(p, 0, 0);
  expect(plan.detail).toBe(0);
  expect((low.positions.length / 9) * plan.count).toBeLessThanOrEqual(1200000);
  expect(validateMesh(low.positions).valid).toBe(true);
  expect(low.height).toBe(full.height);
  const centerDepths = [];
  for (let i = 0; i < low.positions.length; i += 3) {
    const [x, y, z] = low.positions.subarray(i, i + 3);
    if (
      Math.hypot(x - low.dimensions[0] / 2, y - low.dimensions[1] / 2) < 1e-5 &&
      z > low.baseThickness
    )
      centerDepths.push(z);
  }
  expect(centerDepths.length).toBeGreaterThan(0);
  expect(Math.max(...centerDepths)).toBeLessThan(low.height);
});

test('circles use staggered centers and dense detailed previews remain bounded', async () => {
  const p = createDefaultProject();
  Object.assign(p.layout, { footprint: 'circle', rows: 5, columns: 6, tileSize: 30, gap: 2 });
  const a = tilePlacement(p, 0, 0),
    b = tilePlacement(p, 1, 0);
  expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeCloseTo(32);
  expect((await generatePanel(p)).tiles).toHaveLength(30);
  Object.assign(p.layout, { rows: 100, columns: 100 });
  Object.assign(p.shape, { family: 'surface', base: 'step', detail: 3 });
  const plan = panelPlan(p, true),
    printTile = generateTile(p, 0, 0);
  expect((plan.first.positions.length / 9) * plan.count).toBeLessThanOrEqual(1200000);
  expect(plan.first.dimensions).toEqual(printTile.dimensions);
  expect(validateMesh(plan.first.positions).valid).toBe(true);
});
