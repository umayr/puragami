import { expect, test } from 'vite-plus/test';
import { packPlates } from './packing.js';
import { PRESETS, colorIndex } from '../engine/project.js';
import { generatePanel } from '../engine/geometry.js';

const check = (plates, parts, print, reserve) => {
  const ids = plates.flatMap((p) => p.parts.map((t) => t.id));
  expect(ids.toSorted()).toEqual(parts.map((p) => p.id).toSorted());
  const byId = new Map(parts.map((p) => [p.id, p.dimensions])),
    eps = 1e-8;
  for (const plate of plates) {
    const bounds = plate.parts.map(({ id, x, y }) => [
      x,
      y,
      x + byId.get(id)[0],
      y + byId.get(id)[1],
    ]);
    for (const [i, [x, y, r, t]] of bounds.entries()) {
      expect(x).toBeGreaterThanOrEqual(print.margin);
      expect(y).toBeGreaterThanOrEqual(print.margin);
      expect(r).toBeLessThanOrEqual(print.bedX - print.margin - reserve + eps);
      expect(t).toBeLessThanOrEqual(print.bedY - print.margin + eps);
      for (const [u, v, s, h] of bounds.slice(i + 1))
        expect(
          r + print.spacing <= u + eps ||
            s + print.spacing <= x + eps ||
            t + print.spacing <= v + eps ||
            h + print.spacing <= y + eps,
        ).toBe(true);
      for (const hole of print.keepOuts ?? [])
        expect(
          r + print.spacing <= hole.x + eps ||
            hole.x + hole.w + print.spacing <= x + eps ||
            t + print.spacing <= hole.y + eps ||
            hole.y + hole.h + print.spacing <= y + eps,
        ).toBe(true);
    }
  }
};

test('variable-size Coral Shoal packs better than the 21-plate shelf baseline', async () => {
  const { project: p } = PRESETS.find((p) => p.id === 'coral-shoal');
  const parts = (await generatePanel(p)).tiles.map((t) => ({
    ...t,
    paletteIndex: colorIndex(p, t),
  }));
  const packed = packPlates(p.print, parts, { group: 'mixed' });
  expect(packed.length).toBeLessThan(21);
  check(packed, parts, p.print, 0);
});

test('variable-size packing preserves reserve, obstacles and deterministic output', () => {
  const print = {
    bedX: 105,
    bedY: 84,
    bedZ: 60,
    margin: 5,
    spacing: 2,
    keepOuts: [{ x: 33, y: 22, w: 14, h: 28 }],
  };
  const parts = Array.from({ length: 40 }, (_, i) => ({
    id: `id-${i}`,
    paletteIndex: i % 2,
    dimensions: [11 + (i % 7) * 3, 12 + (i % 5) * 4, 17],
  }));
  const options = { group: 'mixed', reserve: 13 },
    plates = packPlates(print, parts, options);
  expect(plates).toEqual(packPlates(print, parts, options));
  check(plates, parts, print, options.reserve);
});
