import { ShapeUtils, Vector2 } from 'three';
import { validateMesh } from '../engine/geometry.js';

// Seven-segment strokes are separated at their ends so every recess is independent.
const DIGITS = [
  'abcdef',
  'bc',
  'abged',
  'abgcd',
  'fgbc',
  'afgcd',
  'afgecd',
  'abc',
  'abcdefg',
  'abfgcd',
];
const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

export function engraveBack(tile, project) {
  const text = `${String(tile.row + 1).padStart(3, '0')}${String(tile.column + 1).padStart(3, '0')}`;
  const fallback = (reason) => ({ positions: tile.positions, marked: false, reason, text });
  if (!project.print?.engrave) return fallback('Engraving disabled');
  if (tile.perforated)
    return fallback('Through-pores leave no continuous surface for rear engraving');
  if (
    !Number.isInteger(tile.row) ||
    !Number.isInteger(tile.column) ||
    tile.row < 0 ||
    tile.column < 0 ||
    tile.row > 998 ||
    tile.column > 998
  )
    return fallback('Tile index cannot be represented by six digits');
  const nozzle = project.print.nozzle,
    thickness = tile.baseThickness ?? project.shape?.baseThickness,
    size = tile.labelSize ?? project.layout?.tileSize;
  if (
    ![nozzle, thickness, size].every(Number.isFinite) ||
    nozzle <= 0 ||
    thickness <= 0 ||
    size <= 0
  )
    return fallback('Invalid engraving dimensions');
  const depth = Math.min(0.6, thickness / 3);
  if (size < 20 || nozzle > 0.6 || thickness - depth < 0.9 || depth < 0.3)
    return fallback('Tile, nozzle or base thickness is unsuitable for engraving');
  const original = tile.bottom;
  if (
    !Array.isArray(original) ||
    original.length < 3 ||
    !original.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))
  )
    return fallback('Invalid bottom ring');
  // Keep the original boundary vertices: side faces may use collinear points.
  const ring = original.map((p) => ({ x: Math.fround(p.x), y: Math.fround(p.y) }));
  const eps = 1e-7;
  if (
    ring.some(
      (p, i) =>
        Math.hypot(p.x - ring[(i + 1) % ring.length].x, p.y - ring[(i + 1) % ring.length].y) < eps,
    )
  )
    return fallback('Duplicate bottom boundary vertices');
  let area = 0;
  for (let i = 0; i < ring.length; i++)
    area += ring[i].x * ring[(i + 1) % ring.length].y - ring[(i + 1) % ring.length].x * ring[i].y;
  if (
    area <= eps ||
    ring.some((p, i) => cross(p, ring[(i + 1) % ring.length], ring[(i + 2) % ring.length]) < -eps)
  )
    return fallback('Bottom ring is not counterclockwise convex');
  const minX = Math.min(...ring.map((p) => p.x)),
    maxX = Math.max(...ring.map((p) => p.x));
  const minY = Math.min(...ring.map((p) => p.y)),
    maxY = Math.max(...ring.map((p) => p.y));
  const cx = (minX + maxX) / 2,
    cy = (minY + maxY) / 2;
  // Derive clearances from the actual segment rectangles. The narrowest
  // web is either between neighbouring digits or diagonal to a stroke end.
  const w = 3,
    h = 6,
    t = 0.55,
    inset = 0.64,
    pitch = 4.05,
    labelWidth = 5 * pitch + w + t;
  const scale = Math.min(1, size / 30, (maxX - minX - 2 * Math.max(nozzle, 0.45)) / labelWidth);
  const stroke = t * scale,
    gap = scale * Math.min(pitch - w - t, Math.SQRT2 * (inset - t / 2));
  if (stroke < nozzle || gap < nozzle)
    return fallback('Nozzle too wide for the label strokes or material between them');
  const holes = [];
  const point = (x, y) => ({ x: Math.fround(cx - x * scale), y: Math.fround(cy + y * scale) });
  const polygon = (pts) => holes.push(pts.map(([x, y]) => point(x, y)));
  const rect = (x1, y1, x2, y2) =>
    polygon([
      [x1, y1],
      [x2, y1],
      [x2, y2],
      [x1, y2],
    ]);
  const segments = {
    a: [inset, h - t / 2, w - inset, h + t / 2],
    g: [inset, h / 2 - t / 2, w - inset, h / 2 + t / 2],
    d: [inset, -t / 2, w - inset, t / 2],
    f: [-t / 2, h / 2 + inset, t / 2, h - inset],
    b: [w - t / 2, h / 2 + inset, w + t / 2, h - inset],
    e: [-t / 2, inset, t / 2, h / 2 - inset],
    c: [w - t / 2, inset, w + t / 2, h / 2 - inset],
  };
  for (let i = 0; i < 6; i++) {
    const x = -(5 * pitch + w) / 2 + i * pitch,
      y = -4.8;
    for (const s of DIGITS[Number(text[i])]) {
      const r = segments[s];
      rect(x + r[0], y + r[1], x + r[2], y + r[3]);
    }
  }
  // A single arrow, pointing to local +Y; reflection changes only X.
  polygon([
    [-0.65, 3.1],
    [0.65, 3.1],
    [0.65, 4.3],
    [1.5, 4.3],
    [0, 6],
    [-1.5, 4.3],
    [-0.65, 4.3],
  ]);
  // Every vertex must have material around it inside every convex boundary edge.
  const margin = Math.max(nozzle, 0.45);
  for (const hole of holes)
    for (const p of hole)
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i],
          b = ring[(i + 1) % ring.length];
        if (cross(a, b, p) < margin * Math.hypot(b.x - a.x, b.y - a.y))
          return fallback('Insufficient bottom area for label and margin');
      }
  try {
    // ShapeUtils expects an outer contour and holes; orient explicitly for stable indexing.
    const outer = ring.map((p) => new Vector2(p.x, p.y));
    const contours = holes.map((h) => h.map((p) => new Vector2(p.x, p.y)));
    const vertices = [...ring, ...holes.flat()];
    const faces = ShapeUtils.triangulateShape(outer, contours);
    if (!faces.length) return fallback('Bottom triangulation failed');
    const out = [];
    const tri = (a, b, c) => out.push(...a, ...b, ...c);
    const v = (p, z) => [p.x, p.y, z];
    // Earcut can merge collinear bridge segments. Restore skipped vertices on
    // triangle edges so the bottom boundary agrees with the side/recess walls.
    for (const face of faces) {
      const pending = [face.map((i) => vertices[i])];
      while (pending.length) {
        const t = pending.pop();
        let split = false;
        for (let j = 0; j < 3 && !split; j++) {
          const a = t[j],
            b = t[(j + 1) % 3],
            c = t[(j + 2) % 3],
            dx = b.x - a.x,
            dy = b.y - a.y,
            len = dx * dx + dy * dy;
          const distance = eps * Math.sqrt(len),
            minX = Math.min(a.x, b.x) - eps,
            maxX = Math.max(a.x, b.x) + eps,
            minY = Math.min(a.y, b.y) - eps,
            maxY = Math.max(a.y, b.y) + eps;
          for (const p of vertices) {
            if (
              p === a ||
              p === b ||
              p === c ||
              p.x < minX ||
              p.x > maxX ||
              p.y < minY ||
              p.y > maxY ||
              Math.abs(cross(a, b, p)) >= distance
            )
              continue;
            const u = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len;
            if (u > eps && u < 1 - eps) {
              pending.push([a, p, c], [p, b, c]);
              split = true;
              break;
            }
          }
        }
        if (!split) {
          let [a, b, c] = t;
          if (cross(a, b, c) > 0) [b, c] = [c, b];
          tri(v(a, 0), v(b, 0), v(c, 0));
        }
      }
    }
    for (const hole of holes) {
      let signed = 0;
      for (let i = 0; i < hole.length; i++)
        signed +=
          hole[i].x * hole[(i + 1) % hole.length].y - hole[(i + 1) % hole.length].x * hole[i].y;
      const hring = signed > 0 ? hole : [...hole].reverse();
      for (let i = 0; i < hring.length; i++) {
        const a = hring[i],
          b = hring[(i + 1) % hring.length];
        tri(v(b, 0), v(a, 0), v(a, depth));
        tri(v(b, 0), v(a, depth), v(b, depth));
      }
      const floorFaces = ShapeUtils.triangulateShape(
        hring.map((p) => new Vector2(p.x, p.y)),
        [],
      );
      if (!floorFaces.length) return fallback('Recess floor triangulation failed');
      for (const f of floorFaces) {
        let [a, b, c] = f.map((i) => hring[i]);
        if (cross(a, b, c) > 0) [b, c] = [c, b];
        tri(v(a, depth), v(b, depth), v(c, depth));
      }
    }
    out.push(...tile.positions.slice((original.length - 2) * 9));
    const positions = new Float32Array(out);
    const check = validateMesh(positions);
    if (!check.valid)
      return fallback(`Engraved mesh failed validation: ${check.errors.join('; ')}`);
    return { positions, marked: true, text };
  } catch {
    return fallback('Engraving triangulation failed');
  }
}
