export const PALETTES = [
  { name: 'Terracotta', colors: ['#f1d4bc', '#e7b18f', '#d68b68', '#b86144', '#84432f'] },
  { name: 'Limestone', colors: ['#ece8dc', '#d5d0be', '#bbb39e', '#9b927e', '#746e60'] },
  { name: 'Ocean', colors: ['#d8f3dc', '#95d5b2', '#52b69a', '#168aad', '#184e77'] },
  { name: 'Sunset', colors: ['#ffcdb2', '#ffb4a2', '#e5989b', '#b5838d', '#6d6875'] },
  { name: 'Spectrum', colors: ['#264653', '#2a9d8f', '#e9c46a', '#f4a261', '#e76f51'] },
];
export const PRINTERS = [
  { id: 'a1-mini', name: 'Bambu Lab A1 mini', bedX: 180, bedY: 180, bedZ: 180 },
  { id: 'a1', name: 'Bambu Lab A1', bedX: 256, bedY: 256, bedZ: 256 },
  { id: 'p1s', name: 'Bambu Lab P1S', bedX: 256, bedY: 256, bedZ: 256 },
  { id: 'prusa-mini', name: 'Original Prusa MINI+', bedX: 180, bedY: 180, bedZ: 180 },
  { id: 'prusa-mk4s', name: 'Original Prusa MK4S', bedX: 250, bedY: 210, bedZ: 220 },
  { id: 'prusa-core-one', name: 'Prusa CORE One', bedX: 250, bedY: 220, bedZ: 270 },
];
export const SHAPE_GROUPS = [
  [
    'Polygons',
    [
      ['taper', 'Tapered block'],
      ['twist', 'Twisted polygon'],
    ],
  ],
  [
    'Peaks',
    [
      ['peak', 'Faceted peak'],
      ['cone', 'Rounded cone'],
      ['coral', 'Coral cup'],
      ['flared', 'Flared coral cup'],
    ],
  ],
  [
    'Folds',
    [
      ['ridge', 'Ridge'],
      ['fold', 'Pleated fold'],
      ['surface', 'Continuous surface'],
    ],
  ],
  [
    'Radial',
    [
      ['bowl', 'Crater bowl'],
      ['helix', 'Helical ramp'],
      ['dome', 'Dome'],
    ],
  ],
  [
    'Organic',
    [
      ['leaf', 'Veined leaf'],
      ['mushroom', 'Mushroom'],
      ['moss', 'Moss cushion'],
      ['ripple', 'Water ripples'],
      ['sponge', 'Coral sponge'],
    ],
  ],
];
export const SHAPES = SHAPE_GROUPS.flatMap(([, forms]) => forms);
export const BASES = [
  ['straight', 'Straight'],
  ['bevel', 'Bevelled foot'],
  ['step', 'Stepped plinth'],
];
const field = {
  type: 'wave',
  frequency: 1.6,
  angle: 35,
  phase: 0,
  centerX: 0.5,
  centerY: 0.5,
  radius: 0.6,
  falloff: 2,
  invert: false,
  seed: 42,
  octaves: 3,
  warp: 0.5,
  repeat: 3,
  heightMap: '',
  levels: 0,
};
export const printDefaults = {
  preset: 'custom',
  bedX: 220,
  bedY: 220,
  bedZ: 250,
  minFeature: 1,
  margin: 5,
  spacing: 3,
  nozzle: 0.4,
  engrave: true,
  magnets: false,
  magnetDiameter: 6,
  magnetDepth: 2,
};
export const layoutDefaults = {
  rows: 20,
  columns: 20,
  tileSize: 30,
  gap: 1,
  footprint: 'square',
  silhouette: 'full',
  stencil: '',
  stencilInvert: false,
  cellJitter: 0.84,
  cellSeed: 42,
  cellRounding: 1,
};
export const projectDefaults = {
  schemaVersion: 6,
  generatorVersion: 6,
  title: 'Tidal study',
  layout: layoutDefaults,
  shape: {
    family: 'taper',
    base: 'straight',
    baseInset: 0.1,
    minHeight: 6,
    maxHeight: 60,
    baseThickness: 2,
    taper: 0.32,
    offsetX: 0.12,
    offsetY: -0.06,
    rotation: 0,
    alternate: false,
    ridge: 0.6,
    cupDepth: 0.45,
    lobes: 6,
    strength: 0.85,
    twist: 24,
    curve: 1,
    detail: 2,
    pose: 'fixed',
    variation: 0.6,
    paramSeed: 42,
    paramVariation: 0,
    pores: 'cups',
    rimThickness: 1.15,
    rimTilt: 0.5,
  },
  field,
  palette: {
    colors: PALETTES[0].colors,
    mode: 'height',
    anchor: { field: { ...field }, rows: 20, columns: 20 },
    randomAmount: 0,
    randomStyle: 'scatter',
    randomSeed: 42,
    spools: [],
  },
  print: printDefaults,
  view: { edges: false, wireframe: false, lightAngle: 45, background: '#e9e8e2' },
};
export function createDefaultProject() {
  return structuredClone(projectDefaults);
}
