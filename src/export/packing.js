const positive = (n) => Number.isFinite(n) && n > 0;
export const PLATE_GROUPS = [
  ['color', 'By colour · one filament per plate'],
  ['mixed', 'Mixed colours · multi-filament'],
  ['row', 'By assembly row'],
  ['height', 'By height band'],
];

/** Deterministic shelf packing in coordinates relative to the printable origin. */
export function packPlates(print, parts, { group = 'color', heightBand = 10, reserve = 0 } = {}) {
  if (!print || !Array.isArray(parts)) throw TypeError('Print dimensions and parts are required.');
  if (!PLATE_GROUPS.some(([id]) => id === group)) throw Error('Unknown plate grouping.');
  if (
    !positive(heightBand) ||
    heightBand > 200 ||
    !Number.isFinite(reserve) ||
    reserve < 0 ||
    reserve > 500
  )
    throw Error('Invalid height band or reserved space.');
  for (const key of ['bedX', 'bedY', 'bedZ'])
    if (!positive(print[key])) throw RangeError(`${key} must be positive and finite`);
  for (const key of ['margin', 'spacing'])
    if (!Number.isFinite(print[key]) || print[key] < 0)
      throw RangeError(`${key} must be finite and non-negative`);
  const { margin, spacing } = print,
    right = print.bedX - margin - reserve,
    top = print.bedY - margin,
    groups = new Map();
  const obstacles = (print.keepOuts ?? []).map(({ x, y, w, h }) => ({
    left: x - spacing,
    right: x + w + spacing,
    bottom: y - spacing,
    top: y + h + spacing,
  }));
  for (const part of parts) {
    if (
      !part ||
      !Array.isArray(part.dimensions) ||
      part.dimensions.length !== 3 ||
      !part.dimensions.every(positive) ||
      !Number.isInteger(part.paletteIndex) ||
      part.paletteIndex < 0
    )
      throw Error(`Invalid part ${part?.id ?? ''}`);
    const [w, d, h] = part.dimensions;
    if (w > right - margin || d > top - margin || h > print.bedZ)
      throw RangeError(
        `Part ${part.id} does not fit the build volume with the selected margin and reserve.`,
      );
    const key =
      group === 'color'
        ? part.paletteIndex
        : group === 'row'
          ? part.row
          : group === 'height'
            ? Math.floor(h / heightBand)
            : 0;
    if (!Number.isInteger(key) || key < 0) throw Error(`Invalid group for ${part.id}`);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(part);
  }
  const result = [];
  for (const [key, bucket] of groups) {
    const variable = bucket.some(
      (part) =>
        part.dimensions[0] !== bucket[0].dimensions[0] ||
        part.dimensions[1] !== bucket[0].dimensions[1],
    );
    if (!variable) {
      result.push(...shelf(bucket, key, result.length));
      continue;
    }
    let baseline, error;
    try {
      baseline = shelf(bucket, key, result.length);
    } catch (reason) {
      error = reason;
    }
    const packed = fitVariable(
      bucket,
      { left: margin, bottom: margin, right, top },
      obstacles,
      spacing,
    );
    if (packed && (!baseline || packed.length < baseline.length)) {
      for (const placements of packed) {
        const plate = describe(key, result.length + 1);
        plate.parts = placements.map(({ part, x, y }) => ({ id: part.id, x, y }));
        plate.paletteIndices = [...new Set(placements.map(({ part }) => part.paletteIndex))];
        result.push(plate);
      }
    } else if (baseline) result.push(...baseline);
    else throw error;
  }
  return result;

  function describe(key, index) {
    const tag =
      group === 'color'
        ? `colour${key + 1}`
        : group === 'row'
          ? `row${String(key + 1).padStart(2, '0')}`
          : group === 'height'
            ? `height${key * heightBand}-${(key + 1) * heightBand}`
            : 'mixed';
    const label =
      group === 'color'
        ? `Colour ${key + 1}`
        : group === 'row'
          ? `Row ${key + 1}`
          : group === 'height'
            ? `${key * heightBand}–${(key + 1) * heightBand} mm`
            : 'Mixed colours';
    return {
      index,
      group,
      key,
      tag,
      label,
      paletteIndex: group === 'color' ? key : null,
      paletteIndices: [],
      parts: [],
    };
  }
  function shelf(bucket, key, offset) {
    const shelves = [];
    let plate = null,
      x = margin,
      y = margin,
      rowDepth = 0,
      nextClearY = Infinity,
      colors;
    const begin = () => {
      colors = new Set();
      plate = describe(key, offset + shelves.length + 1);
      shelves.push(plate);
      x = y = margin;
      rowDepth = 0;
      nextClearY = Infinity;
    };
    for (const part of bucket) {
      const [w, d] = part.dimensions;
      if (!plate) begin();
      while (true) {
        if (y + d > top) {
          if (!plate.parts.length)
            throw Error(
              `No usable area on the plate fits ${part.id}. Reduce margin, reserve or part size.`,
            );
          begin();
          continue;
        }
        if (x + w > right) {
          // If no part was placed, try the first height where a blocking
          // keep-out ends instead of skipping a whole part-height of bed.
          y = rowDepth > 0 ? y + rowDepth + spacing : Math.min(y + d + spacing, nextClearY);
          x = margin;
          rowDepth = 0;
          nextClearY = Infinity;
          continue;
        }
        const hit = obstacles.find(
          (o) => x < o.right && x + w > o.left && y < o.top && y + d > o.bottom,
        );
        if (hit) {
          nextClearY = Math.min(nextClearY, hit.top);
          x = hit.right;
          continue;
        }
        plate.parts.push({ id: part.id, x, y });
        if (!colors.has(part.paletteIndex)) {
          colors.add(part.paletteIndex);
          plate.paletteIndices.push(part.paletteIndex);
        }
        x += w + spacing;
        rowDepth = Math.max(rowDepth, d);
        break;
      }
    }
    return shelves;
  }
}

// Deterministic best-fit guillotine packing for irregular bounds. Each part
// owns clearance on its right/top; extend the printable rectangle so that
// the virtual clearance does not consume the configured bed margin.
function fitVariable(parts, bed, obstacles, spacing) {
  let stock = [{ ...bed, right: bed.right + spacing, top: bed.top + spacing }];
  const valid = (r) => r.right - r.left > 0 && r.top - r.bottom > 0;
  for (const o of obstacles) {
    const obstacle = { ...o, left: o.left + spacing, bottom: o.bottom + spacing };
    stock = stock.flatMap((r) => {
      const left = Math.max(r.left, obstacle.left),
        right = Math.min(r.right, obstacle.right),
        bottom = Math.max(r.bottom, obstacle.bottom),
        top = Math.min(r.top, obstacle.top);
      if (left >= right || bottom >= top) return [r];
      return [
        { ...r, right: left },
        { ...r, left: right },
        { left, right, bottom: r.bottom, top: bottom },
        { left, right, bottom: top, top: r.top },
      ].filter(valid);
    });
    if (stock.length > 256) return null;
  }
  const ordered = [...parts].sort(
    (a, b) =>
      b.dimensions[0] * b.dimensions[1] - a.dimensions[0] * a.dimensions[1] ||
      b.dimensions[1] - a.dimensions[1],
  );
  const plates = [];
  for (const part of ordered) {
    const w = part.dimensions[0] + spacing,
      d = part.dimensions[1] + spacing;
    let best = null;
    const find = (free, index) => {
      for (let slot = 0; slot < free.length; slot++) {
        const r = free[slot],
          rw = r.right - r.left,
          rd = r.top - r.bottom;
        if (rw < w || rd < d) continue;
        const waste = rw * rd - w * d;
        if (!best || waste < best.waste) best = { slot, index, waste };
      }
    };
    // Bound the search on enormous layouts. The old packing competes as a fallback.
    for (let i = Math.max(0, plates.length - 24); i < plates.length; i++) find(plates[i].free, i);
    if (!best) {
      find(stock, plates.length);
      if (!best) return null;
      plates.push({ free: [...stock], parts: [] });
    }
    const plate = plates[best.index],
      { left, bottom, right, top } = plate.free[best.slot],
      x = left + w,
      y = bottom + d;
    plate.parts.push({ part, x: left, y: bottom });
    const splits =
      right - x > top - y
        ? [
            { left: x, right, bottom, top },
            { left, right: x, bottom: y, top },
          ]
        : [
            { left: x, right, bottom, top: y },
            { left, right, bottom: y, top },
          ];
    plate.free.splice(best.slot, 1, ...splits.filter(valid));
    if (plate.free.length > 256) return null;
  }
  return plates.map((p) => p.parts);
}

/** A single-colour plate can reuse filament 1; mixed groups require explicit, distinct slots. */
export function mixedPlateColours(plates) {
  return new Set(
    plates.flatMap((plate) => (plate.paletteIndices.length > 1 ? plate.paletteIndices : [])),
  );
}
export function validateFilaments(plates, template, mapping = {}) {
  if (!template) return {};
  const used = [...new Set(plates.flatMap((plate) => plate.paletteIndices))];
  const mixed = mixedPlateColours(plates);
  const slots = Object.fromEntries(
    used.map((index) => {
      const slot = Number(mapping[index] ?? (mixed.has(index) ? NaN : 1));
      if (!Number.isInteger(slot) || slot < 1 || slot > template.slots.length)
        throw Error(`Assign colour ${index + 1} to a configured filament slot in your template.`);
      return [index, slot];
    }),
  );
  if (
    plates.some(
      ({ paletteIndices }) =>
        new Set(paletteIndices.map((i) => slots[i])).size !== paletteIndices.length,
    )
  )
    throw Error(
      'Colours on the same plate need a different filament slot for each colour. Choose By colour to swap filament between plates.',
    );
  return slots;
}
