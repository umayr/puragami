import { expect, test } from 'vite-plus/test';
import { createDefaultProject, SHAPES, validateProject } from '../engine/project.js';
import { changeFootprint, PROFILE_CONTROLS, shapeControls } from './design.js';

test('changing footprints clamps the assembly gap without changing printer clearance', () => {
  const project = createDefaultProject();
  project.layout = { ...project.layout, footprint: 'organic', gap: 0.25 };
  const layout = changeFootprint(project.layout, 'circle');
  const edited = validateProject({ ...project, layout });

  expect(edited.layout).toMatchObject({ footprint: 'circle', gap: 0.5 });
  expect(edited.print.spacing).toBe(project.print.spacing);
  expect(project.layout.gap).toBe(0.25);
});

test('every editable form uses controls for parameters present in the project schema', () => {
  const shape = createDefaultProject().shape;
  expect(shapeControls('surface')).toEqual([]);
  expect(shapeControls('sponge')).toContain('lobes');
  for (const [family] of SHAPES) {
    for (const key of shapeControls(family)) {
      const [, lower, upper] = PROFILE_CONTROLS[key];
      expect(shape[key], `${family}.${key}`).toBeGreaterThanOrEqual(lower);
      expect(shape[key], `${family}.${key}`).toBeLessThanOrEqual(upper);
    }
  }
});
