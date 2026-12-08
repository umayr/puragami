import { STUDIES } from '../studies.js';
import { createDefaultProject, PALETTES } from './defaults.js';
import { reassignColours } from './palette.js';
import { validateProject } from './validation.js';

const presetNames = [
  'Tidal rhythm',
  'Orbital',
  'Soft terrain',
  'Wild strata',
  'Coral colony',
  'Honeycomb folds',
];
const descriptions = [
  'A quiet, directional flow',
  'Concentric peaks in motion',
  'A landscape of gentle contours',
  'Seeded, organic variation',
  'A reef of scalloped cups',
  'A tessellation of bevelled hexagons',
];
const featured = ['wave', 'rings', 'bulge', 'noise', 'coral', 'hex'].map((id, i) => {
  const p = createDefaultProject();
  p.title = presetNames[i];
  p.field.type = i < 4 ? id : i === 4 ? 'noise' : 'wave';
  if (i === 1) {
    p.shape.family = 'peak';
    p.field.frequency = 1.1;
    p.field.radius = 0.85;
  }
  if (i === 2) {
    p.shape.taper = 0.6;
    p.shape.offsetX = 0;
    p.shape.offsetY = 0;
    p.field.radius = 0.65;
  }
  if (i === 3) {
    p.shape.family = 'peak';
    p.palette.colors = [...PALETTES[2].colors];
  }
  if (i === 4) {
    p.layout = { ...p.layout, rows: 14, columns: 16, footprint: 'hex', tileSize: 36 };
    Object.assign(p.shape, {
      family: 'coral',
      base: 'bevel',
      taper: 0.85,
      maxHeight: 44,
      offsetX: 0,
      offsetY: 0,
    });
    p.palette.colors = [...PALETTES[3].colors];
  }
  if (i === 5) {
    p.layout.footprint = 'hex';
    Object.assign(p.shape, {
      family: 'ridge',
      base: 'step',
      rotation: 25,
      ridge: 0.78,
      maxHeight: 35,
    });
  }
  return {
    id,
    name: presetNames[i],
    category: 'Featured',
    description: descriptions[i],
    project: reassignColours(p),
  };
});
export const PRESETS = [
  ...featured,
  ...STUDIES.map((study) => {
    const p = createDefaultProject();
    p.title = study.name;
    Object.assign(p.layout, study.layout);
    Object.assign(p.shape, study.shape);
    Object.assign(p.field, study.field);
    if (study.palette !== undefined) p.palette.colors = [...PALETTES[study.palette].colors];
    return {
      id: study.id,
      name: study.name,
      category: study.category,
      description: study.description,
      project: validateProject(reassignColours(p)),
    };
  }),
];
