// Procedural forms operate in the local, convex CCW footprint.
export const FORM_CONTROLS = {
  twist: ['strength', 'twist', 'curve', 'taper', 'detail'],
  cone: ['strength', 'curve', 'taper', 'detail'],
  mushroom: ['strength', 'curve', 'taper', 'detail'],
  fold: ['strength', 'twist', 'curve', 'lobes', 'detail'],
  bowl: ['strength', 'curve', 'cupDepth', 'detail'],
  helix: ['strength', 'twist', 'curve', 'lobes', 'detail'],
  dome: ['strength', 'curve', 'detail'],
  leaf: ['strength', 'twist', 'curve', 'ridge', 'detail'],
  moss: ['strength', 'curve', 'lobes', 'detail'],
  ripple: ['strength', 'twist', 'curve', 'lobes', 'detail'],
};

const TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export function buildForm(ctx) {
  const { shape: s, ring, shoulder, add, sides, faces, b, height, relief } = ctx;
  const family = s.family;
  if (!Object.prototype.hasOwnProperty.call(FORM_CONTROLS, family)) return false;
  const n = ring.length;
  const detail = clamp(Math.round(ctx.detail ?? s.detail ?? 2), 0, 3);
  const strength = clamp(s.strength ?? 0.6, 0.1, 1);
  const curve = clamp(s.curve ?? 1, 0.25, 2.5);
  const twist = ((s.twist ?? 0) * Math.PI) / 180;
  const taper = clamp(s.taper ?? 0.5, 0.05, 0.95);
  const lobes = clamp(Math.round(s.lobes ?? 5), 3, 12);
  const angle = ((ctx.residual ?? 0) * Math.PI) / 180;
  const co = Math.cos(angle),
    si = Math.sin(angle);
  const fan = (loop, length, center) => {
    for (let i = 0; i < length; i++) faces.push(loop + i, loop + ((i + 1) % length), center);
  };
  // One triangle to the next coarse corner, then one for every subdivision.
  const stitch = (inner, subdivisions) => {
    const length = n * subdivisions;
    for (let i = 0; i < n; i++) {
      const start = i * subdivisions;
      faces.push(shoulder + i, shoulder + ((i + 1) % n), inner + ((start + subdivisions) % length));
      for (let k = subdivisions; k > 0; k--)
        faces.push(shoulder + i, inner + ((start + k) % length), inner + start + k - 1);
    }
  };
  const subdivide = (count) => {
    const points = [];
    for (let i = 0; i < n; i++) {
      const a = ring[i],
        d = ring[(i + 1) % n];
      for (let j = 0; j < count; j++) {
        const t = j / count;
        points.push([a[0] * (1 - t) + d[0] * t, a[1] * (1 - t) + d[1] * t]);
      }
    }
    return points;
  };

  if (family === 'twist') {
    // Small angular increments avoid crossing between successive convex rings.
    const levels = 5 + detail;
    const orientation = ((((angle + Math.PI / n) % (TAU / n)) + TAU / n) % (TAU / n)) - Math.PI / n;
    let previous = shoulder;
    for (let j = 1; j <= levels; j++) {
      const t = j / levels,
        a = (twist + orientation) * Math.pow(t, curve),
        c = Math.cos(a),
        d = Math.sin(a);
      const scale = 1 - (1 - taper) * (0.35 + 0.65 * strength) * t;
      const points = ctx.fit(
        ring.map(([x, y]) => [(c * x - d * y) * scale, (d * x + c * y) * scale]),
      );
      const next = add(points, b + relief * t);
      sides(previous, next, n);
      previous = next;
    }
    const center = add([[0, 0]], height);
    fan(previous, n, center);
    return true;
  }

  const subdivisions = detail + 1;
  const perimeter = subdivide(subdivisions),
    length = perimeter.length;
  if (family === 'cone' || family === 'mushroom') {
    // A circle inside the footprint, sampled at the perimeter's ordered angles.
    let radius = Infinity;
    for (let i = 0; i < n; i++) {
      const [x, y] = ring[i],
        [u, v] = ring[(i + 1) % n];
      radius = Math.min(radius, (x * v - y * u) / Math.hypot(u - x, v - y));
    }
    const circle = perimeter.map(([x, y]) => {
      const r = Math.hypot(x, y);
      return [(x / r) * radius * 0.96, (y / r) * radius * 0.96];
    });
    const levels = family === 'mushroom' ? 5 + detail : 3 + detail;
    const offset = ctx.fit([ctx.capPoint(0, 0)])[0].map((x) => x * 0.32);
    let previous;
    for (let j = 0; j < levels; j++) {
      const t = j / (levels - 1);
      let scale;
      if (family === 'cone')
        scale = 1 - (1 - taper * (0.08 + 0.1 * strength)) * Math.pow(t, 1 / curve);
      else {
        // Stem widens into a cap while height always increases.
        const stem = 0.18 + 0.15 * taper;
        const transition = clamp((t - 0.48) / 0.32, 0, 1);
        scale = stem + (1 - stem) * Math.pow(transition, curve) * (0.65 + 0.35 * strength);
        if (t > 0.8) scale *= 1 - (0.48 * (t - 0.8)) / 0.2;
      }
      const points = circle.map(([x, y]) => [
        x * scale * 0.78 + offset[0] * t,
        y * scale * 0.78 + offset[1] * t,
      ]);
      const z = b + relief * (0.04 + 0.91 * t);
      const next = add(points, z);
      if (j === 0) stitch(next, subdivisions);
      else sides(previous, next, length);
      previous = next;
    }
    const center = add([offset], height);
    fan(previous, length, center);
    return true;
  }

  // Nested, homothetic loops stay strictly within every convex footprint,
  // including triangles and pentagons. Rotate only the evaluated coordinates.
  const loops = 2 + detail;
  const samples = [];
  const maxX = Math.max(...ring.map((p) => Math.abs(p[0])));
  const maxY = Math.max(...ring.map((p) => Math.abs(p[1])));
  const phase = (((ctx.seed ?? 0) >>> 0) / 4294967296) * TAU;
  const profile = (x, y, r) => {
    const u = (co * x + si * y) / maxX,
      v = (-si * x + co * y) / maxY;
    const theta = Math.atan2(v, u),
      rr = Math.hypot(u, v);
    switch (family) {
      case 'fold': {
        const f = (u * Math.cos(twist) + v * Math.sin(twist)) * lobes * 0.5 + v * v * 0.6;
        const crease = 2 * Math.abs(f - Math.floor(f) - 0.5);
        return Math.pow(crease, curve) * (0.96 - 0.2 * r);
      }
      case 'bowl':
        return Math.pow(r, curve) + 0.07 * (1 - r);
      case 'helix': {
        const phase = (theta * lobes + twist * 2) / TAU - rr * 0.75;
        const ramp = phase - Math.floor(phase);
        return (ramp ** curve - 0.5) * Math.min(1, rr * 3) + 0.5;
      }
      case 'dome':
        return Math.pow(Math.max(0, 1 - r * r), curve * 0.6);
      case 'leaf': {
        const a = twist,
          q = u * Math.cos(a) + v * Math.sin(a),
          p = -u * Math.sin(a) + v * Math.cos(a);
        const outline = Math.pow(Math.max(0, 1 - Math.abs(q)), curve * 0.55);
        const blade = Math.max(0, 1 - Math.abs(p) / Math.max(0.1, outline * 0.8));
        const veins = 0.72 + 0.28 * Math.cos(18 * q - 17 * Math.abs(p));
        return outline * (blade * veins + (s.ridge ?? 0.3) * Math.exp(-Math.abs(p) * 22));
      }
      case 'moss': {
        const patch =
          (3 +
            Math.sin(u * lobes * 3 + phase) * Math.cos(v * lobes * 2 - phase) +
            Math.sin((u + v) * lobes * 2.3 + phase * 1.7) +
            Math.cos(Math.hypot(u - 0.2, v + 0.1) * lobes * 4)) /
          6;
        return patch ** curve;
      }
      case 'ripple':
        return (
          0.5 +
          0.5 *
            Math.cos(rr * lobes * Math.PI - twist * 3) *
            Math.pow(Math.max(0, 1 - 0.3 * r), curve)
        );
    }
  };
  for (let j = 0; j < loops; j++) {
    const r = 0.97 * (1 - j / loops);
    samples.push(
      perimeter.map(([x, y]) => ({ point: [x * r, y * r], value: profile(x * r, y * r, r) })),
    );
  }
  const centerValue = profile(0, 0, 0);
  const values = samples
    .flat()
    .map((p) => p.value)
    .concat(centerValue);
  const lo = Math.min(...values),
    hi = Math.max(...values),
    range = hi - lo || 1;
  const amplitude = strength * (family === 'bowl' ? s.cupDepth : 0.85);
  const z = (value) => b + relief * (1 - amplitude + (amplitude * (value - lo)) / range);
  let previous;
  for (const loop of samples) {
    const next = add(
      loop.map((p) => p.point),
      (i) => z(loop[i].value),
    );
    if (previous === undefined) stitch(next, subdivisions);
    else sides(previous, next, length);
    previous = next;
  }
  const center = add([[0, 0]], z(centerValue));
  fan(previous, length, center);
  return true;
}
