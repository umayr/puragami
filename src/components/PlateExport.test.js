// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { createElement as h } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import { measureTile } from '../engine/geometry.js';
import { activeCells } from '../engine/layout.js';
import { createDefaultProject, reassignColours } from '../engine/project.js';
import { readNativeTemplate } from '../export/nativeTemplate.js';
import { planPlates, plateParts } from '../export/preview.js';
import PlateExport from './PlateExport.jsx';

// Runs the same planning steps as plates.worker.js, without a real worker thread.
class FakeWorker {
  static failNext = false;
  // Capture per instance: stray timers from earlier tests must not consume the flag.
  constructor() {
    this.fail = FakeWorker.failNext;
    FakeWorker.failNext = false;
  }
  postMessage({ id, project, format, file, settings }) {
    setTimeout(async () => {
      if (this.fail) {
        this.fail = false;
        this.onerror?.(new Event('error'));
        return;
      }
      try {
        const template = file
          ? readNativeTemplate(new Uint8Array(await file.arrayBuffer()), format)
          : null;
        const tiles = activeCells(project.layout).map((cell) =>
          measureTile(
            project,
            Math.floor(cell / project.layout.columns),
            cell % project.layout.columns,
          ),
        );
        const parts = plateParts(tiles, project.palette);
        const print = template ? { ...project.print, ...template.bed } : project.print;
        this.onmessage?.({ data: { id, parts, template, ...planPlates(print, parts, settings) } });
      } catch (error) {
        this.onmessage?.({ data: { id, parts: [], plates: [], error: error.message } });
      }
    }, 0);
  }
  terminate() {}
}

beforeEach(() => vi.stubGlobal('Worker', FakeWorker));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const project = () => {
  const p = createDefaultProject();
  Object.assign(p.layout, { rows: 2, columns: 2 });
  p.palette.colors = ['#aa5555', '#ffffff'];
  return reassignColours(p, 'position');
};
const plateImage = () => screen.findByRole('img', { name: /Packed plate 1/ });

describe('plate export', () => {
  it('packs portable plates and downloads one or all', async () => {
    const onExport = vi.fn();
    render(h(PlateExport, { project: project(), ready: true, onExport }));
    expect(await plateImage()).toBeTruthy();
    expect(screen.getByText(/2 plates · footprint bounds shown/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Download this plate' }));
    expect(onExport.mock.lastCall[0]).toMatchObject({ format: 'portable', plateIndex: 1 });
    fireEvent.click(screen.getByRole('button', { name: /Download 3MF plates/ }));
    expect(onExport.mock.lastCall[0].plateIndex).toBeUndefined();
  });

  it('regroups mixed plates with a reserved edge and asks for slots on native formats', async () => {
    render(h(PlateExport, { project: project(), ready: true, onExport: vi.fn() }));
    await plateImage();
    fireEvent.change(screen.getByLabelText('Group plates'), { target: { value: 'height' } });
    expect(screen.getByLabelText('Height band (mm)')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Reserve right edge (mm)'), { target: { value: '20' } });
    expect(screen.getByText(/Plates can mix colours/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Plate format'), { target: { value: 'bambu' } });
    expect(screen.getByText(/Save Project As/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Download this plate' }).disabled).toBe(true);
  });

  it('reads a native template, maps colours to slots and reports bad files', async () => {
    const onExport = vi.fn();
    render(h(PlateExport, { project: project(), ready: true, onExport }));
    fireEvent.change(screen.getByLabelText('Plate format'), { target: { value: 'bambu' } });
    const input = screen.getByLabelText('Load native template');
    const bytes = readFileSync(`${process.cwd()}/test-fixtures/native/bambu.3mf`);
    await act(async () => {
      fireEvent.change(input, { target: { files: [new File([bytes], 'bambu.3mf')] } });
    });
    await waitFor(() => expect(screen.getByText('Template: bambu.3mf')).toBeTruthy());
    expect(screen.getByText(/configured filament slots/)).toBeTruthy();
    const slot = screen.getByLabelText('Filament slot for colour 2');
    fireEvent.change(slot, { target: { value: '2' } });
    await plateImage();
    fireEvent.click(screen.getByRole('button', { name: /Download 3MF plates/ }));
    expect(onExport.mock.lastCall[0]).toMatchObject({ format: 'bambu', filaments: { 1: '2' } });

    await act(async () => {
      fireEvent.change(input, { target: { files: [new File([new Uint8Array(4)], 'broken.3mf')] } });
    });
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/3MF template/));
  });

  it('explains a planning worker failure', async () => {
    FakeWorker.failNext = true;
    render(h(PlateExport, { project: project(), ready: true, onExport: vi.fn() }));
    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toMatch(/Plate planning failed/),
    );
  });
});
