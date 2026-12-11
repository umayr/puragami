// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { createElement as h } from 'react';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import { createDefaultProject } from '../engine/project.js';
import PalettePanel from './PalettePanel.jsx';

afterEach(cleanup);

// Renders the panel and returns the palette each update would produce.
function setup(palette) {
  const project = createDefaultProject();
  Object.assign(project.palette, palette);
  const update = vi.fn();
  render(
    h(PalettePanel, {
      project,
      controls: { slider: () => null, select: () => null },
      actions: {
        randomize: vi.fn(),
        replace: vi.fn(),
        update,
        beginEdit: vi.fn(),
        endEdit: vi.fn(),
      },
    }),
  );
  const next = () => update.mock.lastCall[2](project.palette);
  return { update, next };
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
});
