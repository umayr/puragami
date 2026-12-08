import { cellRandom } from './variation.js';

const TAU = 2 * Math.PI;
const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
const edgeDistance = ([x, y], a, b) =>
  ((a[0] - x) * (b[1] - y) - (b[0] - x) * (a[1] - y)) / Math.hypot(b[0] - a[0], b[1] - a[1]);

// Convex sectors meet at the shoulder (and at the foot in through mode).
// Each sector is convex and the nested rings share ordered rays from one anchor.
// Neighboring sectors share only their boundary edges; no Boolean union required.
export function buildSponge({
  shape,
  ring,
  inset,
  footStart,
  shoulder,
  offset,
  residual,
  b,
  height,
  row,
  column,
  detail,
  add,
  sides,
  faces,
}) {
  const steps = detail + 1,
    through = shape.pores === 'through';
  const center = add([[0, 0]], b),
    rearCenter = through ? add([[0, 0]], 0) : null;
  const phase = (residual * TAU) / 360,
    organic = 0.33 + 0.67 * shape.paramVariation;
  let poreDiameter = Infinity;
  const stitch = (corners, loop, reverse = false) => {
    const tri = reverse ? (a, b, c) => faces.push(a, c, b) : (a, b, c) => faces.push(a, b, c);
    const length = corners.length * steps;
    for (let i = 0; i < corners.length; i++) {
      const j = (i + 1) % corners.length,
        k = i * steps;
      tri(corners[i], corners[j], loop + ((k + steps) % length));
      for (let m = steps; m > 0; m--) tri(corners[i], loop + ((k + m) % length), loop + k + m - 1);
    }
  };
  // Merge pairs of narrow wedges where the result is strictly convex. Rotating
  // which edges are paired changes the layout without changing mesh stride.
  const n = ring.length,
    groups = n === 24 ? [8, 8, 8] : n === 6 ? [2, 2, 2] : n === 5 ? [2, 2, 1] : Array(n).fill(1);
  let start = Math.floor(cellRandom(shape.paramSeed, row, column, 100) * n);
  const tallest = Math.floor(cellRandom(shape.paramSeed, row, column, 99) * groups.length);
  for (const [i, edges] of groups.entries()) {
    const indices = Array.from({ length: edges + 1 }, (_, k) => (start + k) % n);
    start += edges;
    const points = indices.map((j) => ring[j]),
      sector = [[0, 0], ...points],
      length = sector.length * steps;
    const random = (key) => cellRandom(shape.paramSeed, row, column, 101 + i * 10 + key);
    const first = points[0],
      last = points.at(-1),
      edge = last.map((v, axis) => v - first[axis]);
    // Convex weights keep the centre inside its sector even at maximum lean.
    const middle = first.map(
      (_, axis) => points.reduce((sum, p) => sum + p[axis], 0) / points.length,
    );
    const radial = clamp(
      0.74 +
        organic * (random(0) - 0.5) * 0.3 +
        (0.15 * (offset[0] * middle[0] + offset[1] * middle[1])) /
          (middle[0] ** 2 + middle[1] ** 2),
      0.45,
      0.88,
    );
    const along = clamp(
      0.5 +
        organic * (random(1) - 0.5) * 0.58 +
        (0.22 * (offset[0] * edge[0] + offset[1] * edge[1])) / (edge[0] ** 2 + edge[1] ** 2),
      0.16,
      0.84,
    );
    const anchor = middle.map(
      (v, axis) => radial * (0.64 * v + 0.36 * (first[axis] + edge[axis] * along)),
    );
    const rearAnchor = anchor.map((value) => value * inset);
    const clear = Math.min(
      ...sector.map((p, k) => edgeDistance(anchor, p, sector[(k + 1) % sector.length])),
    );
    const rearClear = clear * inset;
    const width = (0.37 + 0.64 * shape.taper) * (1 - organic * 0.42 * random(2));
    const rise = (height - b) * (i === tallest ? 1 : 1 - organic * 0.48 * random(3)),
      top = b + rise;
    const cupDepth = clamp(shape.cupDepth + organic * (random(4) - 0.5) * 0.14, 0.1, 0.85);
    const throat = through ? Math.min(clear * width * 0.55, rearClear * 0.66) : 0;
    const transition = [],
      rearTransition = [],
      upper = [],
      inner = [],
      bore = [],
      rearBore = [],
      rimZ = [];
    for (let k = 0; k < length; k++) {
      const side = Math.floor(k / steps),
        a = sector[side],
        c = sector[(side + 1) % sector.length],
        t = (k % steps) / steps;
      const x = a[0] + (c[0] - a[0]) * t - anchor[0],
        y = a[1] + (c[1] - a[1]) * t - anchor[1],
        d = Math.hypot(x, y);
      const wave = Math.cos((Math.atan2(y, x) - phase) * shape.lobes + TAU * random(5));
      const radius = (0.81 * clear + 0.19 * d) * width * (0.93 + 0.07 * wave);
      const point = (r) => [anchor[0] + (x / d) * r, anchor[1] + (y / d) * r];
      const z = top - rise * 0.028 * (1 - wave);
      // First stitch to a straight-sided inset sector. Each following strip
      // is bounded by consecutive rays, even when scallops change radius.
      const outer = point(d * 0.985);
      transition.push(outer);
      upper.push(point(radius));
      inner.push(point(radius * 0.73));
      rimZ.push(z);
      if (through) {
        bore.push(point(throat));
        rearBore.push([rearAnchor[0] + (x / d) * throat, rearAnchor[1] + (y / d) * throat]);
        rearTransition.push(outer.map((value) => value * inset));
      }
    }
    // Keep the tallest sampled rim at the requested height, independent of detail.
    const lift = top - Math.max(...rimZ);
    const shoulderInset = add(transition, b),
      rim = add(upper, (k) => rimZ[k] + lift),
      lip = add(inner, (k) => rimZ[k] + lift - rise * cupDepth * 0.11);
    stitch([center, ...indices.map((j) => shoulder + j)], shoulderInset);
    sides(shoulderInset, rim, length);
    sides(rim, lip, length);
    const floor = top - rise * cupDepth;
    if (through) {
      const neck = add(bore, floor),
        baseEntry = add(bore, b),
        outlet = add(rearBore, 0),
        footInset = add(rearTransition, 0);
      sides(lip, neck, length);
      sides(neck, baseEntry, length);
      if (shape.base === 'step') {
        const stepEntry = add(rearBore, b * 0.5);
        sides(baseEntry, stepEntry, length);
        sides(stepEntry, outlet, length);
      } else sides(baseEntry, outlet, length);
      sides(outlet, footInset, length);
      stitch([rearCenter, ...indices.map((j) => footStart + j)], footInset, true);
      poreDiameter = Math.min(
        poreDiameter,
        ...bore.map((p, k) => 2 * edgeDistance(anchor, p, bore[(k + 1) % length])),
      );
    } else {
      const tip = add([anchor], floor);
      for (let k = 0; k < length; k++) faces.push(lip + k, lip + ((k + 1) % length), tip);
      poreDiameter = Math.min(
        poreDiameter,
        ...inner.map((p, k) => 2 * edgeDistance(anchor, p, inner[(k + 1) % length])),
      );
    }
  }
  return poreDiameter;
}
