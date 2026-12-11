// @vitest-environment happy-dom
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react';
import { createElement as h, useRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import SidebarResize from '../components/SidebarResize.jsx';
import StudyArt from '../components/StudyArt.jsx';
import { createDefaultProject } from '../engine/project.js';
import { useProjectImport } from '../project/useProjectImport.js';
import { useDrawerFocus } from './focus.js';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('drawer focus', () => {
  let media;
  beforeEach(() => {
    media = {
      matches: false,
      listeners: [],
      addEventListener: (_, f) => media.listeners.push(f),
      removeEventListener: vi.fn(),
    };
    vi.stubGlobal('matchMedia', () => media);
  });
  function Drawer({ open, close, closeOnDesktop }) {
    const ref = useRef(null);
    useDrawerFocus(open, ref, close, closeOnDesktop);
    return h(
      'aside',
      { ref },
      h('button', { 'aria-label': 'Close controls' }, 'x'),
      h('details', null, h('summary', null, 'Closed'), h('button', null, 'hidden')),
      h('input', { 'aria-label': 'field' }),
      h('button', null, 'last'),
    );
  }

  it('focuses close, traps Tab, closes on Escape and on desktop widths', () => {
    // happy-dom reports no layout; treat every element as rendered.
    vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([{}]);
    const close = vi.fn(),
      closeOnDesktop = vi.fn();
    const { rerender } = render(h(Drawer, { open: true, close, closeOnDesktop }));
    expect(document.activeElement.getAttribute('aria-label')).toBe('Close controls');
    fireEvent.keyDown(window, { key: 'Tab' });
    expect(document.activeElement.textContent).toBe('Closed');
    fireEvent.keyDown(window, { key: 'Tab' });
    // The button inside the closed section is skipped.
    expect(document.activeElement.getAttribute('aria-label')).toBe('field');
    screen.getByText('last').focus();
    fireEvent.keyDown(window, { key: 'Tab' });
    expect(document.activeElement.getAttribute('aria-label')).toBe('Close controls');
    fireEvent.keyDown(window, { key: 'Tab', shiftKey: true });
    expect(document.activeElement.textContent).toBe('last');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(close).toHaveBeenCalled();
    media.matches = true;
    media.listeners.forEach((f) => f());
    expect(closeOnDesktop).toHaveBeenCalled();
    rerender(h(Drawer, { open: false, close, closeOnDesktop }));
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(close).toHaveBeenCalledTimes(1);
  });
});

describe('project import', () => {
  const fileEvent = (file) => ({ target: { files: [file], value: 'x' } });
  const jsonFile = (value) =>
    new File([JSON.stringify(value)], 'p.json', { type: 'application/json' });

  it('replaces the project from a valid file and reports invalid ones', async () => {
    const replace = vi.fn(),
      update = vi.fn(),
      onImported = vi.fn();
    const { result } = renderHook(() => useProjectImport({ replace, update, onImported }));
    const project = { ...createDefaultProject(), title: 'Imported' };
    await act(() => result.current.importFile(fileEvent(jsonFile(project))));
    expect(replace.mock.lastCall[0].title).toBe('Imported');
    expect(onImported).toHaveBeenCalled();
    await act(() => result.current.importFile(fileEvent(new File(['{nope'], 'bad.json'))));
    expect(result.current.importError).toMatch(/JSON|Unexpected|valid/i);
    act(() => result.current.setImportError(''));
    expect(result.current.importError).toBe('');
    await act(() => result.current.importFile({ target: { files: [], value: '' } }));
    expect(replace).toHaveBeenCalledTimes(1);
  });

  it('ignores a slow import superseded by a newer one or discarded', async () => {
    const replace = vi.fn();
    const { result } = renderHook(() =>
      useProjectImport({ replace, update: vi.fn(), onImported: vi.fn() }),
    );
    let release;
    const slow = new File([JSON.stringify(createDefaultProject())], 'slow.json');
    const text = slow.text.bind(slow);
    slow.text = () => new Promise((resolve) => (release = () => resolve(text())));
    let pending;
    act(() => {
      pending = result.current.importFile(fileEvent(slow));
    });
    act(() => result.current.discardPendingImport());
    release();
    await act(() => pending);
    expect(replace).not.toHaveBeenCalled();
  });

  it('applies stencil and height-map images through the editor update', async () => {
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async () => ({ width: 8, height: 8, close() {} })),
    );
    const original = Document.prototype.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag) => {
      const el = original(tag);
      if (tag === 'canvas')
        el.getContext = () => ({
          drawImage() {},
          getImageData: (x, y, w, hh) => ({ data: new Uint8ClampedArray(w * hh * 4).fill(255) }),
        });
      return el;
    });
    const png = new Uint8Array(33);
    png.set([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82]);
    new DataView(png.buffer).setUint32(16, 8);
    new DataView(png.buffer).setUint32(20, 8);
    const update = vi.fn();
    const { result } = renderHook(() =>
      useProjectImport({ replace: vi.fn(), update, onImported: vi.fn() }),
    );
    await act(() => result.current.importStencil(fileEvent(new File([png], 's.png'))));
    const [, group, change] = update.mock.lastCall;
    expect(group).toBe('layout');
    expect(change(createDefaultProject().layout)).toMatchObject({
      silhouette: 'stencil',
      stencilInvert: false,
    });
    await act(() => result.current.importStencil(fileEvent(new File([png], 'h.png')), true));
    expect(update.mock.lastCall[1]).toBe('field');
    expect(update.mock.lastCall[2](createDefaultProject().field).type).toBe('height-map');
  });
});

describe('sidebar resize', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      },
    );
  });
  const mount = () => {
    const host = document.createElement('div');
    Object.defineProperty(host, 'clientWidth', { value: 1440 });
    document.body.append(host);
    render(h(SidebarResize), { container: host });
    return { host, handle: screen.getByRole('separator', { name: 'Resize design sidebar' }) };
  };

  it('resizes with the keyboard, resets on double-click and persists', () => {
    const { host, handle } = mount();
    expect(handle.getAttribute('aria-valuenow')).toBe('340');
    expect(host.style.getPropertyValue('--sidebar-width')).toBe('340px');
    fireEvent.keyDown(handle, { key: 'ArrowRight' });
    expect(handle.getAttribute('aria-valuenow')).toBe('356');
    fireEvent.keyDown(handle, { key: 'Home' });
    expect(handle.getAttribute('aria-valuenow')).toBe('240');
    fireEvent.keyDown(handle, { key: 'End' });
    expect(handle.getAttribute('aria-valuenow')).toBe('560');
    expect(localStorage.getItem('puragami.sidebarWidth')).toBe('560');
    fireEvent.keyDown(handle, { key: 'a' });
    fireEvent.doubleClick(handle);
    expect(handle.getAttribute('aria-valuenow')).toBe('340');
  });

  it('drags with a captured pointer and restores a saved width', () => {
    localStorage.setItem('puragami.sidebarWidth', '9999');
    const { handle } = mount();
    expect(handle.getAttribute('aria-valuenow')).toBe('560');
    handle.setPointerCapture = vi.fn();
    fireEvent.pointerDown(handle, { pointerId: 1, isPrimary: true, button: 0, clientX: 500 });
    fireEvent.pointerMove(handle, { pointerId: 2, clientX: 0 });
    fireEvent.pointerMove(handle, { pointerId: 1, clientX: 300 });
    expect(handle.getAttribute('aria-valuenow')).toBe('360');
    fireEvent.pointerUp(handle, { pointerId: 1 });
    expect(localStorage.getItem('puragami.sidebarWidth')).toBe('360');
    fireEvent.pointerDown(handle, { pointerId: 3, isPrimary: false, button: 0 });
    expect(handle.setPointerCapture).toHaveBeenCalledTimes(1);
  });
});

describe('preset art', () => {
  it('still draws a tile when the silhouette hides every cell', () => {
    const p = createDefaultProject();
    Object.assign(p.layout, {
      rows: 2,
      columns: 2,
      silhouette: 'stencil',
      stencil: '0'.repeat(48 * 48),
    });
    const { container } = render(h(StudyArt, { project: p }));
    expect(container.querySelectorAll('path').length).toBeGreaterThan(0);
  });

  it('draws the tile as shaded SVG faces', async () => {
    const { container } = render(h(StudyArt, { project: createDefaultProject() }));
    await waitFor(() => expect(container.querySelectorAll('path').length).toBeGreaterThan(3));
    const fill = container.querySelector('path').getAttribute('fill');
    expect(fill).toMatch(/^rgb\(\d+ \d+ \d+\)$/);
  });
});
