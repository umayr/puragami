import { BASES, FIELD_TYPES, FOOTPRINTS, PALETTES, SHAPES, validateProject } from './project.js';

export function randomizeProject(
  project,
  group = 'all',
  seed = crypto.getRandomValues(new Uint32Array(1))[0],
) {
  const next = structuredClone(project);
  let state = seed >>> 0;
  const random = () => {
    state = (state + 0x6d2b79f5) | 0;
    let n = Math.imul(state ^ (state >>> 15), state | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
  const float = (lo, hi) => Math.round((lo + random() * (hi - lo)) * 100) / 100;
  const int = (lo, hi) => lo + Math.floor(random() * (hi - lo + 1));
  const pick = (items) => items[int(0, items.length - 1)];
  if (group === 'layout' || group === 'all')
    Object.assign(next.layout, {
      footprint: pick(FOOTPRINTS.map(([id]) => id)),
      rows: int(8, 24),
      columns: int(8, 24),
      tileSize: int(22, 42),
      gap: float(0.5, 3),
    });
  if (group === 'shape' || group === 'all') {
    const family = pick(SHAPES.map(([id]) => id)),
      base = pick(BASES.map(([id]) => id));
    Object.assign(next.shape, {
      family,
      base,
      baseInset: float(0.03, 0.13),
      baseThickness: float(2, 3.5),
      minHeight: int(6, 12),
      maxHeight: int(20, 65),
      taper: ['coral', 'sponge'].includes(family) ? float(0.63, 0.9) : float(0.18, 0.72),
      offsetX: float(-0.18, 0.18),
      offsetY: float(-0.18, 0.18),
      rotation: int(0, 359),
      alternate: random() < 0.33,
      ridge: float(0.45, 0.86),
      cupDepth: float(0.27, 0.55),
      lobes: int(3, 10),
      twist: int(-55, 55),
      strength: float(0.48, 0.98),
      curve: float(0.55, 1.85),
      detail: int(1, 2),
      paramSeed: int(0, 4294967295),
    });
  }
  if (group === 'field' || group === 'all')
    Object.assign(next.field, {
      type: pick(FIELD_TYPES.map(([id]) => id).filter((id) => id !== 'height-map')),
      frequency: float(0.8, 4),
      angle: int(0, 359),
      phase: int(0, 359),
      centerX: float(0.18, 0.82),
      centerY: float(0.18, 0.82),
      radius: float(0.42, 0.98),
      falloff: float(0.75, 3.5),
      invert: random() < 0.25,
      seed: int(0, 4294967295),
      octaves: int(1, 5),
      warp: float(0, 1.6),
      repeat: int(2, 7),
    });
  if (group === 'palette') {
    const other = PALETTES.filter((item) => item.colors.join() !== next.palette.colors.join());
    next.palette.colors = [...pick(other).colors];
    next.palette.spools = [];
    if (next.palette.randomAmount > 0) next.palette.randomSeed = int(0, 4294967295);
  }
  if (group === 'view') next.view.lightAngle = int(0, 359);
  if (group === 'all')
    next.title = `Study ${String(seed >>> 0)
      .slice(-5)
      .padStart(5, '0')}`;
  return validateProject(next);
}
