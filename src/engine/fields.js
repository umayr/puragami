export const FIELD_TYPES = [
  ['wave', 'Directional wave'],
  ['rings', 'Radial rings'],
  ['bulge', 'Bulge'],
  ['noise', 'Organic noise'],
  ['fold', 'Angular folds'],
  ['crater', 'Crater'],
  ['spiral', 'Spiral'],
  ['ripple', 'Intersecting ripples'],
  ['mosaic', 'Repeating mosaic'],
  ['height-map', 'Image height map'],
];
export const HEIGHT_MAP_SIZE = 24;
const TAU = Math.PI * 2;
const clamp = (x) => Math.max(0, Math.min(1, x));
const mix = (a, b, t) => a + (b - a) * t;
function hash(x, y, seed) {
  let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ seed;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}
function noise(x, y, seed) {
  const ix = Math.floor(x),
    iy = Math.floor(y),
    fx = x - ix,
    fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx),
    sy = fy * fy * (3 - 2 * fy);
  return mix(
    mix(hash(ix, iy, seed), hash(ix + 1, iy, seed), sx),
    mix(hash(ix, iy + 1, seed), hash(ix + 1, iy + 1, seed), sx),
    sy,
  );
}
export function fieldValue(project, u, v) {
  const f = project.field,
    phase = (f.phase * Math.PI) / 180;
  let value;
  if (f.type === 'height-map') {
    if (!f.heightMap) value = 0.5;
    else {
      const max = HEIGHT_MAP_SIZE - 1,
        x = clamp(u) * max,
        y = (1 - clamp(v)) * max;
      const a = Math.floor(x),
        b = Math.floor(y),
        c = Math.min(max, a + 1),
        d = Math.min(max, b + 1);
      const at = (column, row) =>
        Number.parseInt(f.heightMap[row * HEIGHT_MAP_SIZE + column], 16) / 15;
      value = mix(mix(at(a, b), at(c, b), x - a), mix(at(a, d), at(c, d), x - a), y - b);
    }
  } else if (f.type === 'wave') {
    const a = (f.angle * Math.PI) / 180;
    value =
      0.5 +
      0.5 *
        Math.sin(
          ((u - 0.5) * Math.cos(a) + (v - 0.5) * Math.sin(a)) * Math.PI * 2 * f.frequency + phase,
        );
  } else if (f.type === 'rings') {
    value =
      0.5 +
      0.5 *
        Math.cos(
          (Math.hypot(u - f.centerX, v - f.centerY) / f.radius) * Math.PI * 2 * f.frequency + phase,
        );
  } else if (f.type === 'bulge') {
    value = Math.max(0, 1 - Math.hypot(u - f.centerX, v - f.centerY) / f.radius) ** f.falloff;
  } else if (f.type === 'fold') {
    const a = (f.angle * Math.PI) / 180,
      x = (u - 0.5) * Math.cos(a) + (v - 0.5) * Math.sin(a),
      y = -(u - 0.5) * Math.sin(a) + (v - 0.5) * Math.cos(a);
    const k = (x + (f.warp ?? 0.5) * y * y) * f.frequency + phase / TAU;
    value = (2 * Math.abs(k - Math.floor(k) - 0.5)) ** f.falloff;
  } else if (f.type === 'crater') {
    const r = Math.hypot(u - f.centerX, v - f.centerY) / f.radius;
    value = Math.exp(-((r - 0.72) ** 2) * f.falloff * 14);
  } else if (f.type === 'spiral') {
    const x = u - f.centerX,
      y = v - f.centerY;
    const a = Math.atan2(y, x),
      r = Math.hypot(x, y) / f.radius;
    const k = (a * (f.repeat ?? 3) + phase) / TAU - r * f.frequency;
    value = k - Math.floor(k);
  } else if (f.type === 'ripple') {
    const x = u - f.centerX,
      y = v - f.centerY;
    value =
      0.5 +
      0.25 * Math.cos(Math.hypot(x, y) * f.frequency * TAU + phase) +
      0.25 *
        Math.cos(
          Math.hypot(x - 0.27, y + 0.18) * (1 + (f.warp ?? 0.5)) * f.frequency * TAU - phase,
        );
  } else if (f.type === 'mosaic') {
    const repeats = f.repeat ?? 3,
      blocks = Math.max(1, Math.round(f.frequency));
    const x = Math.floor(u * blocks * repeats) % repeats,
      y = Math.floor(v * blocks * repeats) % repeats;
    value = ((x + y * 2 + (f.seed % repeats)) % repeats) / (repeats - 1);
  } else {
    let total = 0,
      weight = 0,
      amp = 1,
      freq = f.frequency;
    for (let i = 0; i < f.octaves; i++) {
      total += amp * noise(u * freq + 17, v * freq + 31, (f.seed + i * 1013) >>> 0);
      weight += amp;
      amp *= 0.5;
      freq *= 2;
    }
    value = total / weight;
  }
  value = clamp(f.invert ? 1 - value : value);
  return f.levels > 1 ? Math.round(value * (f.levels - 1)) / (f.levels - 1) : value;
}
