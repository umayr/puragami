// A solid with a deep, thin-rimmed bowl. Each pair of upper rings uses the
// same rays and height profile, so the rim thickness cannot invert on tilt.
export function buildFlaredCup({
  shape,
  ring,
  shoulder,
  add,
  sides,
  faces,
  offset,
  direction,
  b,
  height,
  detail,
}) {
  const n = ring.length,
    relief = height - b,
    levels = detail === 0 ? 1 : 3 + detail;
  const radius = Math.min(
    ...ring.map(([x, y], i) => {
      const [u, v] = ring[(i + 1) % n];
      return (x * v - y * u) / Math.hypot(u - x, v - y);
    }),
  );
  const mouth = 0.7 + 0.23 * shape.taper;
  // The outline remains inside each site's cell even at maximum lean.
  const [dx, dy] = offset,
    mag = Math.hypot(dx, dy),
    shift = mag > 0 ? Math.min((0.065 * radius) / mag, 1) : 0;
  const ox = dx * shift,
    oy = dy * shift;
  const gradients = ring.map(([x, y]) => x * direction[0] + y * direction[1]),
    high = Math.max(...gradients),
    low = Math.min(...gradients);
  const floorFraction = Math.max(0.08, 1 - shape.cupDepth);
  const slope = shape.rimTilt;
  const crest = gradients.map((g) => 1 - (slope * (high - g)) / (high - low));
  const f = (t) => 0.83 + 0.17 * t ** 1.45;
  const plane = (t, liner = false) =>
    ring.map(([x, y]) => {
      const scale = mouth * f(t),
        thickness = Math.min(0.44, shape.rimThickness / (radius * scale));
      const r = scale * (liner ? 1 - thickness : 1);
      return [r * x + ox * t, r * y + oy * t];
    });
  const z = (t, i) => b + t * relief * crest[i];
  let old = shoulder;
  for (let i = 1; i <= levels; i++) {
    const t = i / levels,
      next = add(plane(t), (k) => z(t, k));
    sides(old, next, n);
    old = next;
  }
  const rim = add(plane(1, true), (k) => z(1, k));
  sides(old, rim, n);
  old = rim;
  for (let j = 1; j <= levels; j++) {
    const t = 1 - ((1 - floorFraction) * j) / levels,
      next = add(plane(t, true), (k) => z(t, k));
    sides(old, next, n);
    old = next;
  }
  const center = add(
    [[ox * floorFraction, oy * floorFraction]],
    b + floorFraction * relief * (1 - slope / 2),
  );
  for (let i = 0; i < n; i++) faces.push(old + i, old + ((i + 1) % n), center);
}
