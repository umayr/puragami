import { colorIndex } from './project.js';

// Rough, slicer-independent figures for typical FDM settings. The typical
// figure models a printed shell (walls, top and bottom) around sparse infill;
// the solid figure is the upper bound if every part were printed 100% solid.
export const ESTIMATE_ASSUMPTIONS = {
  density: 1.24, // g/cm³, PLA
  diameter: 1.75, // mm filament
  shell: 0.84, // mm: two 0.42 mm walls, and roughly the same top/bottom skin
  infill: 0.15, // sparse infill fraction of the remaining interior
  flow: 10, // mm³/s average volumetric rate including travel and layer changes
};

/** Solid volume (mm³) and surface area (mm²) of each placed tile in a panel's shared buffer. */
export function tileSolids(positions, tiles) {
  return tiles.map(({ start, count }) => {
    let volume = 0,
      area = 0;
    for (let i = start * 3, end = (start + count) * 3; i < end; i += 9) {
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = positions.subarray(i, i + 9);
      volume +=
        (ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)) / 6;
      const ux = bx - ax,
        uy = by - ay,
        uz = bz - az,
        vx = cx - ax,
        vy = cy - ay,
        vz = cz - az;
      area += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
    }
    // Mirrored placements flip winding; the solid's size is the magnitude.
    return { volume: Math.abs(volume), area };
  });
}

/** Printed material (mm³) for one solid under the assumed shell and infill. */
export function printedVolume({ volume, area }, { shell, infill } = ESTIMATE_ASSUMPTIONS) {
  const skin = Math.min(volume, area * shell);
  return skin + infill * (volume - skin);
}

/** Per-colour and total filament and time estimates for a generated panel. */
export function printEstimate(project, panel, assumptions = ESTIMATE_ASSUMPTIONS) {
  const { density, diameter, flow } = assumptions;
  const solids = tileSolids(panel.positions, panel.tiles),
    section = Math.PI * (diameter / 2) ** 2,
    grams = (mm3) => (mm3 / 1000) * density,
    colours = project.palette.colors.map((color, index) => ({
      index,
      color,
      parts: 0,
      solid: 0,
      printed: 0,
    }));
  panel.tiles.forEach((tile, i) => {
    const entry = colours[colorIndex(project, tile)];
    entry.parts++;
    entry.solid += solids[i].volume;
    entry.printed += printedVolume(solids[i], assumptions);
  });
  const describe = (entry) => ({
    ...entry,
    grams: grams(entry.printed),
    solidGrams: grams(entry.solid),
    metres: entry.printed / section / 1000,
  });
  const sum = (key) => colours.reduce((total, c) => total + c[key], 0);
  const printed = sum('printed');
  return {
    colours: colours.filter((c) => c.parts).map(describe),
    total: {
      ...describe({ parts: panel.tiles.length, solid: sum('solid'), printed }),
      hours: printed / flow / 3600,
    },
    simplified: Boolean(panel.simplified),
  };
}
