import { cellRandom } from './variation.js';

const cache = new WeakMap();
const SAMPLES = 24;
const mix = (a, b, t) => a + (b - a) * t;

// Keep the portion of the polygon at or below n·p = limit.
function clip(ring, nx, ny, limit) {
  const out = [];
  let a = ring.at(-1),
    da = nx * a[0] + ny * a[1] - limit;
  for (const b of ring) {
    const db = nx * b[0] + ny * b[1] - limit;
    if (da > 0 !== db > 0) {
      const t = da / (da - db);
      out.push([mix(a[0], b[0], t), mix(a[1], b[1], t)]);
    }
    if (db <= 0) out.push(b);
    a = b;
    da = db;
  }
  return out.filter((p, i) => {
    const q = out[(i + out.length - 1) % out.length];
    return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-8;
  });
}

function rounded(ring, rounding) {
  const trim = 0.13 * rounding;
  // Two corner cuts followed by uniform angular sampling preserve convexity
  // and a constant mesh stride, while keeping every point inside its cell.
  const cut = (poly) =>
    poly.flatMap(([x, y], i) => {
      const [u, v] = poly[(i + 1) % poly.length];
      return [
        [mix(x, u, trim), mix(y, v, trim)],
        [mix(x, u, 1 - trim), mix(y, v, 1 - trim)],
      ];
    });
  const poly = cut(cut(ring));
  const curvature = (0.035 * rounding) / Math.max(...poly.map((p) => Math.hypot(...p)));
  const planes = poly.map(([x, y], i) => {
    const [a, b] = poly[(i + 1) % poly.length],
      norm = Math.hypot(b - y, a - x),
      nx = (b - y) / norm,
      ny = (x - a) / norm;
    return [nx, ny, nx * x + ny * y];
  });
  return Array.from({ length: SAMPLES }, (_, i) => {
    const a = (i / SAMPLES - 0.375) * 2 * Math.PI,
      x = Math.cos(a),
      y = Math.sin(a);
    let radius = Infinity;
    // Inset each plane by a small quadratic term. The resulting intersection
    // is strictly convex, avoiding collinear fan triangles in STL bases.
    for (const [nx, ny, limit] of planes) {
      const d = nx * x + ny * y,
        disc = Math.sqrt(d * d + 4 * curvature * limit);
      radius = Math.min(radius, d >= 0 ? (2 * limit) / (disc + d) : (disc - d) / (2 * curvature));
    }
    return [x * radius, y * radius];
  });
}

export function organicCells(layout) {
  if (cache.has(layout)) return cache.get(layout);
  const { rows, columns, tileSize, gap, cellSeed, cellJitter, cellRounding = 1 } = layout;
  const pitch = tileSize + gap,
    width = columns * pitch - gap,
    height = rows * pitch - gap;
  const jitter = tileSize * 0.39 * cellJitter;
  // A low-frequency component varies the local density without letting a site
  // leave the central 78% of its bin. Masks never eliminate competing sites.
  const sites = Array.from({ length: rows * columns }, (_, i) => {
    const row = Math.floor(i / columns),
      col = i % columns,
      u = (col + 0.5) / columns,
      v = (row + 0.5) / rows;
    const shift = (channel, t) =>
      jitter * (0.86 * (2 * cellRandom(cellSeed, row, col, channel) - 1) + 0.14 * Math.sin(t));
    return [
      (col + 0.5 - columns / 2) * pitch + shift(40, 8 * u + 5 * v),
      (rows / 2 - row - 0.5) * pitch + shift(41, 7 * v - 3 * u),
    ];
  });
  const cells = sites.map(([x, y], i) => {
    const row = Math.floor(i / columns),
      col = i % columns;
    // Start inside ±2 pitch. The cells' axis-neighbors clip any free side well
    // within that range; real panel edges provide the missing outer bounds.
    const l = Math.max(-width / 2 - x, -2 * pitch),
      r = Math.min(width / 2 - x, 2 * pitch);
    const b = Math.max(-height / 2 - y, -2 * pitch),
      t = Math.min(height / 2 - y, 2 * pitch);
    let ring = [
      [l, b],
      [r, b],
      [r, t],
      [l, t],
    ];
    for (let rr = Math.max(0, row - 5); rr <= Math.min(rows - 1, row + 5); rr++)
      for (let cc = Math.max(0, col - 5); cc <= Math.min(columns - 1, col + 5); cc++) {
        if (rr === row && cc === col) continue;
        const [sx, sy] = sites[rr * columns + cc],
          nx = sx - x,
          ny = sy - y,
          d = Math.hypot(nx, ny);
        // Offset the shared separator by half the gap on each side. A site is
        // always interior: minimum site distance is >= gap + .22 * tileSize.
        const limit = (d * (d - gap)) / 2;
        if (ring.some(([u, v]) => nx * u + ny * v > limit)) ring = clip(ring, nx, ny, limit);
      }
    ring = rounded(ring, cellRounding);
    const xs = ring.map((p) => p[0]),
      ys = ring.map((p) => p[1]);
    const minX = Math.min(...xs),
      minY = Math.min(...ys);
    return { x, y, minX, minY, w: Math.max(...xs) - minX, h: Math.max(...ys) - minY, ring };
  });
  const value = { width, height, cells };
  cache.set(layout, value);
  return value;
}
