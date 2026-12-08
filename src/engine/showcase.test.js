import { describe, expect, it } from 'vite-plus/test';

import { generateTile, placeTile, validateMesh } from './geometry.js';
import { fieldValue } from './fields.js';
import { gridMetrics } from './layout.js';
import { createDefaultProject, FOOTPRINTS, SHAPES, validateProject } from './project.js';

describe('continuous surfaces and tile pose', () => {
  it('samples the same panel-space function for every top vertex, with the true printable height', () => {
    const p = createDefaultProject();
    Object.assign(p.layout, { rows: 3, columns: 4, footprint: 'triangle' });
    Object.assign(p.shape, { family: 'surface', rotation: 156, detail: 3, base: 'step' });
    const span = gridMetrics(p.layout);
    for (const col of [0, 1, 2]) {
      const tile = generateTile(p, 1, col),
        placed = new Float32Array(tile.positions.length);
      placeTile(tile, placed, 0);
      let high = 0;
      for (let i = 0; i < placed.length; i += 3) {
        const [x, y, z] = placed.subarray(i, i + 3);
        if (z <= p.shape.baseThickness) continue;
        const expected =
          p.shape.minHeight +
          (p.shape.maxHeight - p.shape.minHeight) *
            fieldValue(p, 0.5 + x / span.width, 0.5 + y / span.height);
        expect(z).toBeCloseTo(expected, 4);
        high = Math.max(high, z);
      }
      expect(high).toBeCloseTo(tile.height, 4);
    }
  });

  it('keeps pose-enabled shape profiles manifold across footprints', () => {
    for (const [footprint] of FOOTPRINTS)
      for (const [family] of SHAPES)
        for (const pose of ['flow', 'scatter']) {
          const p = createDefaultProject();
          p.layout.footprint = footprint;
          Object.assign(p.shape, {
            family,
            pose,
            variation: 1,
            rotation: 144,
            offsetX: 0.45,
            offsetY: -0.45,
            taper: 0.92,
          });
          expect(
            validateMesh(generateTile(p, 1, 3).positions).valid,
            `${footprint}/${family}/${pose}`,
          ).toBe(true);
        }
  });

  it('migrates old layouts without changing their fixed pose', () => {
    const p = createDefaultProject(),
      old = { ...p, schemaVersion: 3, generatorVersion: 3 };
    delete old.shape.pose;
    delete old.shape.variation;
    const current = validateProject(old);
    expect(current).toMatchObject({
      schemaVersion: 6,
      generatorVersion: 6,
      shape: { pose: 'fixed', variation: 0.6, paramVariation: 0 },
    });
  });
});
