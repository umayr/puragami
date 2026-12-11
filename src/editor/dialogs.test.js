// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createElement as h } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import ShareDialog from '../components/ShareDialog.jsx';
import { generatePanel } from '../engine/geometry.js';
import { createDefaultProject, validateProject } from '../engine/project.js';
import EditorNotices from './EditorNotices.jsx';
import ExportDialog from './ExportDialog.jsx';

beforeEach(() => {
  // Plate options start a planning worker once their lazy chunk loads; keep it inert here.
  vi.stubGlobal(
    'Worker',
    class {
      postMessage() {}
      terminate() {}
    },
  );
  // happy-dom lacks the modal API used by the native dialogs.
  HTMLDialogElement.prototype.showModal ??= function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ??= function () {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  };
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('ShareDialog', () => {
  it('copies the link, falls back to selecting it, and closes', async () => {
    const onClose = vi.fn();
    const writeText = vi.fn().mockResolvedValueOnce().mockRejectedValueOnce(Error('denied'));
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    render(h(ShareDialog, { url: 'https://example.test/#design=v2.x', onClose }));
    expect(screen.getByLabelText('Design URL').value).toBe('https://example.test/#design=v2.x');
    fireEvent.click(screen.getByRole('button', { name: /Copy link/ }));
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Link copied.'));
    fireEvent.click(screen.getByRole('button', { name: /Copy link/ }));
    await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(/Link selected/));
    expect(writeText).toHaveBeenCalledWith('https://example.test/#design=v2.x');
    fireEvent.click(screen.getByRole('button', { name: 'Close share dialog' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('closes on a backdrop click but not on clicks inside', () => {
    const onClose = vi.fn();
    render(h(ShareDialog, { url: 'https://example.test/', onClose }));
    const dialog = screen.getByRole('dialog');
    fireEvent.click(screen.getByText(/Anyone with the link/));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(dialog);
    expect(onClose).toHaveBeenCalled();
  });

  it('shows why a design cannot be shared and disables copying', () => {
    render(h(ShareDialog, { url: '', error: 'Design is too large to share.', onClose: vi.fn() }));
    expect(screen.getByRole('alert').textContent).toBe('Design is too large to share.');
    expect(screen.queryByLabelText('Design URL')).toBeNull();
    expect(screen.getByRole('button', { name: /Copy link/ }).disabled).toBe(true);
  });
});

describe('ExportDialog', () => {
  const props = (project, extra = {}) => ({
    closeDialog: vi.fn(),
    size: { count: project.layout.rows * project.layout.columns },
    printer: 'Custom',
    canExport: true,
    job: null,
    exportPackage: vi.fn(),
    exportWarnings: [],
    project,
    exportPlates: vi.fn(),
    error: null,
    cancelExport: vi.fn(),
    ...extra,
  });

  it('summarises the export with a filament estimate and magnet note', async () => {
    const p = createDefaultProject();
    Object.assign(p.layout, { rows: 2, columns: 2 });
    p.palette.colors = ['#aa5555', '#ffffff'];
    p.shape.baseThickness = 3;
    p.print.magnets = true;
    const project = validateProject(p);
    const panel = await generatePanel(project);
    const all = props(project, { panel, exportWarnings: ['Check the overhang.'] });
    render(h(ExportDialog, all));
    expect(screen.getByRole('region', { name: 'Filament estimate' }).textContent).toMatch(
      /≈ \d+ g · \d+ m · ~\d+ (min|h) printing/,
    );
    expect(screen.getByText(/6 × 2 mm magnet pocket/)).toBeTruthy();
    expect(screen.getByText('Check the overhang.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Download package' }));
    expect(all.exportPackage).toHaveBeenCalled();
    // Clicks on the dialog's own content stay open; a click on the backdrop closes it.
    const dialog = screen.getByRole('dialog', { name: 'Export parts' });
    dialog.getBoundingClientRect = () => ({ left: 100, right: 600, top: 50, bottom: 800 });
    fireEvent.click(dialog, { clientX: 300, clientY: 300 });
    expect(all.closeDialog).not.toHaveBeenCalled();
    fireEvent.click(dialog, { clientX: 20, clientY: 300 });
    expect(all.closeDialog).toHaveBeenCalled();
    // Let the lazily loaded plate options settle before unmounting.
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
  });

  it('hides the estimate when the preview is stale and shows progress and errors', () => {
    const project = createDefaultProject();
    project.print.engrave = false;
    project.print.magnets = true;
    const all = props(project, {
      canExport: false,
      job: { label: 'Building print package', progress: 0.42 },
      error: 'Package exceeds budget',
    });
    render(h(ExportDialog, all));
    expect(screen.queryByRole('region', { name: 'Filament estimate' })).toBeNull();
    expect(screen.getByText(/Rear engraving is off/)).toBeTruthy();
    expect(screen.getByText(/need a 2\.8 mm base/)).toBeTruthy();
    expect(screen.getByText('42%')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toBe('Package exceeds budget');
    expect(screen.getByRole('button', { name: 'Download package' }).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel export' }));
    expect(all.cancelExport).toHaveBeenCalled();
  });
});

describe('EditorNotices', () => {
  const base = () => ({
    showLinkError: false,
    linkError: '',
    setShowLinkError: vi.fn(),
    recovery: null,
    resumeAutosave: vi.fn(),
    validationError: null,
    clearValidation: vi.fn(),
    importError: '',
    setImportError: vi.fn(),
    error: null,
    clearError: vi.fn(),
    retry: vi.fn(),
  });

  it('renders nothing actionable when there is nothing to report', () => {
    render(h(EditorNotices, base()));
    expect(screen.queryAllByRole('alert')).toHaveLength(0);
  });

  it('lets each message be dismissed or acted on', () => {
    const props = {
      ...base(),
      showLinkError: true,
      linkError: 'Bad link.',
      validationError: 'Rows must be at most 100.',
      importError: 'Project JSON exceeds 1 MiB.',
      error: 'The geometry worker stopped.',
    };
    render(h(EditorNotices, props));
    expect(screen.getAllByRole('alert')).toHaveLength(4);
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss link error' }));
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss validation error' }));
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss import error' }));
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss error' }));
    expect(props.setShowLinkError).toHaveBeenCalledWith(false);
    expect(props.clearValidation).toHaveBeenCalled();
    expect(props.setImportError).toHaveBeenCalledWith('');
    expect(props.retry).toHaveBeenCalled();
    expect(props.clearError).toHaveBeenCalled();
  });

  it('offers the original autosave and confirms before replacing it', () => {
    const created = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:x');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const confirm = vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true);
    vi.stubGlobal('confirm', confirm);
    const props = {
      ...base(),
      recovery: { raw: { title: 'old' }, hasOriginal: true, message: 'Could not open it.' },
    };
    render(h(EditorNotices, props));
    fireEvent.click(screen.getByRole('button', { name: 'Download original autosave' }));
    expect(created).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Replace saved autosave' }));
    expect(props.resumeAutosave).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Replace saved autosave' }));
    expect(props.resumeAutosave).toHaveBeenCalledTimes(1);
  });

  it('does not offer replacement during a conflict with another tab', () => {
    render(
      h(EditorNotices, { ...base(), recovery: { conflict: true, message: 'Another tab saved.' } }),
    );
    expect(screen.getByText('Another tab saved.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Replace saved autosave' })).toBeNull();
  });
});
