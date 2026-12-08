import { PRESETS, reassignColours, validateProject } from '../src/engine/project.js';
import { HEIGHT_MAP_SIZE } from '../src/engine/fields.js';
import { STENCIL_SIZE } from '../src/engine/layout.js';

const bloomMask = Array.from({ length: STENCIL_SIZE ** 2 }, (_, i) => {
  const x = ((i % STENCIL_SIZE) + 0.5) / STENCIL_SIZE - 0.5,
    y = (Math.floor(i / STENCIL_SIZE) + 0.5) / STENCIL_SIZE - 0.5;
  const r = Math.hypot(x, y),
    petal = Math.cos(5 * Math.atan2(y, x));
  return r > 0.14 && r < 0.39 + 0.075 * petal ? '1' : '0';
}).join('');

// These are original editable variants. Capture and link generation consume
// the same validated snapshot; the static gallery never needs React or WebGL.
function study(
  id,
  source,
  title,
  caption,
  { layout, shape, field, colors, mode, view, palette } = {},
) {
  const preset = PRESETS.find((p) => p.id === source);
  if (!preset) throw Error(`Showcase design ${id} was based on an unknown preset: ${source}.`);
  const project = structuredClone(preset.project);
  project.title = title;
  Object.assign(project.layout, layout);
  Object.assign(project.shape, shape);
  Object.assign(project.field, field);
  Object.assign(project.view, view);
  Object.assign(project.palette, palette);
  if (colors) project.palette.colors = colors;
  return { id, caption, project: validateProject(reassignColours(project, mode)) };
}
export const designs = [
  study('porcelain-tide', 'wind-pleats', 'Porcelain Tide', 'Panel-wide waves across square tiles', {
    layout: { rows: 12, columns: 16, gap: 0.65 },
    shape: { family: 'surface', base: 'straight', minHeight: 5, maxHeight: 36, detail: 3 },
    field: { type: 'wave', frequency: 2.7, angle: 30, phase: 40 },
    colors: ['#96bac8'],
    mode: 'solid',
    view: { background: '#e1e7e7', lightAngle: 155 },
  }),
  study('cinder-field', 'triangle-after-rain', 'Cinder Field', 'Seeded triangular peaks', {
    layout: { rows: 11, columns: 23, tileSize: 40, gap: 1.5 },
    shape: {
      family: 'peak',
      base: 'straight',
      pose: 'scatter',
      variation: 1,
      minHeight: 5,
      maxHeight: 44,
      offsetX: 0.08,
      offsetY: 0,
    },
    field: { type: 'noise', frequency: 2, seed: 81 },
    colors: ['#e9bb88', '#d79960', '#b96140', '#8c4038', '#673339'],
    view: { background: '#eee1d4', lightAngle: 145 },
  }),
  study('reef-cups', 'reef-cups', 'Reef Cups', 'Scalloped hexagonal cups with flowing pose', {
    layout: { rows: 10, columns: 13, tileSize: 38, gap: 1.6, silhouette: 'oval' },
    shape: { pose: 'flow', variation: 0.85, maxHeight: 40, taper: 0.85, offsetX: 0, offsetY: 0 },
    colors: ['#bfe8dc', '#7bbaa9', '#519a90', '#26737b', '#215267'],
    view: { background: '#dce6e0', lightAngle: 170 },
  }),
  study(
    'coral-shoal',
    'coral-shoal',
    'Coral Shoal',
    'Tilted coral cups packed on irregular cells',
    {
      colors: ['#eee1c7', '#e49576', '#ce694e', '#a73940', '#762c47'],
      palette: { randomAmount: 0.3, randomStyle: 'scatter', randomSeed: 525 },
      view: { background: '#ece7df', lightAngle: 148 },
    },
  ),
  study('sponge-bed', 'sponge-bed', 'Sponge Bed', 'Irregular clusters with real through-pores', {
    shape: { pores: 'through' },
    colors: ['#e6ba9e', '#d9a183', '#c58a72', '#b27363'],
    view: { background: '#ede1d9', lightAngle: 150 },
  }),
  study(
    'turning-pentagons',
    'turning-pentagons',
    'Turning Pentagons',
    'Twisted polygon caps with open spacing',
    {
      layout: { rows: 10, columns: 13, gap: 4.2 },
      shape: { pose: 'scatter', variation: 0.62, maxHeight: 36 },
      colors: ['#d4ae8c', '#c28568', '#9a665d', '#72545f', '#55485a'],
      view: { background: '#eadfd8', lightAngle: 145 },
    },
  ),
  study('orbit', 'orbiting-helix', 'Copper Orbit', 'Helical ramps arranged in a spiral', {
    layout: { rows: 13, columns: 13, silhouette: 'oval', tileSize: 32, gap: 1.2 },
    shape: { maxHeight: 38 },
    colors: ['#efd4a8', '#dfaf76', '#b8744d', '#8d4f3d', '#6b4039'],
    view: { background: '#eee6d9', lightAngle: 125 },
  }),
  study('islands', 'island-atlas', 'Island Atlas', 'Masked grid of organic cushions', {
    layout: { rows: 18, columns: 22, tileSize: 27 },
    shape: { pose: 'scatter', variation: 0.7, maxHeight: 34 },
    colors: ['#d4c9a8', '#abb485', '#819563', '#617c58', '#405c4d'],
    view: { background: '#e7e7dd', lightAngle: 160 },
  }),
  study(
    'basalt',
    'paper-current',
    'Basalt Pleats',
    'Directionally aligned ridges in staggered hexagons',
    {
      layout: { rows: 12, columns: 16, footprint: 'hex', gap: 1.2 },
      shape: {
        family: 'ridge',
        taper: 0.62,
        ridge: 0.75,
        pose: 'flow',
        variation: 0.85,
        rotation: 14,
        minHeight: 6,
        maxHeight: 44,
      },
      field: { angle: 68, frequency: 2.15, warp: 1.3 },
      colors: ['#a0a8b2', '#7c899d', '#606d85', '#4a5369', '#31374b'],
      view: { background: '#d9dce3', lightAngle: 140 },
    },
  ),
  study(
    'pebble-circles',
    'pebble-circles',
    'Pebble Circles',
    'Round bases in a staggered radial composition',
    {
      layout: { rows: 12, columns: 15 },
      colors: ['#d6d6bf', '#b5bdad', '#8c9e94', '#65877c', '#426962'],
      view: { background: '#dee3d9', lightAngle: 136 },
    },
  ),
  study(
    'terrace-basin',
    'surface-folds',
    'Terrace Basin',
    'An original height map with seven contour bands',
    {
      layout: { rows: 14, columns: 15, footprint: 'hex', gap: 0.7 },
      shape: { maxHeight: 39 },
      field: {
        type: 'height-map',
        levels: 7,
        heightMap: Array.from({ length: HEIGHT_MAP_SIZE ** 2 }, (_, i) => {
          const x = (i % HEIGHT_MAP_SIZE) / (HEIGHT_MAP_SIZE - 1),
            y = Math.floor(i / HEIGHT_MAP_SIZE) / (HEIGHT_MAP_SIZE - 1);
          const v =
            0.55 +
            0.36 * Math.sin(13 * Math.hypot(x - 0.43, y - 0.42) - 2 * Math.cos(6 * y)) +
            0.09 * Math.sin(10 * x + 6 * y);
          return Math.round(Math.max(0, Math.min(1, v)) * 15).toString(16);
        }).join(''),
      },
      colors: ['#d7dcd7', '#9ca999', '#7a8e78', '#52766a', '#344f46'],
      view: { background: '#e1dfd3', lightAngle: 152 },
    },
  ),
  study(
    'pool',
    'rain-on-stone',
    'Still Pool',
    'A continuous interference pattern on hexagonal cells',
    {
      layout: { rows: 13, columns: 14, footprint: 'hex', silhouette: 'diamond', gap: 0.7 },
      shape: { family: 'surface', minHeight: 5, maxHeight: 55, detail: 3 },
      field: { type: 'ripple', frequency: 1.68, warp: 0.4, phase: 25 },
      colors: ['#64787f', '#819ba0', '#a2b8b9'],
      view: { background: '#e1e8e5', lightAngle: 168 },
    },
  ),
  study(
    'leaf-fan',
    'vein-study',
    'Leaf Fan',
    'Veined leaves sweep diagonally across organic cells',
    {
      layout: {
        rows: 10,
        columns: 12,
        footprint: 'organic',
        silhouette: 'oval',
        tileSize: 38,
        gap: 1.4,
      },
      shape: {
        base: 'bevel',
        pose: 'flow',
        variation: 0.72,
        minHeight: 5,
        maxHeight: 32,
        rotation: 42,
        curve: 1.35,
        detail: 3,
      },
      field: { type: 'wave', frequency: 2.3, angle: 42, phase: 18 },
      colors: ['#dce8bd', '#a9c77d', '#78a65e', '#497b4e', '#315d48'],
      view: { background: '#e6eadb', lightAngle: 138 },
    },
  ),
  study(
    'mushroom-grove',
    'mushroom-canopy',
    'Mushroom Grove',
    'Rounded caps rise in a staggered field of forest hues',
    {
      layout: {
        rows: 11,
        columns: 12,
        footprint: 'circle',
        silhouette: 'oval',
        tileSize: 36,
        gap: 1.2,
      },
      shape: {
        base: 'straight',
        pose: 'scatter',
        variation: 0.8,
        minHeight: 5,
        maxHeight: 34,
        curve: 1.1,
        detail: 3,
      },
      field: { type: 'noise', frequency: 2.1, seed: 173 },
      colors: ['#f1d8a8', '#d6a65f', '#b47749', '#765744'],
      view: { background: '#e9e3d6', lightAngle: 146 },
    },
  ),
  study(
    'angular-quilt',
    'triangle-crease',
    'Angular Quilt',
    'Sharp triangular folds alternate in a compact stone quilt',
    {
      layout: {
        rows: 12,
        columns: 14,
        footprint: 'triangle',
        silhouette: 'diamond',
        tileSize: 34,
        gap: 1,
      },
      shape: {
        family: 'fold',
        base: 'step',
        pose: 'scatter',
        variation: 0.68,
        minHeight: 5,
        maxHeight: 36,
        rotation: 28,
        lobes: 4,
        detail: 3,
      },
      field: { type: 'wave', frequency: 3.1, angle: 128, phase: 35 },
      colors: ['#d7e0e6', '#9eafbd', '#71879c', '#4e667e', '#344b63'],
      view: { background: '#e2e6e8', lightAngle: 152 },
    },
  ),
  study(
    'modular-bloom',
    'repeat-garden',
    'Modular Bloom',
    'A petal-shaped stencil opens the centre of a tiled mosaic',
    {
      layout: {
        rows: 18,
        columns: 18,
        footprint: 'square',
        silhouette: 'stencil',
        stencil: bloomMask,
        tileSize: 31,
        gap: 1.5,
      },
      shape: {
        family: 'taper',
        base: 'bevel',
        pose: 'fixed',
        minHeight: 5,
        maxHeight: 24,
        taper: 0.7,
        rotation: 6,
        offsetX: 0,
        offsetY: 0,
      },
      field: {
        type: 'rings',
        frequency: 1.8,
        centerX: 0.5,
        centerY: 0.5,
        radius: 0.72,
        falloff: 2.4,
      },
      colors: ['#f4d782', '#e9a75e', '#db7656', '#9e6477', '#596c89'],
      palette: { mode: 'position', randomAmount: 0.34, randomStyle: 'clusters', randomSeed: 908 },
      view: { background: '#ebe4d8', lightAngle: 130 },
    },
  ),
];
