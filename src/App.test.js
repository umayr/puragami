// @vitest-environment happy-dom
import { IDBFactory } from 'fake-indexeddb';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createElement as h, useImperativeHandle } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import App from './App.jsx';
import { generatePanel } from './engine/geometry.js';
import { createDefaultProject, PRESETS, validateProject } from './engine/project.js';
import { decodeDesignHash } from './share.js';

vi.mock('./Viewport.jsx', () => ({
  default: function FakeViewport(props) {
    useImperativeHandle(props.ref, () => ({ capture() {} }));
    return null;
  },
}));

// Builds real preview panels on the main thread in place of the studio worker.
class PanelWorker {
  postMessage(message) {
    if (message.type !== 'generate') return;
    generatePanel(message.project, { preview: true }).then((panel) =>
      this.onmessage?.({
        data: {
          type: 'panel',
          revision: message.revision,
          geometryKey: message.geometryKey,
          panel,
        },
      }),
    );
  }
  terminate() {}
}

const small = (title = 'Small test relief') => {
  const p = createDefaultProject();
  Object.assign(p.layout, { rows: 3, columns: 3 });
  p.title = title;
  return validateProject(p);
};

beforeEach(() => {
  vi.stubGlobal('indexedDB', new IDBFactory());
  vi.stubGlobal('Worker', PanelWorker);
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener() {},
    removeEventListener() {},
  }));
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
  HTMLDialogElement.prototype.showModal ??= function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ??= function () {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  };
  localStorage.setItem('puragami.guide.v1', 'dismissed');
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
});

const ready = () =>
  waitFor(() => expect(screen.getByText('Preview ready', { exact: true })).toBeTruthy(), {
    timeout: 5000,
  });

describe('editor app', () => {
  it('opens a shared copy, edits it, undoes, and shares and exports it', async () => {
    render(h(App, { initialProject: small() }));
    expect(screen.getByText('Shared copy')).toBeTruthy();
    await ready();
    expect(screen.getByLabelText('Design measurements').textContent).toMatch(/9 parts/);

    fireEvent.change(screen.getByRole('spinbutton', { name: 'Rows value' }), {
      target: { value: '4' },
    });
    await waitFor(() =>
      expect(screen.getByLabelText('Design measurements').textContent).toMatch(/12 parts/),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() =>
      expect(screen.getByLabelText('Design measurements').textContent).toMatch(/9 parts/),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Redo' }));
    await waitFor(() =>
      expect(screen.getByLabelText('Design measurements').textContent).toMatch(/12 parts/),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Share design' }));
    const url = screen.getByLabelText('Design URL').value;
    expect(decodeDesignHash(new URL(url).hash).layout.rows).toBe(4);
    fireEvent.click(screen.getByRole('button', { name: 'Close share dialog' }));
    expect(screen.queryByLabelText('Design URL')).toBeNull();

    await ready();
    fireEvent.click(screen.getByRole('button', { name: 'Export parts' }));
    expect(screen.getByRole('dialog', { name: 'Export parts' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Filament estimate' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Close export dialog' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Export parts' })).toBeNull());
  });

  it('loads presets, randomizes and inspects parts with keyboard dismissal', async () => {
    render(h(App, { initialProject: small() }));
    await ready();
    const preset = PRESETS.find((p) => p.category === 'Featured');
    fireEvent.click(screen.getByRole('button', { name: preset.name }));
    await ready();
    fireEvent.click(screen.getByRole('button', { name: 'Randomize design' }));
    await ready();
    fireEvent.change(screen.getByLabelText('Study collection'), { target: { value: 'Featured' } });

    fireEvent.click(screen.getByRole('button', { name: 'Inspect first tile' }));
    const inspector = await screen.findByRole('complementary', { name: 'Part inspector' });
    expect(within(inspector).getByRole('heading').textContent).toMatch(/^R\d+-C\d+$/);
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() =>
      expect(screen.queryByRole('complementary', { name: 'Part inspector' })).toBeNull(),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Maximize preview' }));
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getByRole('button', { name: 'Maximize preview' })).toBeTruthy();
  });

  it('opens and closes the compact controls drawer', async () => {
    render(h(App, { initialProject: small() }));
    await ready();
    fireEvent.click(screen.getByRole('button', { name: 'Open controls' }));
    expect(
      screen.getByRole('button', { name: 'Open controls' }).getAttribute('aria-expanded'),
    ).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Close controls' }));
    expect(
      screen.getByRole('button', { name: 'Open controls' }).getAttribute('aria-expanded'),
    ).toBe('false');
  });

  it('hydrates the local project, reports a bad link and lets it be dismissed', async () => {
    render(h(App, { linkError: 'Design link encoding is invalid.' }));
    expect(screen.getByRole('status').textContent).toBe('Opening local project…');
    await waitFor(() => expect(screen.getByText('Saved locally')).toBeTruthy());
    expect(screen.getByRole('alert').textContent).toMatch(/Could not open this design link/);
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss link error' }));
    expect(screen.queryByText(/Could not open this design link/)).toBeNull();
    await act(async () => {
      fireEvent.change(screen.getByLabelText('Open project file'), {
        target: { files: [new File([JSON.stringify(small('Opened file'))], 'p.json')] },
      });
    });
    fireEvent.click(screen.getAllByText('Project settings')[0]);
    await waitFor(() => expect(screen.getByLabelText('Project title').value).toBe('Opened file'));
  });
});
