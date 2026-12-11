import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vite-plus/test';
import { generateTile, validateMesh } from '../engine/geometry.js';
import { magnetBaseThickness } from '../engine/magnets.js';
import { createDefaultProject, validateProject } from '../engine/project.js';
import { buildPackage } from './fabrication.js';
import { rearFeatures } from './engraving.js';

const project = (changes = {}) => {
  const p = createDefaultProject();
  Object.assign(p.layout, { rows: 2, columns: 3 }, changes.layout);
  Object.assign(p.shape, { baseThickness: 3 }, changes.shape);
  Object.assign(p.print, { magnets: true }, changes.print);
  return validateProject(p);
};
// Area of the 32-gon used for the pocket, radius = magnet radius + 0.15 mm clearance.
const pocketVolume = (diameter, thickness) => {
  const r = diameter / 2 + 0.15;
  return 16 * r * r * Math.sin((2 * Math.PI) / 32) * (thickness + 0.2);
};

describe('rear magnet pockets', () => {
  it.each(['square', 'hex'])(
    'cuts a %s pocket of the configured size beside the engraved ID, keeping a closed mesh',
    (footprint) => {
      const p = project({ layout: { footprint } });
      const tile = generateTile(p, 1, 2);
      const both = rearFeatures(tile, p),
        labelOnly = rearFeatures(tile, { ...p, print: { ...p.print, magnets: false } });
      expect(both.marked, both.reason).toBe(true);
      expect(both.magnet).toEqual({ placed: true });
      const after = validateMesh(both.positions),
        before = validateMesh(tile.positions);
      expect(after.valid, after.errors.join('; ')).toBe(true);
      expect(after.bounds).toEqual(before.bounds);
      expect(validateMesh(labelOnly.positions).volume - after.volume).toBeCloseTo(
        pocketVolume(6, 2),
        1,
      );
    },
  );

  it('centres the pocket when engraving is off and honours the magnet size', () => {
    const p = project({ print: { engrave: false, magnetDiameter: 10, magnetDepth: 1.5 } });
    const tile = generateTile(p, 0, 0),
      result = rearFeatures(tile, p);
    expect(result).toMatchObject({ marked: false, magnet: { placed: true } });
    const check = validateMesh(result.positions);
    expect(check.valid).toBe(true);
    expect(validateMesh(tile.positions).volume - check.volume).toBeCloseTo(
      pocketVolume(10, 1.5),
      1,
    );
    // The pocket floor sits at the magnet thickness plus clearance.
    const zs = new Set();
    for (let i = 2; i < result.positions.length; i += 3) zs.add(result.positions[i]);
    expect([...zs].some((z) => Math.abs(z - 1.7) < 1e-5)).toBe(true);
  });

  it('explains when the base is too thin or the part too small, without losing the ID', () => {
    const thin = project({ shape: { baseThickness: 2 } });
    const thinResult = rearFeatures(generateTile(thin, 0, 0), thin);
    expect(thinResult.marked).toBe(true);
    expect(thinResult.magnet).toEqual({
      placed: false,
      reason: `Base is too thin for 2 mm magnets (needs ${magnetBaseThickness(2)} mm)`,
    });
    const small = project({ layout: { tileSize: 8 }, print: { engrave: false } });
    const smallTile = generateTile(small, 0, 0),
      smallResult = rearFeatures(smallTile, small);
    expect(smallResult.magnet).toMatchObject({ placed: false, reason: /No room/ });
    expect(smallResult.positions).toBe(smallTile.positions);
  });

  it('leaves parts unchanged when both rear features are off', () => {
    const p = project({ print: { magnets: false, engrave: false } });
    const tile = generateTile(p, 0, 0);
    expect(rearFeatures(tile, p)).toMatchObject({
      positions: tile.positions,
      marked: false,
      magnet: { placed: false, reason: 'Magnet pockets disabled' },
    });
  });

  it('defaults older projects to no pockets and validates the sizes', () => {
    const p = createDefaultProject();
    for (const key of ['magnets', 'magnetDiameter', 'magnetDepth']) delete p.print[key];
    expect(validateProject(p).print).toMatchObject({
      magnets: false,
      magnetDiameter: 6,
      magnetDepth: 2,
    });
    expect(() => validateProject({ ...p, print: { ...p.print, magnetDiameter: 40 } })).toThrow(
      /Magnet diameter/,
    );
  });

  it('reports pockets in the package manifest and README', async () => {
    const p = project();
    const files = unzipSync(await buildPackage(p));
    const manifest = JSON.parse(strFromU8(files['manifest.json']));
    expect(manifest.magnets).toEqual({ diameter: 6, thickness: 2, placed: 6, missing: 0 });
    expect(manifest.parts.every((part) => part.magnet?.placed)).toBe(true);
    expect(strFromU8(files['README.txt'])).toContain('Magnet pockets: 6 of 6 part(s)');
    const plain = JSON.parse(
      strFromU8(
        unzipSync(await buildPackage({ ...p, print: { ...p.print, magnets: false } }))[
          'manifest.json'
        ],
      ),
    );
    expect(plain).not.toHaveProperty('magnets');
    expect(plain.parts[0]).not.toHaveProperty('magnet');
  });
});
