// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { createElement as h } from 'react';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import { PALETTES } from '../engine/project.js';
import { createDefaultProject } from '../engine/project.js';
import PalettePanel from './PalettePanel.jsx';

afterEach(cleanup);

// Renders the panel and returns the palette each update would produce.
function setup(palette, extra = {}) {
  const project = createDefaultProject();
  Object.assign(project.palette, palette);
  const update = vi.fn(),
    replace = vi.fn(),
    randomize = vi.fn(),
    slider = vi.fn(() => null),
    select = vi.fn(() => null);
  render(
    h(PalettePanel, {
      project,
      controls: { slider, select },
      actions: { randomize, replace, update, beginEdit: vi.fn(), endEdit: vi.fn() },
      ...extra,
    }),
  );
  const next = () => update.mock.lastCall[2](project.palette);
  return { update, next, replace, randomize, slider, select, project };
}
const colours = ['#111111', '#222222', '#333333'];
const spools = ['sm:a', null, 'sm:c'];

describe('palette editing', () => {
  it('lists each colour with its hex and disables impossible moves', () => {
    setup({ colors: colours, spools: [] });
    const rows = within(screen.getByRole('list', { name: 'Palette colours' })).getAllByRole(
      'listitem',
    );
    expect(rows).toHaveLength(3);
    expect(screen.getByLabelText('Colour 2 hex').value).toBe('#222222');
    expect(screen.getByRole('button', { name: 'Move colour 1 up' }).disabled).toBe(true);
    expect(screen.getByRole('button', { name: 'Move colour 3 down' }).disabled).toBe(true);
  });

  it('reorders and removes colours, keeping matched spools aligned', () => {
    const { next } = setup({ colors: colours, spools });
    fireEvent.click(screen.getByRole('button', { name: 'Move colour 1 down' }));
    expect(next()).toMatchObject({
      colors: ['#222222', '#111111', '#333333'],
      spools: [null, 'sm:a', 'sm:c'],
    });
    fireEvent.click(screen.getByRole('button', { name: 'Remove colour 2' }));
    expect(next()).toMatchObject({ colors: ['#111111', '#333333'], spools: ['sm:a', 'sm:c'] });
    fireEvent.click(screen.getByRole('button', { name: 'Move colour 3 up' }));
    expect(next()).toMatchObject({ spools: ['sm:a', 'sm:c', null] });
  });

  it('adds a copy of the last colour up to eight, and keeps at least one', () => {
    const { next } = setup({ colors: colours, spools });
    fireEvent.click(screen.getByRole('button', { name: 'Add colour' }));
    expect(next()).toMatchObject({ colors: [...colours, '#333333'], spools: [...spools, null] });
    cleanup();
    setup({ colors: Array(8).fill('#000000'), spools: [] });
    expect(screen.getByRole('button', { name: 'Add colour' }).disabled).toBe(true);
    cleanup();
    setup({ colors: ['#000000'], spools: [] });
    expect(screen.getByRole('button', { name: 'Remove colour 1' }).disabled).toBe(true);
  });

  it('applies valid hex input on Enter, clears its spool, and ignores invalid text', () => {
    const { update, next } = setup({ colors: colours, spools });
    const hex = screen.getByLabelText('Colour 1 hex');
    fireEvent.change(hex, { target: { value: 'ABCDEF' } });
    fireEvent.keyDown(hex, { key: 'Enter' });
    fireEvent.blur(hex);
    expect(next()).toMatchObject({
      colors: ['#abcdef', '#222222', '#333333'],
      spools: [null, null, 'sm:c'],
    });
    update.mockClear();
    fireEvent.change(hex, { target: { value: '#12' } });
    expect(hex.getAttribute('aria-invalid')).toBe('true');
    fireEvent.blur(hex);
    expect(update).not.toHaveBeenCalled();
    expect(hex.value).toBe('#111111');
  });

  it('switches colouring mode, reassigns, applies presets, randomizes and resets', () => {
    const s = setup({ colors: colours, spools: [], mode: 'height', randomAmount: 0.4 });
    // Randomness, distribution and seed controls appear once randomness is above zero.
    expect(s.slider.mock.calls.map((c) => c[1])).toEqual(['randomAmount', 'randomSeed']);
    expect(s.select.mock.calls.map((c) => c[1])).toEqual(['randomStyle']);
    fireEvent.change(screen.getByLabelText('Colour by'), { target: { value: 'position' } });
    expect(s.replace.mock.lastCall[0].palette.mode).toBe('position');
    fireEvent.click(screen.getByRole('button', { name: 'Reassign from current design' }));
    expect(s.replace).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByRole('button', { name: `Use ${PALETTES[1].name} palette` }));
    expect(s.next()).toMatchObject({ colors: PALETTES[1].colors, spools: [] });
    fireEvent.click(screen.getByRole('button', { name: 'Randomize palette' }));
    expect(s.randomize).toHaveBeenCalledWith('palette');
    fireEvent.click(screen.getByRole('button', { name: 'Reset palette' }));
    expect(s.replace.mock.lastCall[0].palette.colors).toEqual(
      createDefaultProject().palette.colors,
    );
  });

  it('edits a colour with the picker and cancels hex edits with Escape', () => {
    const { next, update } = setup({ colors: colours, spools });
    fireEvent.change(screen.getByLabelText('Colour 3'), { target: { value: '#abcdef' } });
    expect(next()).toMatchObject({
      colors: ['#111111', '#222222', '#abcdef'],
      spools: ['sm:a', null, null],
    });
    update.mockClear();
    const hex = screen.getByLabelText('Colour 2 hex');
    fireEvent.change(hex, { target: { value: '#999999' } });
    fireEvent.keyDown(hex, { key: 'Escape' });
    expect(update).not.toHaveBeenCalled();
    expect(hex.value).toBe('#222222');
  });

  it('solid palettes disable reassignment and label the first colour as used', () => {
    setup({ colors: colours, spools: [], mode: 'solid' });
    expect(screen.getByRole('button', { name: 'Reassign from current design' }).disabled).toBe(
      true,
    );
    expect(screen.getByText('Colours (solid uses the first)')).toBeTruthy();
  });
});
