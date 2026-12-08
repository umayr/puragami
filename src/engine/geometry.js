import { validateProject } from './project.js';
import {
  activeCells,
  footprintDimensions,
  footprintRing,
  gridMetrics,
  organicCell,
} from './layout.js';
import { buildForm } from './forms.js';
import { fieldValue } from './fields.js';
import { tileVariation } from './variation.js';
import { buildSponge } from './sponge.js';
import { buildFlaredCup } from './flaredCup.js';
export { fieldValue };

const PREVIEW_TRIANGLE_LIMIT = 1200000;
const radians = (degrees) => (degrees * Math.PI) / 180;
const exact = (value) => Math.round(value * 1e12) / 1e12 || 0;
function cellPose(project, row, column, value) {
  const { shape, layout, field } = project;
  if (shape.pose === 'fixed' || !shape.variation) return null;
  const u = (column + 0.5) / layout.columns,
    v = 1 - (row + 0.5) / layout.rows;
  let angle, turn, length;
  if (shape.pose === 'flow') {
    const d = 0.002;
    const x = (fieldValue(project, u + d, v) - fieldValue(project, u - d, v)) * layout.rows;
    const y = (fieldValue(project, u, v + d) - fieldValue(project, u, v - d)) * layout.columns;
    if (Math.hypot(x, y) < 1e-8) return null;
    angle = Math.atan2(y, x);
    turn = Math.sin(angle) * 24;
    length = 0.6 + 0.4 * value;
  } else {
    let seed = field.seed ^ Math.imul(row + 1, 374761393) ^ Math.imul(column + 1, 668265263);
    seed = Math.imul(seed ^ (seed >>> 13), 1274126177);
    seed = (seed ^ (seed >>> 16)) >>> 0;
    angle = (seed / 4294967296) * 2 * Math.PI;
    turn = Math.cos(angle) * 24;
    length = 0.55 + (0.45 * (seed % 997)) / 996;
  }
  return { angle, turn: turn * shape.variation, lean: 0.18 * length * shape.variation };
}

const surfaceSteps = (detail) => 2 + detail * 2;
const surfacePerimeter = (ring, steps) =>
  ring.flatMap(([x, y], i) => {
    const [a, b] = ring[(i + 1) % ring.length];
    return Array.from({ length: steps }, (_, j) => [
      x + ((a - x) * j) / steps,
      y + ((b - y) * j) / steps,
    ]);
  });

// Each tile samples one world-space field while remaining a closed solid.
// Concentric polygon rings give every footprint comparable sampling density.
function surface({ ring, add, sides, faces, shoulder, sample, detail }) {
  const steps = surfaceSteps(detail),
    n = ring.length,
    edge = surfacePerimeter(ring, steps);
  const layers = steps / 2,
    length = edge.length;
  const top = (layer) => {
    const points = edge.map(([x, y]) => [(x * layer) / layers, (y * layer) / layers]);
    return add(points, (i) => sample(...points[i]));
  };
  const outer = top(layers);
  for (let i = 0; i < n; i++) {
    const k = i * steps,
      j = (i + 1) % n;
    faces.push(shoulder + i, shoulder + j, outer + ((k + steps) % length));
    for (let t = steps; t > 0; t--)
      faces.push(shoulder + i, outer + ((k + t) % length), outer + k + t - 1);
  }
  let last = outer;
  for (let layer = layers - 1; layer > 0; layer--) {
    const next = top(layer);
    sides(last, next, length);
    last = next;
  }
  const center = add([[0, 0]], sample(0, 0));
  for (let i = 0; i < length; i++) faces.push(last + i, last + ((i + 1) % length), center);
}
export function tilePlacement(project, row, column) {
  const { layout, shape } = project,
    { width, height, w, h, stepX, stepY } = gridMetrics(layout);
  const hex = layout.footprint === 'hex',
    triangle = layout.footprint === 'triangle',
    pentagon = layout.footprint === 'pentagon',
    circle = layout.footprint === 'circle';
  const flip = triangle && (row + column) % 2 ? 180 : 0;
  const angle =
    shape.family === 'surface'
      ? 0
      : shape.rotation + (shape.alternate && (row + column) % 2 ? 180 : 0);
  if (layout.footprint === 'organic') {
    const { x, y, w, h, ring, minX, minY } = organicCell(layout, row, column);
    return {
      x,
      y,
      w,
      h,
      ring,
      cx: -minX,
      cy: -minY,
      assemblyAngle: 0,
      residual: angle,
      transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x + minX, y + minY, 0, 1],
    };
  }
  const symmetry = circle ? 15 : hex ? 60 : 90,
    assemblyAngle = triangle ? flip : pentagon ? 0 : Math.round(angle / symmetry) * symmetry;
  const co = exact(Math.cos(radians(assemblyAngle))),
    si = exact(Math.sin(radians(assemblyAngle)));
  const x = -width / 2 + (column + ((hex || circle) && row % 2 ? 0.5 : 0)) * stepX + w / 2,
    y = height / 2 - row * stepY - h / 2;
  return {
    x,
    y,
    w,
    h,
    ring: footprintRing(layout, [w, h]),
    cx: w / 2,
    cy: h / 2,
    assemblyAngle,
    residual: angle - (triangle || pentagon ? 0 : assemblyAngle),
    transform: [
      co,
      si,
      0,
      0,
      -si || 0,
      co,
      0,
      0,
      0,
      0,
      1,
      0,
      x - (co * w) / 2 + (si * h) / 2,
      y - (si * w) / 2 - (co * h) / 2,
      0,
      1,
    ],
  };
}
function surfaceSampler(p, s, { x, y, transform }) {
  const span = gridMetrics(p.layout);
  return (u, v) =>
    s.minHeight +
    (s.maxHeight - s.minHeight) *
      fieldValue(
        p,
        0.5 + (x + transform[0] * u + transform[4] * v) / span.width,
        0.5 + (y + transform[1] * u + transform[5] * v) / span.height,
      );
}
function surfaceHeight(s, fullRing, sample) {
  const steps = surfaceSteps(s.detail),
    edge = surfacePerimeter(fullRing, steps),
    layers = steps / 2;
  let height = sample(0, 0);
  for (let layer = 1; layer <= layers; layer++)
    for (const [u, v] of edge)
      height = Math.max(height, sample((u * layer) / layers, (v * layer) / layers));

  return height;
}
function variationAt(p, row, column) {
  const { rows, columns } = p.layout;
  const sample = fieldValue(p, (column + 0.5) / columns, 1 - (row + 0.5) / rows);
  return { sample, ...tileVariation(p.shape, row, column, sample) };
}
const tileId = (row, column) =>
  `R${String(row + 1).padStart(2, '0')}-C${String(column + 1).padStart(2, '0')}`;
export function measureTile(p, row, column) {
  const pose = tilePlacement(p, row, column);
  const { shape: s, value } = variationAt(p, row, column);
  const height =
    s.family === 'surface'
      ? surfaceHeight(s, pose.ring, surfaceSampler(p, s, pose))
      : s.minHeight + (s.maxHeight - s.minHeight) * value;
  return {
    id: tileId(row, column),
    row,
    column,
    height,
    transform: pose.transform,
    dimensions: [pose.w, pose.h, height],
  };
}
export function generateTile(project, row, column, trusted = false, previewDetail) {
  const p = trusted ? project : validateProject(project),
    { rows, columns } = p.layout,
    hex = p.layout.footprint === 'hex';
  if (
    !Number.isInteger(row) ||
    row < 0 ||
    row >= rows ||
    !Number.isInteger(column) ||
    column < 0 ||
    column >= columns
  )
    throw Error('Tile index out of range');
  const { shape: s, value, sample, rotationDelta } = variationAt(p, row, column);
  const {
    x,
    y,
    w,
    h,
    cx,
    cy,
    ring: fullRing,
    residual: baseAngle,
    transform,
    assemblyAngle,
  } = tilePlacement(p, row, column);
  const simple = fullRing.length > 6 && previewDetail === 0;
  const ring = simple ? fullRing.filter((_, i) => i % 3 === 0) : fullRing,
    n = ring.length,
    b = s.baseThickness;
  const pose = s.family === 'surface' ? null : cellPose(p, row, column, sample);
  const symmetry = hex ? 60 : 90,
    turn = baseAngle + (pose?.turn ?? 0) + rotationDelta;
  const residual =
    (pose || rotationDelta) && n % 2 === 0 && n <= 6
      ? turn - Math.round(turn / symmetry) * symmetry
      : turn;
  const sponge = s.family === 'sponge' && previewDetail !== 0,
    perforated = s.family === 'sponge' && s.pores === 'through';
  let poreDiameter;
  let height = s.minHeight + (s.maxHeight - s.minHeight) * value;
  const relief = height - b;
  const vertices = [],
    faces = [];
  const add = (v, z) => {
    const start = vertices.length / 3;
    for (const [a, d] of v)
      vertices.push(cx + a, cy + d, typeof z === 'function' ? z(vertices.length / 3 - start) : z);
    return start;
  };
  const sides = (low, high, length) => {
    for (let i = 0; i < length; i++) {
      const j = (i + 1) % length;
      faces.push(low + i, low + j, high + j, low + i, high + j, high + i);
    }
  };
  const inset = s.base === 'straight' ? 1 : 1 - 2 * s.baseInset;
  const foot = ring.map(([a, d]) => [a * inset, d * inset]);
  const footStart = add(foot, 0);
  if (!sponge || !perforated) for (let i = 1; i < n - 1; i++) faces.push(0, i + 1, i);
  const bottom = foot.map(([a, d]) => ({ x: cx + a, y: cy + d }));
  let lower = 0;
  if (s.base === 'step') {
    const lip = add(foot, b * 0.5);
    sides(lower, lip, n);
    lower = lip;
  }
  if (s.base !== 'straight') {
    const lip = add(ring, b * 0.78);
    sides(lower, lip, n);
    lower = lip;
  }
  const shoulder = add(ring, b);
  sides(lower, shoulder, n);
  const bounded = n !== 4 && n !== 6,
    step = 360 / n,
    capAngle = bounded ? residual - Math.round(residual / step) * step : residual;
  const co = exact(Math.cos(radians(capAngle))),
    si = exact(Math.sin(radians(capAngle)));
  const rotated = (a, d) => [co * a - si * d, si * a + co * d];
  const ox = w * s.offsetX,
    oy = h * s.offsetY,
    offsetCos = exact(Math.cos(radians(residual))),
    offsetSin = exact(Math.sin(radians(residual)));
  const leanAngle = (pose?.angle ?? 0) - radians(assemblyAngle);
  const offset = [
    offsetCos * ox - offsetSin * oy + Math.cos(leanAngle) * w * (pose?.lean ?? 0),
    offsetSin * ox + offsetCos * oy + Math.sin(leanAngle) * h * (pose?.lean ?? 0),
  ];
  // Fit the cap as a unit to the polygon's interior half-planes. Base footprint never rotates off lattice.
  const fit = (points) => {
    let scale = 1;
    for (let i = 0; i < n; i++) {
      const [a, d] = ring[i],
        [c, e] = ring[(i + 1) % n],
        nx = e - d,
        ny = a - c,
        limit = (nx * a + ny * d) * 0.98;
      for (const [px, py] of points) {
        const outward = nx * px + ny * py;
        if (outward > limit) scale = Math.min(scale, limit / outward);
      }
    }
    return points.map(([a, d]) => [a * scale, d * scale]);
  };
  const capPoint = (a, d) => {
    const [u, v] = rotated(a, d);
    return [offset[0] + u, offset[1] + v];
  };
  let handled;
  if (s.family === 'flared') {
    const angle = pose ? leanAngle : radians(residual);
    buildFlaredCup({
      shape: s,
      ring,
      shoulder,
      add,
      sides,
      faces,
      offset,
      direction: [Math.cos(angle), Math.sin(angle)],
      b,
      height,
      detail: previewDetail ?? s.detail,
    });
    handled = true;
  } else if (s.family === 'surface') {
    const sample = surfaceSampler(p, s, { x, y, transform });
    height = s.minHeight;
    surface({
      ring,
      add,
      sides,
      faces,
      shoulder,
      detail: previewDetail ?? s.detail,
      sample: (u, v) => {
        const z = sample(u, v);
        height = Math.max(height, z);
        return z;
      },
    });
    // Plate grouping/limits use the print height even with a lighter preview.
    if (previewDetail !== undefined) {
      height = surfaceHeight(s, fullRing, sample);
    }
    handled = true;
  } else if (simple) handled = false;
  else if (sponge) {
    poreDiameter = buildSponge({
      shape: s,
      ring,
      footStart,
      inset,
      shoulder,
      offset,
      residual,
      b,
      height,
      row,
      column,
      detail: previewDetail ?? s.detail,
      add,
      sides,
      faces,
    });
    handled = true;
  } else
    handled = buildForm({
      shape: s,
      ring,
      w,
      h,
      residual,
      b,
      height,
      relief,
      add,
      sides,
      faces,
      shoulder,
      fit,
      capPoint,
      detail: previewDetail,
      seed: (p.field.seed ^ Math.imul(row + 1, 19349663) ^ Math.imul(column + 1, 73856093)) >>> 0,
    });
  if (!handled && s.family === 'peak') {
    const peak = add(fit([offset]), height);
    for (let i = 0; i < n; i++) faces.push(shoulder + i, shoulder + ((i + 1) % n), peak);
  } else if (!handled && s.family === 'coral') {
    const resolution = n > 6 ? 1 : bounded ? 4 : 24 / n;
    const subdivisions =
        previewDetail === undefined ? resolution : Math.min(resolution, previewDetail + 2),
      length = n * subdivisions;
    // Rotate the scallop profile through a fixed radial parameterization. Turning
    // the mouth's vertices across their shoulder sectors can fold the sidewalls.
    const waves = Array.from({ length }, (_, i) =>
        Math.cos(((i * 2 * Math.PI) / length - radians(residual)) * s.lobes),
      ),
      maxWave = Math.max(...waves);
    const mouth = fit(
      Array.from({ length }, (_, i) => {
        const phase = (i * 2 * Math.PI) / length,
          r = s.taper * (0.83 + 0.15 * waves[i]);
        if (bounded) {
          const a = ring[Math.floor(i / subdivisions)],
            d = ring[(Math.floor(i / subdivisions) + 1) % n],
            t = (i % subdivisions) / subdivisions;
          return [
            offset[0] + (a[0] + (d[0] - a[0]) * t) * r,
            offset[1] + (a[1] + (d[1] - a[1]) * t) * r,
          ];
        }
        const a = phase + radians(hex ? -150 : -135);
        return [offset[0] + ((Math.cos(a) * w) / 2) * r, offset[1] + ((Math.sin(a) * h) / 2) * r];
      }),
    );
    const crest = (i) =>
      height - (relief * Math.min(0.15, s.cupDepth * 0.6) * (maxWave - waves[i])) / 2;
    const outer = add(mouth, crest);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n,
        edge = i * subdivisions;
      faces.push(shoulder + i, shoulder + j, outer + ((edge + subdivisions) % length));
      for (let k = subdivisions; k > 0; k--)
        faces.push(shoulder + i, outer + ((edge + k) % length), outer + edge + k - 1);
    }
    const center = mouth.reduce(([a, d], [c, e]) => [a + c / length, d + e / length], [0, 0]);
    const innerPoints = mouth.map(([a, d]) => [
      center[0] + (a - center[0]) * 0.68,
      center[1] + (d - center[1]) * 0.68,
    ]);
    const inner = add(innerPoints, (i) => crest(i) - relief * s.cupDepth * 0.1);
    const floor = add([center], height - relief * s.cupDepth);
    sides(outer, inner, length);
    for (let i = 0; i < length; i++) faces.push(inner + i, inner + ((i + 1) % length), floor);
  } else if (!handled) {
    const narrow = s.family === 'ridge' ? 1 - s.ridge : 1;
    const top = fit(
      ring.map(([a, d]) => {
        if (!bounded) return capPoint(a * s.taper, d * s.taper * narrow);
        // Keep cyclic vertex correspondence on odd polygons. Rotate only the
        // ridge's compression axis, not the polygon around its shoulder vertices.
        const u = (a * offsetCos + d * offsetSin) * s.taper,
          v = (-a * offsetSin + d * offsetCos) * s.taper * narrow;
        return [
          offset[0] + u * offsetCos - v * offsetSin,
          offset[1] + u * offsetSin + v * offsetCos,
        ];
      }),
    );
    const upper = add(top, height);
    sides(shoulder, upper, n);
    for (let i = 1; i < n - 1; i++) faces.push(upper, upper + i, upper + i + 1);
  }
  const positions = new Float32Array(faces.length * 3);
  for (let i = 0; i < faces.length; i++) {
    const at = faces[i] * 3;
    positions[i * 3] = vertices[at];
    positions[i * 3 + 1] = vertices[at + 1];
    positions[i * 3 + 2] = vertices[at + 2];
  }
  return {
    id: tileId(row, column),
    row,
    column,
    height,
    value,
    positions,
    transform,
    bottom,
    center: [x, y],
    assemblyAngle,
    baseThickness: b,
    baseInset: s.baseInset,
    taper: s.taper,
    dimensions: [w, h, height],
    ...(p.layout.footprint === 'organic' ? { labelSize: Math.min(w, h) } : null),
    ...(s.family === 'sponge' ? { perforated, poreDiameter } : null),
  };
}
export function validateMesh(positions) {
  const errors = [],
    min = [Infinity, Infinity, Infinity],
    max = [-Infinity, -Infinity, -Infinity];
  if (
    !positions ||
    positions.length === 0 ||
    positions.length % 9 ||
    Array.from(positions).some((v) => !Number.isFinite(v))
  ) {
    return {
      valid: false,
      errors: ['Invalid or non-finite triangle buffer'],
      volume: 0,
      bounds: { min, max },
      triangles: 0,
    };
  }
  for (let i = 0; i < positions.length; i++) {
    const a = i % 3;
    min[a] = Math.min(min[a], positions[i]);
    max[a] = Math.max(max[a], positions[i]);
  }
  const epsilon = Math.max(1e-5, Math.hypot(...max.map((v, i) => v - min[i])) * 1e-7);
  // Canonical solids reuse exactly matching coordinates; quantization welds flat-shading duplicates.
  const key = (v) => v.map((x) => Math.round(x / epsilon)).join(',');
  const edges = new Map();
  let volume = 0;
  for (let i = 0; i < positions.length; i += 9) {
    const a = Array.from(positions.slice(i, i + 3)),
      b = Array.from(positions.slice(i + 3, i + 6)),
      c = Array.from(positions.slice(i + 6, i + 9));
    const ab = b.map((v, j) => v - a[j]),
      ac = c.map((v, j) => v - a[j]);
    const cross = [
      ab[1] * ac[2] - ab[2] * ac[1],
      ab[2] * ac[0] - ab[0] * ac[2],
      ab[0] * ac[1] - ab[1] * ac[0],
    ];
    if (Math.hypot(...cross) / 2 <= epsilon ** 2) errors.push('Degenerate triangle');
    volume +=
      (a[0] * (b[1] * c[2] - b[2] * c[1]) +
        a[1] * (b[2] * c[0] - b[0] * c[2]) +
        a[2] * (b[0] * c[1] - b[1] * c[0])) /
      6;
    for (const [u, v] of [
      [a, b],
      [b, c],
      [c, a],
    ]) {
      const ku = key(u),
        kv = key(v),
        edgeKey = [ku, kv].sort().join('|');
      const edge = edges.get(edgeKey) || { count: 0, direction: 0 };
      edge.count++;
      edge.direction += ku < kv ? 1 : -1;
      edges.set(edgeKey, edge);
    }
  }
  if ([...edges.values()].some((e) => e.count !== 2 || e.direction !== 0))
    errors.push('Open/non-manifold edge or inconsistent winding');
  if (volume <= epsilon ** 3) errors.push('Nonpositive enclosed volume');
  return {
    valid: errors.length === 0,
    errors: [...new Set(errors)],
    volume,
    bounds: { min, max },
    triangles: positions.length / 9,
  };
}
export function placeTile(tile, positions, offset) {
  const { positions: local, transform: m, bottom: _bottom, ...metadata } = tile;
  for (let i = 0; i < local.length; i += 3) {
    const x = local[i],
      y = local[i + 1];
    positions[offset + i] = m[0] * x + m[4] * y + m[12];
    positions[offset + i + 1] = m[1] * x + m[5] * y + m[13];
    positions[offset + i + 2] = local[i + 2];
  }
  return { ...metadata, start: offset / 3, count: local.length / 3 };
}
export function panelPlan(project, preview = false) {
  const { layout, shape } = project,
    cells = activeCells(layout),
    { width, height } = gridMetrics(layout),
    firstCell = cells[0] ?? 0;
  const tile = (detail) =>
    generateTile(
      project,
      Math.floor(firstCell / layout.columns),
      firstCell % layout.columns,
      true,
      detail,
    );
  let detail,
    first = tile();
  if (preview && (first.positions.length / 9) * cells.length > PREVIEW_TRIANGLE_LIMIT) {
    for (detail = shape.detail - 1; detail >= 0; detail--) {
      first = tile(detail);
      if ((first.positions.length / 9) * cells.length <= PREVIEW_TRIANGLE_LIMIT) break;
    }
    detail = Math.max(0, detail);
  }
  return { cells, first, detail, width, height, depth: shape.maxHeight, count: cells.length };
}
export async function generatePanel(project, { preview = false, checkpoint } = {}) {
  const p = validateProject(project),
    { cells, first, detail, ...bounds } = panelPlan(p, preview);
  const stride = first.positions.length,
    positions = new Float32Array(cells.length * stride),
    tiles = [];
  const batch = Math.max(8, Math.min(64, Math.floor(72000 / stride)));
  for (const [i, cell] of cells.entries()) {
    const tile =
      i === 0
        ? first
        : generateTile(
            p,
            Math.floor(cell / p.layout.columns),
            cell % p.layout.columns,
            true,
            detail,
          );
    tiles.push(placeTile(tile, positions, i * stride));
    if (checkpoint && (i + 1) % batch === 0 && !(await checkpoint())) return null;
  }
  return { ...bounds, simplified: detail !== undefined, positions, tiles };
}
export function printWarnings(project, tile) {
  const { layout, shape, print } = project,
    warnings = [],
    [w, d] = tile.dimensions ?? footprintDimensions(layout);
  if (w > print.bedX || d > print.bedY || tile.height > print.bedZ)
    warnings.push('Part exceeds the selected printer build volume.');
  else if (w > print.bedX - 2 * print.margin || d > print.bedY - 2 * print.margin)
    warnings.push('Part does not fit inside the packed plate margin.');
  if (shape.family === 'peak')
    warnings.push('Sharp peak: tip fidelity depends on nozzle and layer settings.');
  if (shape.family === 'coral' || shape.family === 'flared')
    warnings.push('Inspect the coral rim and low cup layers in your slicer.');
  if (shape.family === 'sponge') {
    warnings.push('Inspect the pore walls, openings and overhangs in your slicer.');
    if (tile.poreDiameter < Math.max(print.minFeature, print.nozzle * 2))
      warnings.push('Some pore openings are narrower than the print profile advisory.');
  }
  if (shape.family === 'mushroom') warnings.push('The mushroom cap overhang may need supports.');
  if (shape.family === 'taper' && layout.tileSize * (tile.taper ?? shape.taper) < print.minFeature)
    warnings.push('Top plateau is smaller than your minimum feature advisory.');
  if ((tile.baseThickness ?? shape.baseThickness) < print.minFeature)
    warnings.push('Base thickness is below your minimum feature advisory.');
  if (
    shape.base !== 'straight' &&
    layout.tileSize * (tile.baseInset ?? shape.baseInset) >
      (tile.baseThickness ?? shape.baseThickness) * 0.78
  )
    warnings.push('The inset foot may require support under the wider base.');
  return warnings;
}
