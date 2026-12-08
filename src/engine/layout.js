import { organicCells } from './organicLayout.js';

const SQRT3 = Math.sqrt(3);
const CIRCLE = Array.from({ length: 24 }, (_, i) => {
  const a = (i / 24 - 0.375) * 2 * Math.PI;
  return [Math.cos(a), Math.sin(a)];
});
const PENTAGON = Array.from({ length: 5 }, (_, i) => {
  const angle = ((-126 + i * 72) * Math.PI) / 180;
  return [Math.cos(angle), Math.sin(angle)];
});
const XS = Math.max(...PENTAGON.map((p) => p[0])) - Math.min(...PENTAGON.map((p) => p[0]));
const LOW = Math.min(...PENTAGON.map((p) => p[1])),
  HIGH = Math.max(...PENTAGON.map((p) => p[1]));
export const FOOTPRINTS = [
  ['square', 'Square'],
  ['hex', 'Hexagon'],
  ['triangle', 'Triangle'],
  ['pentagon', 'Pentagon'],
  ['circle', 'Circle'],
  ['organic', 'Irregular cells'],
];
export const SILHOUETTES = [
  ['full', 'Full grid'],
  ['oval', 'Oval'],
  ['diamond', 'Diamond'],
  ['islands', 'Archipelago'],
  ['stencil', 'Image stencil'],
];
export const STENCIL_SIZE = 48;
export const minimumGap = (footprint) => (footprint === 'organic' ? 0.25 : 0.5);
export function footprintDimensions(layout) {
  const { tileSize: s, footprint } = layout;
  return [
    s,
    footprint === 'hex'
      ? (2 * s) / SQRT3
      : footprint === 'triangle'
        ? (s * SQRT3) / 2
        : footprint === 'pentagon'
          ? (s * (HIGH - LOW)) / XS
          : s,
  ];
}
export function footprintRing(layout, [w, h] = footprintDimensions(layout)) {
  const x = w / 2,
    y = h / 2;
  switch (layout.footprint) {
    case 'hex':
      return [
        [-x, -y / 2],
        [0, -y],
        [x, -y / 2],
        [x, y / 2],
        [0, y],
        [-x, y / 2],
      ];
    case 'triangle':
      return [
        [-x, -y],
        [x, -y],
        [0, y],
      ];
    case 'circle':
    case 'organic':
      return CIRCLE.map(([a, b]) => [a * x, b * y]);
    case 'pentagon':
      return PENTAGON.map(([a, b]) => [(a * w) / XS, ((b - (HIGH + LOW) / 2) * w) / XS]);
    default:
      return [
        [-x, -y],
        [x, -y],
        [x, y],
        [-x, y],
      ];
  }
}
export function gridMetrics(layout) {
  const { rows, columns, gap, footprint } = layout,
    [w, h] = footprintDimensions(layout);
  const hex = footprint === 'hex' || footprint === 'circle',
    triangle = footprint === 'triangle';
  if (footprint === 'organic')
    return {
      w,
      h,
      stepX: w + gap,
      stepY: h + gap,
      width: columns * (w + gap) - gap,
      height: rows * (h + gap) - gap,
    };
  // Adjacent oblique triangle edges are g apart: their normal has an x component √3/2.
  const stepX = triangle ? w / 2 + (2 * gap) / SQRT3 : w + gap,
    stepY = hex ? (SQRT3 / 2) * (w + gap) : h + gap;
  return {
    w,
    h,
    stepX,
    stepY,
    width: w + (columns - 1) * stepX + (hex && rows > 1 ? stepX / 2 : 0),
    height: h + (rows - 1) * stepY,
  };
}
export function organicCell(layout, row, column) {
  return organicCells(layout).cells[row * layout.columns + column];
}
export function includesCell(layout, row, column) {
  const x = (column + 0.5) / layout.columns,
    y = (row + 0.5) / layout.rows;
  switch (layout.silhouette) {
    case 'oval':
      return Math.hypot((x - 0.5) / 0.49, (y - 0.5) / 0.47) <= 1;
    case 'diamond':
      return Math.abs(x - 0.5) + Math.abs(y - 0.5) <= 0.51;
    case 'islands':
      return [
        [0.28, 0.32, 0.245, 0.235],
        [0.43, 0.68, 0.2, 0.21],
        [0.72, 0.4, 0.235, 0.16],
        [0.81, 0.73, 0.13, 0.17],
      ].some(([a, b, w, h]) => Math.hypot((x - a) / w, (y - b) / h) <= 1);
    case 'stencil': {
      if (!layout.stencil) return false;
      const included =
        layout.stencil[
          Math.floor(y * STENCIL_SIZE) * STENCIL_SIZE + Math.floor(x * STENCIL_SIZE)
        ] === '1';
      return layout.stencilInvert ? !included : included;
    }
    default:
      return true;
  }
}
export function activeCells(layout) {
  const { rows, columns } = layout,
    cells = [];
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < columns; col++)
      if (includesCell(layout, row, col)) cells.push(row * columns + col);
  return cells;
}
