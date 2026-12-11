// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createElement as h, useImperativeHandle } from 'react';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import { createDefaultProject } from '../engine/project.js';
import PreviewStage from './PreviewStage.jsx';

// The real Viewport needs WebGL; a stand-in exposes the same props and handle.
const viewport = vi.hoisted(() => ({ props: null, capture: null }));
vi.mock('../Viewport.jsx', () => ({
  // React 19 passes `ref` to function components as an ordinary prop.
  default: function FakeViewport(props) {
    viewport.props = props;
    useImperativeHandle(props.ref, () => ({ capture: () => viewport.capture() }));
    return null;
  },
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const tile = (row, column, extra = {}) => ({
  id: `R0${row + 1}-C0${column + 1}`,
  row,
  column,
  height: 42,
  ...extra,
});
function props(extra = {}) {
  const panel = { tiles: [tile(0, 0), tile(0, 1)], simplified: false };
  return {
    mobile: false,
    maximized: false,
    setMaximized: vi.fn(),
    viewportRef: { current: null },
    rendererReady: vi.fn(),
    rendererUnavailable: vi.fn(),
    project: createDefaultProject(),
    panel,
    setSelectedId: vi.fn(),
    selected: null,
    cameraMode: 'perspective',
    setCameraMode: vi.fn(),
    fitToken: 0,
    setFitToken: vi.fn(),
    size: { width: 619, height: 619, depth: 60, count: 400 },
    busy: false,
    error: null,
    warnings: [],
    selectedColor: '#b86144',
    dismissSelection: vi.fn(),
    canExport: true,
    job: null,
    exportPart: vi.fn(),
    inspectRef: { current: null },
    canCapture: true,
    initialProject: null,
    update: vi.fn(),
    ...extra,
  };
}

describe('preview stage', () => {
  it('shows measurements and status, and drives the camera tools', async () => {
    viewport.capture = vi.fn();
    const p = props();
    render(h(PreviewStage, p));
    // Wait for the lazily loaded viewport to commit and expose its handle.
    await waitFor(() => expect(p.viewportRef.current).not.toBeNull());
    expect(screen.getByLabelText('Design measurements').textContent).toBe(
      '619 × 619 mm60 mm deep400 parts',
    );
    expect(screen.getByRole('status').textContent).toBe('Preview ready');
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(p.setCameraMode).toHaveBeenCalledWith('back');
    fireEvent.click(screen.getByRole('button', { name: 'Wireframe' }));
    expect(p.update).toHaveBeenCalledWith('view', 'wireframe', true);
    fireEvent.click(screen.getByRole('button', { name: 'Inspect first tile' }));
    expect(p.setSelectedId).toHaveBeenCalledWith('R01-C01');
    fireEvent.click(screen.getByRole('button', { name: 'Maximize preview' }));
    expect(p.setMaximized).toHaveBeenCalledWith(true);
    fireEvent.click(screen.getByRole('button', { name: 'Fit to view' }));
    expect(p.setFitToken).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Download PNG' }));
    expect(viewport.capture).toHaveBeenCalled();
    // Selecting in the 3D view reports the tile id.
    viewport.props.onSelect(tile(0, 1));
    viewport.props.onSelect(null);
    expect(p.setSelectedId.mock.calls.slice(-2)).toEqual([['R01-C02'], [null]]);
  });

  it.each([
    [{ error: 'x' }, 'Preview paused'],
    [{ busy: true }, 'Generating'],
    [{ panel: null }, 'Preparing preview'],
  ])('reports %o as %s', (extra, text) => {
    render(h(PreviewStage, props(extra)));
    expect(screen.getAllByRole('status').at(-1).textContent).toBe(text);
  });

  it('labels the rear guide, simplified previews, empty silhouettes and shared copies', () => {
    render(
      h(
        PreviewStage,
        props({
          cameraMode: 'back',
          panel: { tiles: [], simplified: true },
          size: { width: 0, height: 0, depth: 0, count: 0 },
          initialProject: createDefaultProject(),
          maximized: true,
        }),
      ),
    );
    expect(screen.getByText('REAR ASSEMBLY GUIDE')).toBeTruthy();
    expect(screen.getByText(/SIMPLIFIED PREVIEW/)).toBeTruthy();
    expect(screen.getByText(/No tiles match this silhouette/)).toBeTruthy();
    expect(screen.getByText('Shared copy · Save to keep edits')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Exit maximized preview' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Download PNG' }).disabled).toBe(true);
  });

  it('inspects a part with warnings, steps between parts and exports its STL', () => {
    const tiles = [tile(0, 0), tile(0, 1, { perforated: true })];
    const p = props({ panel: { tiles }, selected: tiles[1], warnings: ['Sharp peak'] });
    render(h(PreviewStage, p));
    const inspector = screen.getByRole('complementary', { name: 'Part inspector' });
    expect(inspector.querySelector('h3').textContent).toBe('R01-C02');
    expect(screen.getByText(/42 mm high · Row 1, column 2/)).toBeTruthy();
    expect(screen.getByText(/ID 001002 · manual label/)).toBeTruthy();
    expect(screen.getByText('Sharp peak')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Inspect part'), { target: { value: '1' } });
    expect(p.setSelectedId).toHaveBeenCalledWith('R01-C01');
    fireEvent.click(screen.getByRole('button', { name: 'Export selected STL' }));
    expect(p.exportPart).toHaveBeenCalledWith(0, 1);
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss part inspector' }));
    expect(p.dismissSelection).toHaveBeenCalled();
  });

  it('confirms a part with no warnings', () => {
    render(h(PreviewStage, props({ selected: tile(0, 0) })));
    expect(screen.getByText('No print warnings')).toBeTruthy();
  });
});
