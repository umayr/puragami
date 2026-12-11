import { ShapeUtils, Vector2 } from 'three';
import { validateMesh } from '../engine/geometry.js';
import {
  MAGNET_CLEARANCE,
  MAGNET_DEPTH_CLEARANCE,
  magnetBaseThickness,
} from '../engine/magnets.js';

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

function rearRing(tile) {
  const original = tile.bottom;
  if (
    !Array.isArray(original) ||
    original.length < 3 ||
    !original.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))
  )
    return { reason: 'Invalid bottom ring' };
  // Keep the original boundary vertices: side faces may use collinear points.
  const ring = original.map((p) => ({ x: Math.fround(p.x), y: Math.fround(p.y) }));
  const eps = 1e-7;
  if (
    ring.some(
      (p, i) =>
        Math.hypot(p.x - ring[(i + 1) % ring.length].x, p.y - ring[(i + 1) % ring.length].y) < eps,
    )
  )
    return { reason: 'Duplicate bottom boundary vertices' };
  let area = 0;
  for (let i = 0; i < ring.length; i++)
    area += ring[i].x * ring[(i + 1) % ring.length].y - ring[(i + 1) % ring.length].x * ring[i].y;
  if (
    area <= eps ||
    ring.some((p, i) => cross(p, ring[(i + 1) % ring.length], ring[(i + 2) % ring.length]) < -eps)
  )
    return { reason: 'Bottom ring is not counterclockwise convex' };
  const minX = Math.min(...ring.map((p) => p.x)),
    maxX = Math.max(...ring.map((p) => p.x));
  const minY = Math.min(...ring.map((p) => p.y)),
    maxY = Math.max(...ring.map((p) => p.y));
  const cx = (minX + maxX) / 2,
    cy = (minY + maxY) / 2;
  return { original, ring, eps, cx, cy, minX, maxX, minY, maxY };
}

function labelHoles(tile, project, text, { ring, cx, cy, minX, maxX }) {
  const fallback = (reason) => ({ reason });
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
  return { holes: holes.map((pts) => ({ pts, depth })) };
}

// Offsets on a 0.25 mm grid, nearest first. Most parts share a size, so cache them.
const offsetCache = new Map();
function nearestOffsets(reach) {
  const key = Math.ceil(reach * 4);
  if (!offsetCache.has(key)) {
    const step = 0.25,
      limit = key * step,
      list = [];
    for (let dx = -limit; dx <= limit + 1e-9; dx += step)
      for (let dy = -limit; dy <= limit + 1e-9; dy += step) list.push([dx, dy, dx * dx + dy * dy]);
    offsetCache.set(
      key,
      list.sort((u, v) => u[2] - v[2]),
    );
  }
  return offsetCache.get(key);
}

// A round pocket as near the centre as possible, clear of the edges and the ID label.
function magnetHole(tile, project, { ring, cx, cy, minX, maxX, minY, maxY }, avoid) {
  const { nozzle, magnetDiameter, magnetDepth } = project.print;
  if (tile.perforated) return { reason: 'Through-pores leave no solid base for a magnet pocket' };
  const thickness = tile.baseThickness ?? project.shape?.baseThickness,
    depth = magnetDepth + MAGNET_DEPTH_CLEARANCE;
  if (!(thickness >= magnetBaseThickness(magnetDepth)))
    return {
      reason: `Base is too thin for ${magnetDepth} mm magnets (needs ${magnetBaseThickness(magnetDepth)} mm)`,
    };
  const r = magnetDiameter / 2 + MAGNET_CLEARANCE,
    margin = Math.max(nozzle, 0.45) * 2;
  const edges = ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length],
      length = Math.hypot(b.x - a.x, b.y - a.y);
    return { a, b, length };
  });
  const box = avoid.length
    ? avoid.reduce(
        (acc, p) => ({
          x1: Math.min(acc.x1, p.x),
          x2: Math.max(acc.x2, p.x),
          y1: Math.min(acc.y1, p.y),
          y2: Math.max(acc.y2, p.y),
        }),
        { x1: Infinity, x2: -Infinity, y1: Infinity, y2: -Infinity },
      )
    : null;
  const fits = (x, y) =>
    edges.every(({ a, b, length }) => cross(a, b, { x, y }) >= (r + margin) * length) &&
    (!box ||
      x + r + margin < box.x1 ||
      x - r - margin > box.x2 ||
      y + r + margin < box.y1 ||
      y - r - margin > box.y2);
  const found = nearestOffsets(Math.hypot(maxX - minX, maxY - minY) / 2).find(([dx, dy]) =>
    fits(cx + dx, cy + dy),
  );
  if (!found) return { reason: 'No room for a magnet pocket beside the edges and ID label' };
  const [x, y] = [cx + found[0], cy + found[1]],
    sides = 32;
  const pts = Array.from({ length: sides }, (_, i) => {
    const angle = (2 * Math.PI * i) / sides;
    return { x: Math.fround(x + r * Math.cos(angle)), y: Math.fround(y + r * Math.sin(angle)) };
  });
  return { holes: [{ pts, depth }] };
}

/**
 * Cut the optional rear features into a tile's flat bottom: the recessed six-digit ID
 * and an optional magnet pocket. Each feature degrades independently with a reason;
 * the result always contains a valid closed mesh.
 */
export function rearFeatures(tile, project) {
  const text = `${String(tile.row + 1).padStart(3, '0')}${String(tile.column + 1).padStart(3, '0')}`;
  const engrave = Boolean(project.print?.engrave),
    magnets = Boolean(project.print?.magnets);
  const unchanged = (labelReason, magnetReason) => ({
    positions: tile.positions,
    marked: false,
    reason: labelReason,
    text,
    magnet: { placed: false, reason: magnetReason },
  });
  if (!engrave && !magnets) return unchanged('Engraving disabled', 'Magnet pockets disabled');
  const context = rearRing(tile);
  if (context.reason) return unchanged(context.reason, context.reason);
  const label = engrave
    ? labelHoles(tile, project, text, context)
    : { reason: 'Engraving disabled' };
  const magnet = magnets
    ? magnetHole(
        tile,
        project,
        context,
        (label.holes ?? []).flatMap((h) => h.pts),
      )
    : { reason: 'Magnet pockets disabled' };
  const holes = [...(label.holes ?? []), ...(magnet.holes ?? [])];
  if (!holes.length) return unchanged(label.reason, magnet.reason);
  const fail = (reason) =>
    unchanged(label.holes ? reason : label.reason, magnet.holes ? reason : magnet.reason);
  const { original, ring, eps } = context;
  try {
    // ShapeUtils expects an outer contour and holes; orient explicitly for stable indexing.
    const outer = ring.map((p) => new Vector2(p.x, p.y));
    const contours = holes.map((h) => h.pts.map((p) => new Vector2(p.x, p.y)));
    const vertices = [...ring, ...holes.flatMap((h) => h.pts)];
    const faces = ShapeUtils.triangulateShape(outer, contours);
    if (!faces.length) return fail('Bottom triangulation failed');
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
    for (const { pts: hole, depth } of holes) {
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
      if (!floorFaces.length) return fail('Recess floor triangulation failed');
      for (const f of floorFaces) {
        let [a, b, c] = f.map((i) => hring[i]);
        if (cross(a, b, c) > 0) [b, c] = [c, b];
        tri(v(a, depth), v(b, depth), v(c, depth));
      }
    }
    out.push(...tile.positions.slice((original.length - 2) * 9));
    const positions = new Float32Array(out);
    const check = validateMesh(positions);
    if (!check.valid) return fail(`Rear recesses failed validation: ${check.errors.join('; ')}`);
    return {
      positions,
      marked: Boolean(label.holes),
      text,
      reason: label.reason,
      magnet: magnet.holes ? { placed: true } : { placed: false, reason: magnet.reason },
    };
  } catch {
    return fail('Rear recess triangulation failed');
  }
}

/** Backwards-compatible name: the engraved ID plus any enabled magnet pocket. */
export const engraveBack = rearFeatures;
