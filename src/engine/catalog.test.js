import { expect, test } from 'vite-plus/test';
import { strFromU8, unzipSync } from 'fflate';
import {
  createDefaultProject,
  dimensions,
  FIELD_TYPES,
  FOOTPRINTS,
  parseProject,
  PRESETS,
  SHAPES,
} from './project.js';
import {
  fieldValue,
  generatePanel,
  generateTile,
  panelPlan,
  tilePlacement,
  validateMesh,
} from './geometry.js';
import { activeCells, footprintRing, STENCIL_SIZE } from './layout.js';
import { buildPackage, tileSTL } from '../export/fabrication.js';

const project = () => createDefaultProject();
const archived = (files, name) => JSON.parse(strFromU8(files[name]));

test('library covers every footprint and relief, with valid and distinct recipe groups', () => {
  expect(new Set(PRESETS.map((p) => p.id)).size).toBe(PRESETS.length);
  expect([...new Set(PRESETS.map((p) => p.category))]).toEqual([
    'Featured',
    'Polygons',
    'Peaks',
    'Folds',
    'Radial',
    'Organic',
    'Modular',
  ]);
  for (const group of ['Polygons', 'Peaks', 'Folds', 'Radial', 'Organic', 'Modular'])
    expect(PRESETS.filter((p) => p.category === group).length).toBeGreaterThanOrEqual(3);
  expect(new Set(PRESETS.map((p) => p.project.shape.family))).toEqual(
    new Set(SHAPES.map(([id]) => id)),
  );
  expect(new Set(PRESETS.map((p) => p.project.layout.footprint))).toEqual(
    new Set(FOOTPRINTS.map(([id]) => id)),
  );
  for (const { id, project: p } of PRESETS) {
    const cell = activeCells(p.layout).at(0);
    expect(cell, id).toBeDefined();
    const tile = generateTile(p, Math.floor(cell / p.layout.columns), cell % p.layout.columns);
    expect(validateMesh(tile.positions).valid, id).toBe(true);
  }
});

test('new profiles are closed, stable in stride and bounded at both detail extremes', () => {
  for (const [footprint] of FOOTPRINTS)
    for (const [family] of SHAPES)
      for (const detail of [1, 3]) {
        const p = project();
        p.layout.footprint = footprint;
        Object.assign(p.shape, {
          family,
          detail,
          rotation: 139,
          base: 'step',
          offsetX: 0.43,
          offsetY: -0.42,
          taper: 0.95,
          twist: -58,
          curve: 2.45,
        });
        const first = generateTile(p, 0, 0),
          second = generateTile(p, 0, 1);
        const mesh = validateMesh(first.positions),
          label = `${footprint}/${family}/${detail} ${mesh.errors.join(',')}`;
        expect(mesh.valid, label).toBe(true);
        expect(first.positions.length, label).toBe(second.positions.length);
        expect(mesh.triangles, label).toBeLessThanOrEqual(
          ['circle', 'organic'].includes(footprint) ? 2600 : 450,
        );
        expect(mesh.bounds.max[2], label).toBeCloseTo(first.height, 4);
      }
});

test('oblique, offset coral and ridge rings do not fold across sampled cross sections', () => {
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  for (const [footprint, family] of [
    ['square', 'coral'],
    ['triangle', 'coral'],
    ['triangle', 'ridge'],
  ])
    for (const rotation of [44.9, 117, 179.4]) {
      const p = project();
      p.layout.footprint = footprint;
      Object.assign(p.shape, {
        family,
        rotation,
        base: 'step',
        baseInset: 0.22,
        offsetX: 0.45,
        offsetY: -0.45,
        taper: 0.95,
        cupDepth: 0.85,
        lobes: 12,
      });
      const { positions, height } = generateTile(p, 0, 1);
      for (let k = 1; k < 11; k++) {
        const z = (height * (k - 0.015)) / 11,
          segments = [];
        for (let i = 0; i < positions.length; i += 9) {
          const points = [];
          for (let j = 0; j < 3; j++) {
            const a = i + 3 * j,
              b = i + 3 * ((j + 1) % 3),
              d = positions[a + 2] - z,
              e = positions[b + 2] - z;
            if (d * e < 0) {
              const t = d / (d - e);
              points.push([
                positions[a] + (positions[b] - positions[a]) * t,
                positions[a + 1] + (positions[b + 1] - positions[a + 1]) * t,
              ]);
            }
          }
          if (points.length === 2) segments.push(points);
        }
        let overlap = false;
        for (let i = 0; i < segments.length && !overlap; i++) {
          const [a, b] = segments[i];
          for (let j = i + 1; j < segments.length; j++) {
            const [c, d] = segments[j];
            if (
              cross(a, b, c) * cross(a, b, d) < -1e-7 &&
              cross(c, d, a) * cross(c, d, b) < -1e-7
            ) {
              overlap = true;
              break;
            }
          }
        }
        expect(overlap, `${footprint}/${family}/${rotation} at z=${z}`).toBe(false);
      }
    }
});

test('triangle lattice flips orientation and positive edge gap survives angled reliefs', () => {
  const p = project();
  Object.assign(p.layout, { rows: 2, columns: 4, footprint: 'triangle', tileSize: 30, gap: 2 });
  p.shape.rotation = 141;
  const ring = footprintRing(p.layout);
  const points = (row, col) => {
    const { x, y, transform: m } = tilePlacement(p, row, col);
    return ring.map(([a, b]) => [x + m[0] * a + m[4] * b, y + m[1] * a + m[5] * b]);
  };
  const { assemblyAngle: angle } = tilePlacement(p, 0, 1);
  expect(angle).toBe(180);
  for (const [s, t] of [
    [points(0, 0), points(0, 1)],
    [points(0, 0), points(1, 0)],
  ]) {
    const axes = [s, t].flatMap((poly) =>
      poly.map(([x, y], i) => {
        const [a, b] = poly[(i + 1) % poly.length],
          length = Math.hypot(b - y, a - x);
        return [(b - y) / length, (x - a) / length];
      }),
    );
    const gap = Math.max(
      ...axes.map(([a, b]) => {
        const x = s.map(([x, y]) => x * a + y * b),
          y = t.map(([x, y]) => x * a + y * b);
        return Math.max(Math.min(...y) - Math.max(...x), Math.min(...x) - Math.max(...y));
      }),
    );
    expect(gap).toBeCloseTo(2, 6);
  }
});

test('V2 compatibility preserves panel geometry while V3 retains new parameters', () => {
  const p = project(),
    old = structuredClone(p);
  old.schemaVersion = old.generatorVersion = 2;
  for (const field of [old.field, old.palette.anchor.field])
    for (const key of ['warp', 'repeat']) delete field[key];
  for (const key of ['silhouette', 'stencil', 'stencilInvert']) delete old.layout[key];
  for (const key of ['strength', 'twist', 'curve', 'detail']) delete old.shape[key];
  const recovered = parseProject(JSON.stringify(old));
  expect(recovered).toEqual(p);
  expect(generateTile(recovered, 0, 1).positions).toEqual(generateTile(p, 0, 1).positions);
  p.layout.footprint = 'pentagon';
  p.shape.family = 'leaf';
  p.layout.silhouette = 'islands';
  p.field.type = 'spiral';
  expect(parseProject(JSON.stringify(p))).toEqual(p);
});

test('all fields are finite and mosaic reproduces the same levels in later motifs', () => {
  const p = project();
  for (const [type] of FIELD_TYPES) {
    p.field.type = type;
    for (const [u, v] of [
      [0, 0],
      [0.5, 0.5],
      [0.29, 0.81],
      [1, 1],
    ]) {
      const value = fieldValue(p, u, v);
      expect(value, type).toBeGreaterThanOrEqual(0);
      expect(value, type).toBeLessThanOrEqual(1);
    }
  }
  Object.assign(p.field, { type: 'mosaic', repeat: 4, frequency: 4 });
  expect(fieldValue(p, 0.075, 0.15)).toBe(fieldValue(p, 0.325, 0.15));
  expect(fieldValue(p, 0.095, 0.11)).not.toBe(fieldValue(p, 0.145, 0.11));
});

test('complex dense previews simplify without changing full-quality export geometry', () => {
  const p = project();
  Object.assign(p.layout, { rows: 100, columns: 100, footprint: 'hex' });
  Object.assign(p.shape, { family: 'mushroom', detail: 3 });
  const preview = panelPlan(p, true),
    full = panelPlan(p);
  expect(preview.count).toBe(10000);
  expect(preview.detail).toBeLessThan(p.shape.detail);
  expect(preview.first.positions.length).toBeLessThan(full.first.positions.length);
  expect((preview.first.positions.length / 9) * preview.count).toBeLessThanOrEqual(1200000);
});

test('stencil renders, assembles and packs only kept cells with stable original IDs', async () => {
  const p = project();
  Object.assign(p.layout, {
    rows: 3,
    columns: 4,
    footprint: 'triangle',
    silhouette: 'stencil',
    stencil: ('1'.repeat(STENCIL_SIZE / 2) + '0'.repeat(STENCIL_SIZE / 2)).repeat(STENCIL_SIZE),
  });
  p.shape.family = 'fold';
  p.print.engrave = false;
  const ids = ['R01-C01', 'R01-C02', 'R02-C01', 'R02-C02', 'R03-C01', 'R03-C02'];
  expect(dimensions(p).count).toBe(6);
  expect((await generatePanel(p)).tiles.map((t) => t.id)).toEqual(ids);
  expect(() => tileSTL(p, 0, 2)).toThrow(/outside/);
  const files = unzipSync(await buildPackage(p, { packed: true })),
    m = archived(files, 'manifest.json');
  expect(m.parts.map((t) => t.id)).toEqual(ids);
  expect(m.plates.flatMap((plate) => plate.parts.map((t) => t.id)).sort()).toEqual([...ids].sort());
  expect(strFromU8(files['assembly-rear.svg'])).not.toContain('R01-C03');
  expect(strFromU8(files['assembly.svg'])).toMatch(
    /data-part="R01-C02"[^>]*>[\s\S]*?<polygon points="15,-12\.99038 -15,-12\.99038 0,12\.99038"/,
  );
  p.layout.stencilInvert = true;
  expect((await generatePanel(p)).tiles[0].id).toBe('R01-C03');
  p.layout.stencil = '1'.repeat(STENCIL_SIZE ** 2);
  expect((await generatePanel(p)).positions.length).toBe(0);
  await expect(buildPackage(p)).rejects.toThrow(/No tiles/);
});
