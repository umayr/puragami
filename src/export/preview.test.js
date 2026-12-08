import { expect, test } from 'vite-plus/test';
import { createDefaultProject, reassignColours } from '../engine/project.js';
import {
  filamentMappingError,
  planPlates,
  plateOutlines,
  plateParts,
  plateSettings,
} from './preview.js';

const print = { bedX: 100, bedY: 80, bedZ: 100, margin: 5, spacing: 2 };
const tiles = [
  { id: 'left', row: 0, column: 0, dimensions: [15, 20, 10] },
  { id: 'right', row: 0, column: 1, dimensions: [15, 20, 25] },
];

function parts() {
  const project = createDefaultProject();
  project.layout.columns = 2;
  project.palette.colors = ['#ff0000', '#00ff00'];
  return plateParts(tiles, reassignColours(project, 'position').palette);
}

test('the preview uses actual part bounds, maps plate coordinates to SVG, and respects height grouping', () => {
  const source = parts();
  const settings = plateSettings('height', '20', '10');
  expect(settings).toEqual({ group: 'height', heightBand: 20, reserve: 10 });
  const { plates, error } = planPlates(print, source, settings);
  expect(error).toBe('');
  expect(plates.map(({ parts }) => parts.map(({ id }) => id))).toEqual([['left'], ['right']]);
  expect(plateOutlines(plates[0], source, print.bedY)).toEqual([[0, 'M5 55h15v20h-15Z']]);
  expect(plateOutlines(plates[1], source, print.bedY)).toEqual([[1, 'M5 55h15v20h-15Z']]);
});

test('packing and ambiguous native filament assignments produce errors suitable for the dialog', () => {
  const source = parts();
  const settings = plateSettings('mixed', 'not used', '80');
  expect(settings.heightBand).toBe(10);
  expect(planPlates(print, source, settings)).toEqual({
    plates: [],
    error: expect.stringContaining('left'),
  });
  const template = { slots: ['first', 'second'] };
  const { plates } = planPlates(print, source, { group: 'mixed' });
  expect(filamentMappingError(plates, template, { 0: 1, 1: 1 })).toContain('different');
  expect(filamentMappingError(plates, template, { 0: 1, 1: 2 })).toBe('');
});
