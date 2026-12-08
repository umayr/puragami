import { describe, expect, it } from 'vite-plus/test';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { unzipSync } from 'fflate';
import {
  createDefaultProject,
  dimensions,
  parseProject,
  validateProject,
  colorIndex,
  reassignColours,
} from './project.js';
import { fieldValue, generateTile, measureTile, validateMesh } from './geometry.js';
import { assemblySVG, buildPackage, tileSTL } from '../export/fabrication.js';

const project = () => createDefaultProject();

describe('project and geometry engine', () => {
  it.each(['wave', 'rings', 'bulge', 'noise'])(
    'evaluates %s fields as finite, bounded values',
    (type) => {
      const p = project();
      p.field.type = type;
      for (const [u, v] of [
        [0, 0],
        [0.5, 0.5],
        [1, 1],
        [0.19, 0.73],
      ]) {
        const result = fieldValue(p, u, v);
        expect(Number.isFinite(result)).toBe(true);
        expect(result).toBeGreaterThanOrEqual(0);
        expect(result).toBeLessThanOrEqual(1);
      }
    },
  );

  it('provides deterministic and spatially coherent seeded noise', () => {
    const p = project();
    p.field.type = 'noise';
    const a = fieldValue(p, 0.401, 0.601),
      b = fieldValue(p, 0.402, 0.601);
    expect(fieldValue(p, 0.401, 0.601)).toBe(a);
    expect(Math.abs(a - b)).toBeLessThan(0.1);
    p.field.seed++;
    expect(fieldValue(p, 0.401, 0.601)).not.toBe(a);
  });

  it('computes panel dimensions and rejects invalid projects and oversized JSON', () => {
    const p = project();
    p.layout = { ...p.layout, rows: 2, columns: 3, tileSize: 10, gap: 2 };
    expect(dimensions(p)).toEqual({ width: 34, height: 22, depth: 60, count: 6 });
    expect(() => validateProject({ ...p, shape: { ...p.shape, family: 'unknown' } })).toThrow();
    expect(() => parseProject(' '.repeat(1048577))).toThrow(/1MiB/);
    expect(() => parseProject('{')).toThrow();
  });

  it('round-trips binary STL independently and preserves generated bounds', () => {
    const p = project();
    p.print.engrave = false;
    const tile = generateTile(p, 0, 0),
      bytes = tileSTL(p, 0, 0);
    const independent = new STLLoader().parse(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    );
    const position = independent.getAttribute('position');
    expect(position.count).toBe(tile.positions.length / 3);
    const parsed = new Float32Array(position.array);
    expect(validateMesh(parsed).valid).toBe(true);
    expect(Array.from(parsed)).toEqual(Array.from(tile.positions));
    independent.dispose();
  });

  it('maps palette positions using columns, not rows', () => {
    const p = project();
    p.layout.rows = 3;
    p.layout.columns = 5;
    const assigned = reassignColours(p, 'position');
    expect(colorIndex(assigned, { column: 0, value: 0.99 })).toBe(0);
    expect(colorIndex(assigned, { column: 4, value: 0 })).toBe(4);
  });

  it('escapes project title and tile id in the assembly SVG', () => {
    const p = project();
    p.title = '<script & "title">';
    const svg = assemblySVG(p, [{ id: '<tile&>', row: 0, column: 0 }]);
    expect(svg).toContain('&lt;script &amp; &quot;title&quot;&gt;');
    expect(svg).toContain('&lt;tile&amp;&gt;');
    expect(svg).not.toContain('<script');
  });

  it('packs using the same bounds and height as printable meshes', () => {
    for (const footprint of ['organic', 'triangle', 'hex', 'circle'])
      for (const family of ['surface', 'flared', 'sponge', 'peak']) {
        const p = project();
        Object.assign(p.layout, { rows: 3, columns: 4, footprint });
        Object.assign(p.shape, { family, paramVariation: 0.8 });
        for (const [r, c] of [
          [0, 0],
          [1, 2],
          [2, 3],
        ])
          expect(generateTile(p, r, c)).toMatchObject(measureTile(p, r, c));
      }
  });

  it('rejects broken edges, inverted winding and non-finite meshes', () => {
    const mesh = generateTile(project(), 0, 0).positions;
    expect(validateMesh(mesh.slice(9)).valid).toBe(false);
    const reversed = mesh.slice();
    for (let i = 0; i < reversed.length; i += 9)
      for (let axis = 0; axis < 3; axis++) {
        const value = reversed[i + 3 + axis];
        reversed[i + 3 + axis] = reversed[i + 6 + axis];
        reversed[i + 6 + axis] = value;
      }
    expect(validateMesh(reversed).valid).toBe(false);
    reversed[0] = NaN;
    expect(validateMesh(reversed).valid).toBe(false);
  });

  it('uses the generated panel transform and rotation in the asymmetric assembly manifest', async () => {
    const p = project();
    p.layout = { ...p.layout, rows: 1, columns: 2, tileSize: 10, gap: 1 };
    p.shape.rotation = 90;
    p.shape.alternate = true;
    const generated = generateTile(p, 0, 1);
    const files = unzipSync(await buildPackage(p));
    const part = JSON.parse(new TextDecoder().decode(files['manifest.json'])).parts[1];
    expect(part.transform).toEqual(Array.from(generated.transform));
    expect(part.transform[0]).toBeCloseTo(0);
    expect(part.transform[1]).toBeCloseTo(-1);
    expect(part.transform[12]).not.toBe(part.transform[13]);
  });
});
