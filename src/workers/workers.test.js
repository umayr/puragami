// @vitest-environment happy-dom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { unzipSync } from 'fflate';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import { createDefaultProject, validateProject } from '../engine/project.js';
import { useStudioWorker } from './useStudioWorker.js';

const small = () => {
  const p = createDefaultProject();
  Object.assign(p.layout, { rows: 2, columns: 2 });
  p.print.engrave = false;
  return validateProject(p);
};

// Load a worker module against a fake `self` and return a function that sends it a message.
async function loadWorker(path) {
  vi.resetModules();
  const posted = [];
  vi.stubGlobal('self', { postMessage: (message) => posted.push(message) });
  await import(path);
  const send = async (data) => {
    await self.onmessage({ data });
    // Let any queued work finish.
    await new Promise((resolve) => setTimeout(resolve, 0));
  };
  return { posted, send };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('studio worker', () => {
  it('generates the latest panel revision and exports parts, packages and plates', async () => {
    const { posted, send } = await loadWorker('./studio.worker.js');
    await send({ type: 'generate', revision: 1, geometryKey: 'k', project: small() });
    const panel = posted.find((m) => m.type === 'panel');
    expect(panel).toMatchObject({ revision: 1, geometryKey: 'k' });
    expect(panel.panel.tiles).toHaveLength(4);

    await send({
      type: 'export',
      kind: 'part',
      id: 'a',
      project: small(),
      row: 0,
      column: 1,
      filename: 'x',
    });
    expect(posted.at(-1)).toMatchObject({
      type: 'download',
      id: 'a',
      filename: 'R01-C02.stl',
      mime: 'model/stl',
    });

    await send({ type: 'export', kind: 'package', id: 'b', project: small(), filename: 'relief' });
    const zip = posted.at(-1);
    expect(zip).toMatchObject({
      type: 'download',
      filename: 'relief-parts.zip',
      mime: 'application/zip',
    });
    expect(Object.keys(unzipSync(zip.bytes))).toContain('manifest.json');
    expect(posted.some((m) => m.type === 'progress' && m.id === 'b')).toBe(true);

    await send({
      type: 'export',
      kind: 'plates',
      id: 'c',
      project: small(),
      filename: 'relief',
      options: { plateIndex: 1 },
    });
    expect(posted.at(-1)).toMatchObject({ type: 'download', mime: 'model/3mf' });
    expect(posted.at(-1).filename).toMatch(/^relief-plate-001-/);

    const template = new Uint8Array(
      readFileSync(`${process.cwd()}/test-fixtures/native/bambu.3mf`),
    );
    await send({
      type: 'export',
      kind: 'plates',
      id: 'd',
      project: small(),
      filename: 'relief',
      options: { format: 'bambu', templateBytes: template, filaments: { 0: '1' } },
    });
    expect(posted.at(-1)).toMatchObject({
      type: 'download',
      filename: 'relief-printer-plates-bambu.zip',
    });
  });

  it('drops superseded revisions and reports failures with their id or revision', async () => {
    const { posted, send } = await loadWorker('./studio.worker.js');
    const first = send({
      type: 'generate',
      revision: 1,
      geometryKey: 'old',
      project: createDefaultProject(),
    });
    await send({ type: 'generate', revision: 2, geometryKey: 'new', project: small() });
    await first;
    expect(posted.filter((m) => m.type === 'panel').map((m) => m.geometryKey)).toEqual(['new']);
    await send({ type: 'generate', revision: 3, project: { broken: true } });
    expect(posted.at(-1)).toMatchObject({ type: 'error', revision: 3 });
    await send({ type: 'export', kind: 'part', id: 'z', project: small(), row: 9, column: 9 });
    expect(posted.at(-1)).toMatchObject({
      type: 'error',
      id: 'z',
      message: 'Tile index out of range',
    });
  });
});

describe('plates worker', () => {
  it('plans plates, caches the template per file and reports errors', async () => {
    const { posted, send } = await loadWorker('./plates.worker.js');
    const settings = { group: 'color', heightBand: 10, reserve: 0 };
    await send({ id: 1, project: small(), format: 'portable', settings });
    expect(posted.at(-1)).toMatchObject({ id: 1 });
    expect(posted.at(-1).template).toBeFalsy();
    expect(posted.at(-1).plates.length).toBeGreaterThan(0);

    const bytes = readFileSync(`${process.cwd()}/test-fixtures/native/bambu.3mf`);
    const file = new Blob([bytes]);
    const read = vi.spyOn(file, 'arrayBuffer');
    await send({ id: 2, project: small(), format: 'bambu', file, fileId: 7, settings });
    await send({ id: 3, project: small(), format: 'bambu', file, fileId: 7, settings });
    expect(posted.at(-1).template.printer).toMatch(/Bambu Lab A1/);
    expect(read).toHaveBeenCalledTimes(1);

    await send({
      id: 4,
      project: small(),
      format: 'bambu',
      file: { size: 17 * 1024 * 1024 },
      fileId: 8,
      settings,
    });
    expect(posted.at(-1)).toMatchObject({
      id: 4,
      plates: [],
      error: expect.stringMatching(/16 MiB/),
    });
  });
});

describe('useStudioWorker', () => {
  // A scripted worker: replies to generate with a fake panel, and to exports per `mode`.
  class ScriptedWorker {
    static instances = [];
    static mode = 'download';
    constructor() {
      ScriptedWorker.instances.push(this);
      this.sent = [];
      this.terminated = false;
    }
    postMessage(message) {
      this.sent.push(message);
      queueMicrotask(() => {
        if (message.type === 'generate')
          this.onmessage({
            data: {
              type: 'panel',
              revision: message.revision,
              geometryKey: message.geometryKey,
              panel: { tiles: [] },
            },
          });
        if (message.type === 'export') {
          this.onmessage({ data: { type: 'progress', id: message.id, progress: 0.5 } });
          if (ScriptedWorker.mode === 'download')
            this.onmessage({
              data: {
                type: 'download',
                id: message.id,
                bytes: new Uint8Array([1]),
                filename: 'f.stl',
                mime: 'model/stl',
              },
            });
          else if (ScriptedWorker.mode === 'error')
            this.onmessage({
              data: { type: 'error', id: message.id, message: 'Package exceeds budget' },
            });
        }
      });
    }
    terminate() {
      this.terminated = true;
    }
  }
  beforeEach(() => {
    ScriptedWorker.instances = [];
    ScriptedWorker.mode = 'download';
    vi.stubGlobal('Worker', ScriptedWorker);
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:x');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    // happy-dom would follow the download link and change the page URL.
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  });
  const ready = async (result) => waitFor(() => expect(result.current.canExport).toBe(true));

  it('builds the preview, then runs and reports exports', async () => {
    const { result } = renderHook(() => useStudioWorker(small()));
    await ready(result);
    const worker = ScriptedWorker.instances[0];
    act(() => result.current.exportPart(0, 1));
    await waitFor(() => expect(result.current.job).toBeNull());
    expect(worker.sent.at(-1)).toMatchObject({ type: 'export', kind: 'part', row: 0, column: 1 });
    expect(URL.createObjectURL).toHaveBeenCalled();

    ScriptedWorker.mode = 'error';
    act(() => result.current.exportPackage());
    await waitFor(() => expect(result.current.exportError).toBe('Package exceeds budget'));
    act(() => result.current.clearExportError());
    expect(result.current.exportError).toBeNull();

    ScriptedWorker.mode = 'hang';
    act(() => result.current.exportPlates({ group: 'color' }));
    await waitFor(() =>
      expect(result.current.job).toMatchObject({ label: 'Packing printer plates', progress: 0.5 }),
    );
    // A second export is ignored while one runs; cancelling restarts the worker.
    act(() => result.current.exportPart(0, 0));
    expect(worker.sent.filter((m) => m.type === 'export')).toHaveLength(3);
    act(() => result.current.cancelExport());
    expect(worker.terminated).toBe(true);
    await waitFor(() => expect(ScriptedWorker.instances).toHaveLength(2));
    await ready(result);
  });

  it('surfaces generation errors and worker crashes, and recovers on retry', async () => {
    const { result } = renderHook(() => useStudioWorker(small()));
    await ready(result);
    const worker = ScriptedWorker.instances[0];
    act(() => worker.onmessage({ data: { type: 'error', message: 'Bad geometry' } }));
    expect(result.current).toMatchObject({ error: 'Bad geometry', canExport: false });
    act(() => result.current.clearError());
    await ready(result);
    act(() => worker.onmessage({ data: { type: 'error', revision: -1, message: 'stale' } }));
    expect(result.current.error).toBeNull();
    act(() => ScriptedWorker.instances.at(-1).onerror({ preventDefault() {} }));
    expect(result.current.error).toMatch(/geometry worker stopped/);
    act(() => result.current.retry());
    await ready(result);
    act(() => ScriptedWorker.instances.at(-1).onmessageerror());
    expect(result.current.error).toMatch(/could not be read/);
  });

  it('reports browsers without worker support', () => {
    vi.stubGlobal('Worker', undefined);
    const { result } = renderHook(() => useStudioWorker(small()));
    expect(result.current).toMatchObject({
      error: expect.stringMatching(/Web Workers are unavailable/),
      busy: false,
    });
  });
});
