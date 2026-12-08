import { describe, expect, test } from 'vite-plus/test';
import { strFromU8, unzipSync } from 'fflate';
import { buildPackage, tileSTL } from '../export/fabrication.js';
import { generateTile, panelPlan, validateMesh } from './geometry.js';
import { BASES, colorIndex, createDefaultProject, FOOTPRINTS, validateProject } from './project.js';
import { tileVariation } from './variation.js';

function sponge() {
  const p = createDefaultProject();
  Object.assign(p.layout, { rows: 2, columns: 3, footprint: 'hex', tileSize: 39 });
  Object.assign(p.shape, {
    family: 'sponge',
    taper: 0.94,
    baseThickness: 2.8,
    pose: 'scatter',
    paramVariation: 1,
  });
  return p;
}
function edgesAndVertices(positions) {
  const vertices = new Map(),
    edges = new Set();
  for (let i = 0; i < positions.length; i += 9) {
    const keys = [0, 3, 6].map((j) => {
      const v = Array.from(positions.subarray(i + j, i + j + 3)),
        key = v.join(',');
      vertices.set(key, v);
      return key;
    });
    for (let k = 0; k < 3; k++) edges.add([keys[k], keys[(k + 1) % 3]].sort().join(';'));
  }
  return { euler: vertices.size - edges.size + positions.length / 9 };
}

describe('seeded parameter variation', () => {
  test('varies every eligible shape channel and stays stable for the same tile', () => {
    const p = createDefaultProject(),
      base = p.shape;
    expect(tileVariation(base, 1, 1, 0.5)).toEqual({ shape: base, value: 0.5, rotationDelta: 0 });
    const s = { ...base, paramVariation: 1 };
    const samples = Array.from({ length: 16 }, (_, i) => tileVariation(s, i, 2, 0.5));
    for (const key of [
      'baseInset',
      'baseThickness',
      'offsetX',
      'offsetY',
      'taper',
      'ridge',
      'cupDepth',
      'lobes',
      'strength',
      'twist',
      'curve',
    ]) {
      expect(new Set(samples.map((v) => v.shape[key])).size, key).toBeGreaterThan(1);
    }
    expect(samples[1]).toEqual(tileVariation(s, 1, 2, 0.5));
    expect(samples[1]).not.toEqual(tileVariation({ ...s, paramSeed: s.paramSeed + 1 }, 1, 2, 0.5));
    expect(samples[1].rotationDelta).not.toBe(0);
    expect(samples[1].value).not.toBe(0.5);
  });

  test('keeps old geometry and per-tile identity across migration, changes and masking', () => {
    const p = createDefaultProject();
    p.shape.pose = 'scatter';
    const old = structuredClone(p);
    old.schemaVersion = old.generatorVersion = 4;
    delete old.shape.paramVariation;
    delete old.shape.paramSeed;
    delete old.shape.pores;
    expect(validateProject(old)).toEqual(p);
    const before = generateTile(old, 1, 2);
    p.shape.paramVariation = 1;
    const varied = generateTile(p, 1, 2);
    expect(varied.positions).not.toEqual(before.positions);
    expect(varied.height).toBeGreaterThanOrEqual(p.shape.minHeight);
    expect(varied.height).toBeLessThanOrEqual(p.shape.maxHeight);
    expect([varied.id, varied.transform, varied.assemblyAngle, colorIndex(p, varied)]).toEqual([
      before.id,
      before.transform,
      before.assemblyAngle,
      colorIndex(p, before),
    ]);
    p.layout.silhouette = 'oval';
    expect(generateTile(p, 1, 2).positions).toEqual(varied.positions);
    const surface = {
      ...p.shape,
      family: 'surface',
      baseThickness: 1 - Number.EPSILON,
      minHeight: 1,
    };
    const sample = tileVariation(surface, 0, 0, 0.4);
    expect(sample.shape.baseThickness).toBeLessThan(surface.minHeight);
    expect(sample.shape.offsetX).toBe(surface.offsetX);
    expect(sample.value).toBe(0.4);
    expect(sample.rotationDelta).toBe(0);
  });
});

describe('coral sponge', () => {
  test('makes closed solids with three or four actual tunnels in through mode', () => {
    for (const [footprint] of FOOTPRINTS)
      for (const [base] of BASES)
        for (const pores of ['cups', 'through']) {
          const p = sponge();
          p.layout.footprint = footprint;
          Object.assign(p.shape, {
            base,
            pores,
            baseInset: 0.22,
            detail: 3,
            offsetX: 0.45,
            offsetY: -0.45,
          });
          const a = generateTile(p, 0, 0),
            b = generateTile(p, 1, 2),
            name = `${footprint}/${base}/${pores}`;
          const count = footprint === 'square' ? 4 : 3;
          expect(validateMesh(a.positions).valid, name).toBe(true);
          expect(validateMesh(b.positions).valid, name).toBe(true);
          expect(a.positions.length, name).toBe(b.positions.length);
          // Connected mesh with the requested genus, not a capped pocket or open shell.
          expect(edgesAndVertices(a.positions).euler, name).toBe(
            pores === 'through' ? 2 - 2 * count : 2,
          );
          expect(a.poreDiameter, name).toBeGreaterThan(0);
        }
  });

  test('keeps the preview guard and exports real pores with a manual label', async () => {
    const p = sponge();
    p.shape.pores = 'through';
    p.shape.detail = 3;
    const dense = structuredClone(p);
    Object.assign(dense.layout, { rows: 100, columns: 100 });
    const plan = panelPlan(dense, true);
    expect(plan.detail).toBe(0);
    expect((plan.first.positions.length / 9) * plan.count).toBeLessThanOrEqual(1200000);
    const tile = generateTile(p, 0, 0),
      stl = tileSTL(p, 0, 0);
    expect(stl.length).toBe(84 + (tile.positions.length / 9) * 50);
    const archive = unzipSync(await buildPackage(p, { packed: true }));
    const manifest = JSON.parse(strFromU8(archive['manifest.json']));
    expect(manifest.projectVersion).toBe(6);
    expect(manifest.unmarked).toBe(6);
    expect(manifest.parts[0].mark).toMatchObject({
      marked: false,
      reason: expect.stringContaining('Through-pores'),
    });
    expect(strFromU8(archive['assembly-rear.svg'])).toContain('UNMARKED');
  });
});
