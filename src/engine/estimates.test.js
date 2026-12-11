import { describe, expect, it } from 'vite-plus/test';
import { generatePanel } from './geometry.js';
import { ESTIMATE_ASSUMPTIONS, printEstimate, printedVolume, tileSolids } from './estimates.js';
import { colorIndex, createDefaultProject, reassignColours } from './project.js';

// A closed, outward-facing axis-aligned box as a flat triangle buffer.
function box(x, y, z) {
  const v = [
    [0, 0, 0],
    [x, 0, 0],
    [x, y, 0],
    [0, y, 0],
    [0, 0, z],
    [x, 0, z],
    [x, y, z],
    [0, y, z],
  ];
  const quads = [
    [0, 3, 2, 1],
    [4, 5, 6, 7],
    [0, 1, 5, 4],
    [1, 2, 6, 5],
    [2, 3, 7, 6],
    [3, 0, 4, 7],
  ];
  return quads.flatMap(([a, b, c, d]) => [v[a], v[b], v[c], v[a], v[c], v[d]].flat());
}

describe('print estimates', () => {
  it('measures each tile range in a shared buffer, regardless of winding', () => {
    const first = box(10, 10, 10),
      second = box(2, 3, 4);
    const reversed = [];
    for (let i = 0; i < second.length; i += 9)
      reversed.push(
        ...second.slice(i, i + 3),
        ...second.slice(i + 6, i + 9),
        ...second.slice(i + 3, i + 6),
      );
    const positions = new Float32Array([...first, ...reversed]);
    const tiles = [
      { start: 0, count: first.length / 3 },
      { start: first.length / 3, count: reversed.length / 3 },
    ];
    const [a, b] = tileSolids(positions, tiles);
    expect(a.volume).toBeCloseTo(1000, 3);
    expect(a.area).toBeCloseTo(600, 3);
    expect(b.volume).toBeCloseTo(24, 3);
    expect(b.area).toBeCloseTo(52, 3);
  });

  it('models a shell around sparse infill, capped at the solid volume', () => {
    const shell = 0.84,
      infill = 0.15;
    // 10 mm cube: 600 mm² × 0.84 mm shell, 15% of the rest.
    expect(printedVolume({ volume: 1000, area: 600 }, { shell, infill })).toBeCloseTo(
      504 + 0.15 * 496,
      6,
    );
    // Thin parts are all shell: never more than solid.
    expect(printedVolume({ volume: 24, area: 52 }, { shell, infill })).toBe(24);
  });

  it('groups a generated panel by palette colour and converts to grams, metres and hours', async () => {
    const p = createDefaultProject();
    Object.assign(p.layout, { rows: 3, columns: 4 });
    p.palette.colors = ['#aa5555', '#ffffff'];
    const project = reassignColours(p, 'position');
    const panel = await generatePanel(project);
    const estimate = printEstimate(project, panel);
    const solids = tileSolids(panel.positions, panel.tiles);
    const printed = solids.map((s) => printedVolume(s));
    const total = printed.reduce((a, b) => a + b, 0),
      solid = solids.reduce((a, s) => a + s.volume, 0);
    expect(total).toBeGreaterThan(0);
    expect(total).toBeLessThan(solid);
    expect(estimate.total.parts).toBe(12);
    expect(estimate.colours.map((c) => c.parts).reduce((a, b) => a + b)).toBe(12);
    for (const colour of estimate.colours) {
      const expected = panel.tiles
        .map((t, i) => (colorIndex(project, t) === colour.index ? printed[i] : 0))
        .reduce((a, b) => a + b);
      expect(colour.printed).toBeCloseTo(expected, 6);
    }
    const { density, diameter, flow } = ESTIMATE_ASSUMPTIONS;
    expect(estimate.total.grams).toBeCloseTo((total / 1000) * density, 6);
    expect(estimate.total.solidGrams).toBeCloseTo((solid / 1000) * density, 6);
    expect(estimate.total.metres).toBeCloseTo(total / (Math.PI * (diameter / 2) ** 2) / 1000, 6);
    expect(estimate.total.hours).toBeCloseTo(total / flow / 3600, 6);
    expect(estimate.simplified).toBe(false);
  });

  it('omits palette colours that no tile uses', async () => {
    const p = createDefaultProject();
    Object.assign(p.layout, { rows: 1, columns: 2 });
    p.palette.mode = 'solid';
    const panel = await generatePanel(p);
    const estimate = printEstimate(p, panel);
    expect(estimate.colours).toHaveLength(1);
    expect(estimate.colours[0]).toMatchObject({ index: 0, parts: 2 });
  });
});
