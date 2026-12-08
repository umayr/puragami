import { FORM_CONTROLS } from '../engine/forms.js';
import { minimumGap } from '../engine/layout.js';

export const formatMeasure = (n) => Number(n.toFixed(1)).toLocaleString();
export function changeFootprint(layout, footprint) {
  return { ...layout, footprint, gap: Math.max(layout.gap, minimumGap(footprint)) };
}
export const PROFILE_CONTROLS = {
  strength: ['Relief strength', 0.1, 1, 0.01],
  twist: ['Twist', -60, 60, 1, '°'],
  curve: ['Profile curve', 0.25, 2.5, 0.05],
  taper: ['Taper', 0.05, 0.95, 0.01],
  detail: ['Profile detail', 1, 3, 1],
  lobes: ['Profile repeats', 3, 12, 1],
  cupDepth: ['Cup depth', 0.1, 0.85, 0.01],
  ridge: ['Ridge sharpness', 0.05, 0.9, 0.01],
};
export const shapeControls = (family) =>
  FORM_CONTROLS[family] ??
  (['peak', 'surface'].includes(family)
    ? []
    : family === 'flared'
      ? ['taper', 'cupDepth', 'detail']
      : family === 'coral'
        ? ['taper', 'cupDepth', 'lobes']
        : family === 'sponge'
          ? ['taper', 'cupDepth', 'lobes', 'detail']
          : family === 'ridge'
            ? ['taper', 'ridge']
            : ['taper']);
