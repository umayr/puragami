import { fieldValue } from '../fields.js';
import { cellRandom } from '../variation.js';

export function reassignColours(project, mode = project.palette.mode) {
  return {
    ...project,
    palette: {
      ...project.palette,
      mode,
      anchor: {
        rows: project.layout.rows,
        columns: project.layout.columns,
        field: { ...project.field },
      },
    },
  };
}
export function colorIndex(p, tile) {
  const { mode, anchor, colors, randomAmount, randomSeed, randomStyle } = p.palette;
  if (mode === 'solid') return 0;
  const c = Math.min(tile.column ?? 0, anchor.columns - 1),
    r = Math.min(tile.row ?? 0, anchor.rows - 1);
  const u = (c + 0.5) / anchor.columns,
    y = 1 - (r + 0.5) / anchor.rows;
  const v = mode === 'position' ? c / (anchor.columns - 1 || 1) : fieldValue(anchor, u, y);
  const pick = (value) =>
    Math.min(colors.length - 1, Math.floor(Math.max(0, value) * colors.length));
  if (!randomAmount) return pick(v);
  if (randomStyle === 'clusters') {
    const noise = fieldValue(
      { field: { type: 'noise', seed: randomSeed, frequency: 6, octaves: 2, phase: 0 } },
      u,
      y,
    );
    return pick(v + (noise - v) * randomAmount);
  }
  return cellRandom(randomSeed, r, c, 61) < randomAmount
    ? pick(cellRandom(randomSeed, r, c, 62))
    : pick(v);
}
