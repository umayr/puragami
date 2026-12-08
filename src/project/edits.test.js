import { expect, test } from 'vite-plus/test';
import { createDefaultProject, usePrinterPreset } from '../engine/project.js';
import { editProject, emptyHistory, pushHistory, sameProject, travelHistory } from './edits.js';
import { validateEdit } from './validateEdit.js';

test('editing a bed dimension discards the preset without mutating the previous snapshot', () => {
  const original = usePrinterPreset(createDefaultProject(), 'a1-mini');
  const renamed = editProject(original, null, 'title', 'New relief');
  const adjusted = editProject(renamed, 'print', 'bedY', (depth) => depth + 10);

  expect(adjusted).toMatchObject({ title: 'New relief', print: { preset: 'custom', bedY: 190 } });
  expect(renamed.print).toBe(original.print);
  expect(adjusted.layout).toBe(original.layout);
  expect(original).toMatchObject({ title: 'Tidal study', print: { preset: 'a1-mini', bedY: 180 } });
  expect(usePrinterPreset(adjusted, 'custom').print).toEqual(adjusted.print);
  expect(sameProject(adjusted, structuredClone(adjusted))).toBe(true);
  expect(sameProject(adjusted, renamed)).toBe(false);
});

test('validated edits keep palette identity until a colour assignment actually changes', () => {
  const previous = validateEdit(createDefaultProject(), createDefaultProject());
  const renamed = validateEdit(previous, { ...structuredClone(previous), title: 'Another title' });
  expect(renamed.palette).toBe(previous.palette);
  const changed = validateEdit(renamed, editProject(renamed, 'palette', 'randomAmount', 0.75));
  expect(changed.palette).not.toBe(renamed.palette);
  expect(changed.palette.randomAmount).toBe(0.75);
});

test('undo and redo preserve snapshot order and a new edit replaces the redo branch', () => {
  const history = [1, 2].reduce(pushHistory, emptyHistory());
  const first = travelHistory(history, 3, 'undo');
  const second = travelHistory(first.history, first.project, 'undo');
  expect(first.project).toBe(2);
  expect(second.project).toBe(1);
  expect(travelHistory(second.history, second.project, 'undo')).toBeNull();
  expect(travelHistory(second.history, second.project, 'redo')).toEqual(first);
  expect(pushHistory(second.history, second.project)).toEqual({ past: [1], future: [] });
  expect(history).toEqual({ past: [1, 2], future: [] });
});

test('history keeps the latest hundred checkpoints', () => {
  const history = Array.from({ length: 105 }, (_, i) => i).reduce(pushHistory, emptyHistory());
  expect(history.past).toHaveLength(100);
  expect(history.past[0]).toBe(5);
  expect(history.past.at(-1)).toBe(104);
});
