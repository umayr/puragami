import { expect, test, vi } from 'vite-plus/test';
import { createDefaultProject } from '../engine/project.js';
import { filename, openProjectFile } from './files.js';

test('opening a local file validates a project and rejects oversized files before reading', async () => {
  const project = createDefaultProject();
  await expect(openProjectFile(new Blob([JSON.stringify(project)]))).resolves.toEqual(project);
  await expect(openProjectFile(new Blob(['{"schemaVersion":999}']))).rejects.toThrow(/version/i);

  const text = vi.fn();
  await expect(openProjectFile({ size: 1024 ** 2 + 1, text })).rejects.toThrow('1 MiB');
  expect(text).not.toHaveBeenCalled();
});

test('download basenames contain no directories and are bounded', () => {
  expect(filename('  Drift / Shelf #7  ')).toBe('Drift-Shelf-7');
  expect(filename('   ')).toBe('relief');
  expect(filename('x'.repeat(100))).toHaveLength(70);
});
