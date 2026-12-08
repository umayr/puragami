import { activeCells, gridMetrics } from './layout.js';
import { PRINTERS } from './project/defaults.js';

export {
  FOOTPRINTS,
  SILHOUETTES,
  STENCIL_SIZE,
  footprintDimensions,
  minimumGap,
} from './layout.js';
export { FIELD_TYPES } from './fields.js';
export {
  PALETTES,
  PRINTERS,
  SHAPE_GROUPS,
  SHAPES,
  BASES,
  createDefaultProject,
} from './project/defaults.js';
export { parseProject, validateProject } from './project/validation.js';
export { reassignColours, colorIndex } from './project/palette.js';
export { PRESETS } from './project/studies.js';

export function dimensions(project) {
  const { layout, shape } = project,
    { width, height } = gridMetrics(layout);
  return {
    width,
    height,
    depth: shape.maxHeight,
    count:
      layout.silhouette && layout.silhouette !== 'full'
        ? activeCells(layout).length
        : layout.rows * layout.columns,
  };
}
export function usePrinterPreset(project, id) {
  const preset = PRINTERS.find((p) => p.id === id);
  return {
    ...project,
    print: {
      ...project.print,
      ...(preset
        ? {
            bedX: preset.bedX,
            bedY: preset.bedY,
            bedZ: preset.bedZ,
            margin: 5,
            spacing: 3,
            nozzle: 0.4,
          }
        : {}),
      preset: preset?.id ?? 'custom',
    },
  };
}
