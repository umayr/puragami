// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createElement as h } from 'react';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import OptionalFeature from '../components/OptionalFeature.jsx';
import { Select, Slider, Toggle } from '../components/Controls.jsx';
import { createDefaultProject, FIELD_TYPES, FOOTPRINTS, SHAPE_GROUPS } from '../engine/project.js';
import EditorHeader from './EditorHeader.jsx';
import LayoutPanel from './LayoutPanel.jsx';
import PatternPanel from './PatternPanel.jsx';
import ProjectSettings from './ProjectSettings.jsx';
import ShapePanel from './ShapePanel.jsx';
import { UnitsContext } from './units.js';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

// The same control factories the editor builds, wired to a spy.
function panelProps(project, units = { units: 'mm', setUnits: vi.fn() }) {
  const update = vi.fn(),
    replace = vi.fn(),
    randomize = vi.fn();
  const set = (group, key) => (value) => update(group, key, value);
  const controls = {
    set,
    slider: (group, key, label, min, max, step, unit) =>
      h(Slider, {
        key,
        label,
        value: project[group][key],
        min,
        max,
        step,
        unit,
        length: unit === 'mm' && group !== 'print',
        onChange: set(group, key),
      }),
    select: (group, key, label, options) =>
      h(Select, { key, label, value: project[group][key], options, onChange: set(group, key) }),
    toggle: (group, key, label) =>
      h(Toggle, { key, label, checked: project[group][key], onChange: set(group, key) }),
  };
  const actions = {
    update,
    replace,
    randomize,
    beginEdit: vi.fn(),
    endEdit: vi.fn(),
    importStencil: vi.fn(),
    size: { width: 619, height: 619, depth: 60, count: 400 },
  };
  return { project, controls, actions, units, spies: { update, replace, randomize } };
}

describe('design panels', () => {
  it.each(SHAPE_GROUPS.flatMap(([, items]) => items.map(([id]) => id)))(
    'renders shape controls for %s',
    (family) => {
      const p = createDefaultProject();
      p.shape.family = family;
      p.shape.paramVariation = 0.2;
      render(h(ShapePanel, panelProps(p)));
      expect(screen.getByLabelText('Shape', { selector: 'select' }).value).toBe(family);
      if (family === 'flared') expect(screen.getByText('Rim tilt')).toBeTruthy();
      if (family === 'sponge') expect(screen.getByText('Pore type')).toBeTruthy();
      if (family === 'surface') expect(screen.getByText('Surface detail')).toBeTruthy();
      else expect(screen.getByText('Rotation')).toBeTruthy();
    },
  );

  it.each(FIELD_TYPES.map(([id]) => id))('renders pattern controls for %s', (type) => {
    const p = createDefaultProject();
    p.field.type = type;
    const props = panelProps(p);
    render(h(PatternPanel, props));
    expect(screen.getByLabelText('Pattern', { selector: 'select' }).value).toBe(type);
    fireEvent.click(screen.getByRole('button', { name: 'Randomize pattern' }));
    expect(props.spies.randomize).toHaveBeenCalledWith('field');
  });

  it.each(FOOTPRINTS.map(([id]) => id))(
    'renders layout controls for %s footprints',
    (footprint) => {
      const p = createDefaultProject();
      p.layout.footprint = footprint;
      p.layout.silhouette = 'stencil';
      render(h(LayoutPanel, panelProps(p)));
      expect(screen.getByLabelText('Load stencil image')).toBeTruthy();
      if (footprint === 'organic') expect(screen.getByText('Cell irregularity')).toBeTruthy();
      if (footprint === 'pentagon') expect(screen.getByText(/do not tessellate/)).toBeTruthy();
    },
  );

  it('shows layout sizes in inches and changes the footprint through the editor', () => {
    const props = panelProps(createDefaultProject());
    render(h(UnitsContext.Provider, { value: 'in' }, h(LayoutPanel, props)));
    expect(screen.getByText('24.37 × 24.37 in')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Footprint'), { target: { value: 'hex' } });
    const [, key, change] = props.spies.update.mock.lastCall;
    expect(key).toBe('layout');
    expect(change(createDefaultProject().layout).footprint).toBe('hex');
  });

  it('project settings switch units, apply printer presets and explain magnet bases', () => {
    const p = createDefaultProject();
    p.print.magnets = true;
    const props = panelProps(p);
    render(h(ProjectSettings, props));
    fireEvent.change(screen.getByLabelText('Display units'), { target: { value: 'in' } });
    expect(props.units.setUnits).toHaveBeenCalledWith('in');
    expect(screen.getByText(/currently 2 mm; raise Shape › Base thickness/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Printer'), { target: { value: 'a1-mini' } });
    expect(props.spies.replace.mock.lastCall[0].print).toMatchObject({ preset: 'a1-mini' });
    fireEvent.click(screen.getByRole('button', { name: 'Reset print profile' }));
    expect(props.spies.replace).toHaveBeenCalledTimes(2);
  });
});

describe('panel actions', () => {
  it.each([
    [ShapePanel, 'shape', 'shape'],
    [PatternPanel, 'pattern', 'field'],
    [LayoutPanel, 'layout', 'layout'],
  ])('%o randomizes and resets its own group', (Panel, title, group) => {
    const props = panelProps(createDefaultProject());
    render(h(Panel, props));
    fireEvent.click(screen.getByRole('button', { name: `Randomize ${title}` }));
    expect(props.spies.randomize).toHaveBeenCalledWith(group);
    fireEvent.click(screen.getByRole('button', { name: `Reset ${title}` }));
    expect(props.spies.replace.mock.lastCall[0][group]).toEqual(createDefaultProject()[group]);
  });

  it('pattern panel loads height maps and sets height bands', () => {
    const p = createDefaultProject();
    p.field.type = 'height-map';
    const props = panelProps(p);
    render(h(PatternPanel, props));
    const file = new File(['x'], 'h.png');
    fireEvent.change(screen.getByLabelText('Load height map image'), { target: { files: [file] } });
    expect(props.actions.importStencil).toHaveBeenCalledWith(expect.anything(), true);
    fireEvent.change(screen.getByLabelText('Height bands'), { target: { value: '6' } });
    expect(props.spies.update).toHaveBeenCalledWith('field', 'levels', 6);
  });

  it('scene and project settings edit the view and title', () => {
    const props = panelProps(createDefaultProject());
    render(h(ProjectSettings, props));
    fireEvent.click(screen.getByRole('button', { name: 'Randomize scene' }));
    expect(props.spies.randomize).toHaveBeenCalledWith('view');
    fireEvent.click(screen.getByRole('button', { name: 'Reset scene' }));
    expect(props.spies.replace.mock.lastCall[0].view).toEqual(createDefaultProject().view);
    fireEvent.change(screen.getByLabelText(/Background/), { target: { value: '#123456' } });
    expect(props.spies.update).toHaveBeenCalledWith('view', 'background', '#123456');
    const title = screen.getByLabelText('Project title');
    fireEvent.focus(title);
    fireEvent.change(title, { target: { value: 'Renamed' } });
    fireEvent.blur(title);
    expect(props.spies.update).toHaveBeenCalledWith(null, 'title', 'Renamed');
    expect(props.actions.beginEdit).toHaveBeenCalled();
    expect(props.actions.endEdit).toHaveBeenCalled();
  });
});

describe('editor header', () => {
  const headerProps = (extra = {}) => ({
    mobile: false,
    saveState: 'Saved locally',
    initialProject: null,
    project: createDefaultProject(),
    canUndo: true,
    canRedo: false,
    undo: vi.fn(),
    redo: vi.fn(),
    fileRef: { current: null },
    importFile: vi.fn(),
    shareRef: { current: null },
    openShare: vi.fn(),
    exportRef: { current: null },
    setDialog: vi.fn(),
    menuRef: { current: null },
    setMobile: vi.fn(),
    ...extra,
  });

  it('wires the project actions', () => {
    const props = headerProps();
    render(h(EditorHeader, props));
    expect(screen.getByText('Saved locally')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.getByRole('button', { name: 'Redo' }).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Share design' }));
    fireEvent.click(screen.getByRole('button', { name: 'Export parts' }));
    fireEvent.click(screen.getByRole('button', { name: 'Open controls' }));
    const picker = screen.getByLabelText('Open project file');
    picker.click = vi.fn();
    props.fileRef.current = picker;
    fireEvent.click(screen.getByRole('button', { name: 'Open' }));
    expect(picker.click).toHaveBeenCalled();
    expect(props.undo).toHaveBeenCalled();
    expect(props.openShare).toHaveBeenCalled();
    expect(props.setDialog).toHaveBeenCalledWith(true);
    expect(props.setMobile).toHaveBeenCalledWith(true);
  });

  it('downloads the project and explains shared-copy saving', () => {
    const created = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:x');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    render(
      h(
        EditorHeader,
        headerProps({ initialProject: createDefaultProject(), saveState: 'Loading' }),
      ),
    );
    expect(screen.getByRole('button', { name: 'Share design' }).disabled).toBe(true);
    expect(screen.getByText('Loading').closest('span').title).toMatch(/aren’t autosaved/);
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(created).toHaveBeenCalled();
  });
});

describe('optional features', () => {
  it('replaces a failed feature with a recoverable message', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const Broken = () => {
      throw Error('chunk failed');
    };
    render(h(OptionalFeature, { name: 'Plate options', fallback: 'Loading…' }, h(Broken)));
    expect(screen.getByRole('alert').textContent).toMatch(/Plate options unavailable/);
  });
});
