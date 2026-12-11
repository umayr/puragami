// @vitest-environment happy-dom
import ReactThreeTestRenderer from '@react-three/test-renderer';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createElement as h, createRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import { generatePanel } from './engine/geometry.js';
import { createDefaultProject, reassignColours, validateProject } from './engine/project.js';
import Viewport, { Scene, SceneBoundary } from './Viewport.jsx';

// The DOM-level Viewport is tested with a stand-in Canvas; the scene uses the R3F test renderer.
const canvas = vi.hoisted(() => ({ created: null, throwOnRender: false }));
vi.mock('@react-three/fiber', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    Canvas: function FakeCanvas({ onCreated, children }) {
      if (canvas.throwOnRender) throw Error('WebGL2 unavailable');
      const element = document.createElement('canvas');
      canvas.created = element;
      onCreated?.({ gl: { domElement: element } });
      return h('div', { 'data-testid': 'canvas' }, children ? 'scene' : null);
    },
  };
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  canvas.throwOnRender = false;
});

const project = (changes = {}) => {
  const p = createDefaultProject();
  Object.assign(p.layout, { rows: 2, columns: 3 });
  p.palette.colors = ['#ff0000', '#0000ff'];
  Object.assign(p.view, changes.view);
  return reassignColours(validateProject(p), 'position');
};

describe('3D scene', () => {
  async function scene(props = {}) {
    const p = props.project ?? project();
    const panel =
      props.panel === undefined ? await generatePanel(p, { preview: true }) : props.panel;
    const onSelect = vi.fn(),
      onReady = vi.fn(),
      ref = createRef();
    const renderer = await ReactThreeTestRenderer.create(
      h(Scene, {
        project: p,
        panel,
        onSelect,
        onReady,
        selectedId: null,
        cameraMode: 'perspective',
        fitToken: 0,
        ref,
        ...props,
      }),
    );
    return { renderer, panel, onSelect, onReady, ref, project: p };
  }
  const meshes = (renderer) => renderer.scene.findAll((node) => node.type === 'Mesh');

  it('builds one coloured mesh per chunk and selects the clicked tile', async () => {
    const { renderer, panel, onSelect } = await scene();
    const [mesh] = meshes(renderer);
    const geometry = mesh.instance.geometry;
    expect(geometry.attributes.position.count).toBe(panel.positions.length / 3);
    // Vertex colours follow each tile's palette entry (left columns red, right blue).
    const colors = geometry.attributes.color.array;
    expect([colors[0], colors[1], colors[2]]).toEqual([1, 0, 0]);
    expect(Array.from(colors.slice(-3))).toEqual([0, 0, 1]);
    const second = panel.tiles[1];
    await renderer.fireEvent(mesh, 'click', { faceIndex: second.start / 3 });
    expect(onSelect).toHaveBeenCalledWith(second);
    await renderer.unmount();
  });

  it('outlines the selected tile, shows rear labels and edges, and captures PNGs', async () => {
    // happy-dom has no 2D canvas; record the label drawing calls instead.
    const context = {
      fillText: vi.fn(),
      strokeText: vi.fn(),
      save() {},
      restore() {},
      translate() {},
      rotate() {},
    };
    const getContext = HTMLCanvasElement.prototype.getContext;
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
      type,
      ...rest
    ) {
      return type === '2d' ? context : getContext.call(this, type, ...rest);
    });
    const p = project({ view: { edges: true } });
    const panel = await generatePanel(p, { preview: true });
    const ref = createRef();
    const renderer = await ReactThreeTestRenderer.create(
      h(Scene, {
        project: p,
        panel,
        onSelect: vi.fn(),
        selectedId: panel.tiles[0].id,
        cameraMode: 'back',
        fitToken: 0,
        ref,
      }),
    );
    const lines = renderer.scene.findAll((node) => node.type === 'LineSegments');
    // One edges overlay for the chunk plus the selection outline.
    expect(lines).toHaveLength(2);
    const labels = meshes(renderer).find((m) => m.instance.geometry.type === 'PlaneGeometry');
    expect(labels.instance.material.map).toBeTruthy();
    expect(context.fillText).toHaveBeenCalledWith('002003', expect.any(Number), expect.any(Number));
    // Capturing renders a frame and downloads it as a PNG.
    const created = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:x');
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    // The renderer's canvas is a happy-dom element; give it a PNG encoder.
    const canvasElement = renderer.scene.instance.__r3f.root.getState().gl.domElement;
    canvasElement.toBlob = (done, type) => done(type === 'image/png' ? new Blob(['png']) : null);
    ref.current.capture();
    expect(created).toHaveBeenCalled();
    expect(click).toHaveBeenCalled();
    await renderer.unmount();
  });

  it('renders lights without a panel and skips chunks', async () => {
    const { renderer } = await scene({ panel: null });
    expect(meshes(renderer)).toHaveLength(0);
    expect(renderer.scene.findAll((n) => n.type === 'DirectionalLight')).toHaveLength(3);
    await renderer.unmount();
  });
});

describe('viewport shell', () => {
  it('falls back when WebGL fails and reports it', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    canvas.throwOnRender = true;
    const onUnavailable = vi.fn();
    render(
      h(
        SceneBoundary,
        { onUnavailable },
        h(
          'div',
          null,
          h(function Boom() {
            throw Error('no WebGL');
          }),
        ),
      ),
    );
    expect(screen.getByRole('alert').textContent).toMatch(/3D preview unavailable/);
    expect(onUnavailable).toHaveBeenCalled();
  });

  it('offers to restore the preview after the graphics context is lost', async () => {
    const onUnavailable = vi.fn();
    render(h(Viewport, { project: project(), panel: null, onUnavailable }));
    expect(screen.getByTestId('canvas')).toBeTruthy();
    const lost = new Event('webglcontextlost', { cancelable: true });
    act(() => canvas.created.dispatchEvent(lost));
    expect(lost.defaultPrevented).toBe(true);
    expect(onUnavailable).toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toMatch(/Graphics context lost/);
    fireEvent.click(screen.getByRole('button', { name: 'Restore preview' }));
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
