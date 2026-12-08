import { STUDIES } from '../studies.js';
import { createDefaultProject, PALETTES } from './defaults.js';
import { reassignColours } from './palette.js';
import { validateProject } from './validation.js';

const featured = [
  {
    id: 'wave',
    name: 'Tidal rhythm',
    description: 'A quiet, directional flow',
    field: { type: 'wave' },
  },
  {
    id: 'rings',
    name: 'Orbital',
    description: 'Concentric peaks in motion',
    shape: { family: 'peak' },
    field: { type: 'rings', frequency: 1.1, radius: 0.85 },
  },
  {
    id: 'bulge',
    name: 'Soft terrain',
    description: 'A landscape of gentle contours',
    shape: { taper: 0.6, offsetX: 0, offsetY: 0 },
    field: { type: 'bulge', radius: 0.65 },
  },
  {
    id: 'noise',
    name: 'Wild strata',
    description: 'Seeded, organic variation',
    shape: { family: 'peak' },
    field: { type: 'noise' },
    palette: 2,
  },
  {
    id: 'coral',
    name: 'Coral colony',
    description: 'A reef of scalloped cups',
    layout: { rows: 14, columns: 16, footprint: 'hex', tileSize: 36 },
    shape: { family: 'coral', base: 'bevel', taper: 0.85, maxHeight: 44, offsetX: 0, offsetY: 0 },
    field: { type: 'noise' },
    palette: 3,
  },
  {
    id: 'hex',
    name: 'Honeycomb folds',
    description: 'A tessellation of bevelled hexagons',
    layout: { footprint: 'hex' },
    shape: { family: 'ridge', base: 'step', rotation: 25, ridge: 0.78, maxHeight: 35 },
    field: { type: 'wave' },
  },
];
export const PRESETS = [...featured, ...STUDIES].map((study) => {
  const p = createDefaultProject();
  p.title = study.name;
  Object.assign(p.layout, study.layout);
  Object.assign(p.shape, study.shape);
  Object.assign(p.field, study.field);
  if (study.palette !== undefined) p.palette.colors = [...PALETTES[study.palette].colors];
  return {
    id: study.id,
    name: study.name,
    category: study.category ?? 'Featured',
    description: study.description,
    project: validateProject(reassignColours(p)),
  };
});
