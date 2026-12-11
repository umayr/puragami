import { FIELD_TYPES, HEIGHT_MAP_SIZE } from '../fields.js';
import { FOOTPRINTS, SILHOUETTES, STENCIL_SIZE, minimumGap } from '../layout.js';
import {
  BASES,
  PRINTERS,
  SHAPES,
  printDefaults,
  layoutDefaults,
  projectDefaults,
} from './defaults.js';

const number = (v, path, min, max, int = false) => {
  if (!Number.isFinite(v) || v < min || v > max || (int && !Number.isInteger(v)))
    throw Error(`${path} must be ${int ? 'an integer' : 'a number'} from ${min} to ${max}.`);
  return v;
};
const flag = (v, path) => {
  if (typeof v !== 'boolean') throw Error(`${path} must be true or false.`);
  return v;
};
const choice = (v, path, values) => {
  if (!values.includes(v)) throw Error(`${path} must be one of ${values.join(', ')}.`);
  return v;
};
const color = (v, path) => {
  if (typeof v !== 'string' || !/^#[0-9a-f]{6}$/i.test(v))
    throw Error(`${path} must be an RGB hex colour.`);
  return v;
};
const object = (v, path) => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw Error(`${path} must be an object.`);
  return v;
};
const count = (v, path) => number(v, path, 1, 100, true);
function validateField(input, path, current) {
  const f = { warp: 0.5, repeat: 3, heightMap: '', levels: 0, ...object(input, path) },
    n = (key, min, max, int) => number(f[key], `${path}.${key}`, min, max, int);
  const heightMap = current ? f.heightMap : '',
    levels = current && f.levels !== 0 ? n('levels', 2, 12, true) : 0;
  if (
    typeof heightMap !== 'string' ||
    (heightMap && (heightMap.length !== HEIGHT_MAP_SIZE ** 2 || /[^0-9a-f]/i.test(heightMap)))
  )
    throw Error(`${path} height map is invalid.`);
  return {
    type: choice(
      f.type,
      `${path}.type`,
      FIELD_TYPES.map(([id]) => id).filter((id) => current || id !== 'height-map'),
    ),
    frequency: n('frequency', 0.1, 12),
    angle: n('angle', 0, 360),
    phase: n('phase', 0, 360),
    centerX: n('centerX', 0, 1),
    centerY: n('centerY', 0, 1),
    radius: n('radius', 0.05, 2),
    falloff: n('falloff', 0.2, 8),
    invert: flag(f.invert, `${path}.invert`),
    seed: n('seed', 0, 4294967295, true),
    octaves: n('octaves', 1, 6, true),
    warp: n('warp', 0, 2),
    repeat: n('repeat', 2, 8, true),
    heightMap,
    levels,
  };
}
function validateLayout(l, { legacy, current }) {
  const footprint = legacy
    ? 'square'
    : choice(
        l.footprint,
        'Footprint',
        FOOTPRINTS.map(([id]) => id),
      );
  const layout = {
    rows: count(l.rows, 'Rows'),
    columns: count(l.columns, 'Columns'),
    tileSize: number(l.tileSize, 'Tile size', 5, 200),
    gap: number(l.gap, 'Gap', minimumGap(footprint), 20),
    footprint,
    silhouette: legacy
      ? 'full'
      : choice(
          l.silhouette ?? 'full',
          'Silhouette',
          SILHOUETTES.map(([id]) => id),
        ),
    stencil: legacy ? '' : (l.stencil ?? ''),
    stencilInvert: legacy ? false : flag(l.stencilInvert ?? false, 'Invert stencil'),
  };
  if (!current && ['organic', 'circle'].includes(layout.footprint))
    throw Error('This footprint requires project version 6.');
  layout.cellJitter = current
    ? number(l.cellJitter, 'Cell jitter', 0, 1)
    : layoutDefaults.cellJitter;
  layout.cellSeed = current
    ? number(l.cellSeed, 'Cell seed', 0, 4294967295, true)
    : layoutDefaults.cellSeed;
  layout.cellRounding = current ? number(l.cellRounding ?? 1, 'Cell rounding', 0.25, 1) : 1;
  if (
    typeof layout.stencil !== 'string' ||
    (layout.stencil !== '' &&
      (layout.stencil.length !== STENCIL_SIZE ** 2 || /[^01]/.test(layout.stencil)))
  )
    throw Error('Image stencil is invalid.');
  if (layout.rows * layout.columns > 10000) throw Error('Layout exceeds 10,000 tiles.');
  return layout;
}

function validateShape(s, { legacy, hasPose, hasVariation, current }) {
  const shape = {
    family: choice(s.family, 'Shape', legacy ? ['taper', 'peak'] : SHAPES.map(([id]) => id)),
    base: legacy
      ? 'straight'
      : choice(
          s.base,
          'Base profile',
          BASES.map(([id]) => id),
        ),
    baseInset: legacy ? 0.1 : number(s.baseInset, 'Base inset', 0.02, 0.22),
    minHeight: number(s.minHeight, 'Minimum height', 1, 200),
    maxHeight: number(s.maxHeight, 'Maximum height', 1, 200),
    baseThickness: number(s.baseThickness, 'Base thickness', 0.2, 20),
    taper: number(s.taper, 'Taper', 0.05, 0.95),
    offsetX: number(s.offsetX, 'Offset X', -0.45, 0.45),
    offsetY: number(s.offsetY, 'Offset Y', -0.45, 0.45),
    rotation: number(s.rotation, 'Rotation', 0, legacy ? 270 : 360),
    alternate: flag(s.alternate, 'Alternate rotation'),
    ridge: legacy ? 0.6 : number(s.ridge, 'Ridge span', 0.05, 0.9),
    cupDepth: legacy ? 0.45 : number(s.cupDepth, 'Cup depth', 0.1, 0.85),
    lobes: legacy ? 6 : number(s.lobes, 'Profile repeats', 3, 12, true),
    strength: legacy ? 0.85 : number(s.strength ?? 0.85, 'Relief strength', 0.1, 1),
    twist: legacy ? 24 : number(s.twist ?? 24, 'Twist', -60, 60),
    curve: legacy ? 1 : number(s.curve ?? 1, 'Profile curve', 0.25, 2.5),
    detail: legacy ? 2 : number(s.detail ?? 2, 'Profile detail', 1, 3, true),
  };
  shape.pose = hasPose ? choice(s.pose, 'Tile pose', ['fixed', 'flow', 'scatter']) : 'fixed';
  shape.variation = hasPose ? number(s.variation, 'Pose variation', 0, 1) : 0.6;
  if (!hasPose && shape.family === 'surface')
    throw Error('Continuous surface requires project version 4.');
  if (!hasVariation && shape.family === 'sponge')
    throw Error('Coral sponge requires project version 5.');
  shape.paramSeed = hasVariation ? number(s.paramSeed, 'Variation seed', 0, 4294967295, true) : 42;
  shape.paramVariation = hasVariation ? number(s.paramVariation, 'Parameter variation', 0, 1) : 0;
  shape.pores = hasVariation ? choice(s.pores, 'Pores', ['cups', 'through']) : 'cups';
  if (!current && shape.family === 'flared')
    throw Error('Flared coral cup requires project version 6.');
  shape.rimThickness = current
    ? number(s.rimThickness, 'Rim thickness', 0.6, 5)
    : projectDefaults.shape.rimThickness;
  shape.rimTilt = current ? number(s.rimTilt, 'Rim tilt', 0, 0.85) : projectDefaults.shape.rimTilt;
  if (legacy && ![0, 90, 180, 270].includes(shape.rotation))
    throw Error('Invalid legacy rotation.');
  if (shape.baseThickness >= shape.minHeight)
    throw Error('Base thickness must be smaller than minimum height.');
  if (shape.minHeight > shape.maxHeight)
    throw Error('Minimum height must not exceed maximum height.');
  return shape;
}

function validatePalette(p, field, layout, { legacy, current }) {
  if (!Array.isArray(p.colors) || p.colors.length < 1 || p.colors.length > 8)
    throw Error('Palette must contain 1–8 colours.');
  const source = legacy
    ? { field, rows: layout.rows, columns: layout.columns }
    : object(p.anchor, 'Colour assignment');
  const palette = {
    colors: Array.from(p.colors, (c) => color(c, 'Palette colour')),
    mode: choice(p.mode, 'Colour by', ['height', 'position', 'solid']),
    anchor: {
      rows: count(source.rows, 'Colour source rows'),
      columns: count(source.columns, 'Colour source columns'),
      field: validateField(source.field, 'Colour source pattern', current),
    },
    randomAmount: current ? number(p.randomAmount ?? 0, 'Colour randomness', 0, 1) : 0,
    randomStyle: current
      ? choice(p.randomStyle ?? 'scatter', 'Colour distribution', ['scatter', 'clusters'])
      : 'scatter',
    randomSeed: current ? number(p.randomSeed ?? 42, 'Colour seed', 0, 4294967295, true) : 42,
    spools: [],
  };
  if (current && p.spools !== undefined) {
    if (!Array.isArray(p.spools) || (p.spools.length && p.spools.length !== p.colors.length))
      throw Error('Filament references must line up with palette colours.');
    palette.spools = p.spools.map((id) => {
      if (id === null) return null;
      if (typeof id !== 'string' || !/^(sm|own):[a-f0-9]{16}$/.test(id))
        throw Error('Invalid filament reference.');
      return id;
    });
  }
  return palette;
}

function validatePrint(pr, { legacy }) {
  const basePrint = legacy ? { ...printDefaults, ...pr, preset: 'custom', engrave: false } : pr;
  const validatedPrint = {
    preset: choice(basePrint.preset, 'Printer', ['custom', ...PRINTERS.map((p) => p.id)]),
    bedX: number(basePrint.bedX, 'Bed width', 5, 1000),
    bedY: number(basePrint.bedY, 'Bed depth', 5, 1000),
    bedZ: number(basePrint.bedZ, 'Build height', 5, 1000),
    minFeature: number(basePrint.minFeature, 'Minimum feature', 0.1, 5),
    margin: number(basePrint.margin, 'Plate margin', 0, 50),
    spacing: number(basePrint.spacing, 'Part spacing', 0.5, 30),
    nozzle: number(basePrint.nozzle, 'Nozzle diameter', 0.2, 1.2),
    engrave: flag(basePrint.engrave, 'Engrave IDs'),
    // Added after schema 6; older files and links default to no pockets.
    magnets: flag(basePrint.magnets ?? false, 'Magnet pockets'),
    magnetDiameter: number(basePrint.magnetDiameter ?? 6, 'Magnet diameter', 2, 20),
    magnetDepth: number(basePrint.magnetDepth ?? 2, 'Magnet thickness', 0.5, 10),
  };
  return validatedPrint;
}

function validateView(vw, { legacy }) {
  const view = {
    edges: flag(vw.edges, 'Edges'),
    wireframe: legacy ? false : flag(vw.wireframe, 'Wireframe'),
    lightAngle: number(vw.lightAngle, 'Light angle', 0, 360),
    background: color(vw.background, 'Background'),
  };
  return view;
}

export function validateProject(input) {
  const value = object(input, 'Project');
  const legacy = value.schemaVersion === 1 && value.generatorVersion === 1,
    hasPose = value.schemaVersion >= 4,
    hasVariation = value.schemaVersion >= 5,
    current = value.schemaVersion === 6;
  if (
    ![1, 2, 3, 4, 5, 6].includes(value.schemaVersion) ||
    value.generatorVersion !== value.schemaVersion
  )
    throw Error('Unsupported project version.');
  const { title } = value;
  if (
    typeof title !== 'string' ||
    title.length > 80 ||
    // oxlint-disable-next-line no-control-regex -- Titles are embedded in XML and must not contain these controls.
    /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/.test(title) ||
    /(?:[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF])/.test(title)
  )
    throw Error('Title is invalid.');
  const l = object(value.layout, 'Layout'),
    s = object(value.shape, 'Shape'),
    p = object(value.palette, 'Palette'),
    pr = object(value.print, 'Print profile'),
    vw = object(value.view, 'View');
  const version = { legacy, hasPose, hasVariation, current };
  const layout = validateLayout(l, version);
  const shape = validateShape(s, version);
  const field = validateField(value.field, 'Pattern', current);
  const palette = validatePalette(p, field, layout, version);
  const validatedPrint = validatePrint(pr, version);
  const view = validateView(vw, version);
  return {
    schemaVersion: 6,
    generatorVersion: 6,
    title,
    layout,
    shape,
    field,
    palette,
    print: validatedPrint,
    view,
  };
}
export function parseProject(text) {
  if (
    typeof text !== 'string' ||
    text.length > 1048576 ||
    new TextEncoder().encode(text).byteLength > 1048576
  )
    throw Error('Project JSON exceeds 1 MiB (1MiB).');
  return validateProject(JSON.parse(text));
}
