// @vitest-environment happy-dom
import { IDBFactory } from 'fake-indexeddb';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createElement as h } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import FilamentPicker from './FilamentPicker.jsx';

const catalog = vi.hoisted(() => ({ load: null }));
vi.mock('../engine/filaments.js', async (importOriginal) => ({
  ...(await importOriginal()),
  loadFilamentCatalog: () => catalog.load(),
}));

const record = (id, make, name, material, finish, color, identifiers = []) => ({
  id,
  make,
  name,
  material,
  finish,
  colors: [color],
  identifiers,
  diameters: [1.75],
});
const RECORDS = [
  record('sm:1', 'Bambu Lab', 'Jade White', 'PLA', 'matte', '#f2efe9', ['10100']),
  record('sm:2', 'Bambu Lab', 'Terracotta', 'PLA', 'matte', '#b8613f'),
  record('sm:3', 'Prusament', 'Galaxy Black', 'PETG', 'glitter', '#22252a'),
];
const INFO = { swatches: 3, brands: 2, source: 'SpoolmanDB-Community', license: 'MIT' };
const palette = (extra = {}) => ({ colors: ['#f2efe9', '#b8613f'], spools: [], ...extra });

beforeEach(() => {
  vi.stubGlobal('indexedDB', new IDBFactory());
  catalog.load = () => Promise.resolve({ info: INFO, records: RECORDS });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

const select = (label, value) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe('filament picker', () => {
  it('filters the catalog, suggests matches and applies them with spool ids', async () => {
    const onApply = vi.fn();
    render(h(FilamentPicker, { palette: palette(), onApply }));
    expect(
      await screen.findByText(/3 nominal swatches from 2 makes, via SpoolmanDB-Community/),
    ).toBeTruthy();
    expect(screen.getByText('3 results')).toBeTruthy();
    select('Make', 'Bambu Lab');
    expect(screen.getByText('2 results')).toBeTruthy();
    select('Material', 'PLA');
    select('Finish', 'matte');
    fireEvent.change(screen.getByLabelText('Search filaments'), { target: { value: '10100' } });
    expect(screen.getByText('1 results')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Search filaments'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Suggest palette' }));
    const list = screen.getByRole('list', { name: 'Suggested filaments' });
    expect(within(list).getByText('Bambu Lab · Jade White')).toBeTruthy();
    expect(within(list).getByText('Bambu Lab · Terracotta')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Apply suggested colours' }));
    expect(onApply).toHaveBeenCalledWith(['#f2efe9', '#b8613f'], ['sm:1', 'sm:2']);
    // Changing the target hides stale suggestions.
    select('Palette target', 'Warm reef');
    expect(screen.queryByRole('list', { name: 'Suggested filaments' })).toBeNull();
  });

  it('lists filaments already assigned to the palette', async () => {
    render(h(FilamentPicker, { palette: palette({ spools: ['sm:1', null] }), onApply: vi.fn() }));
    const assigned = await screen.findByRole('list', { name: 'Assigned filaments' });
    expect(within(assigned).getByText('Bambu Lab · Jade White')).toBeTruthy();
    expect(within(assigned).getByText('10100')).toBeTruthy();
  });

  it('explains a failed catalog load and keeps personal spools available', async () => {
    catalog.load = () => Promise.reject(Error('The bundled filament catalog could not be loaded.'));
    render(h(FilamentPicker, { palette: palette(), onApply: vi.fn() }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/You can still use My spools/);
    select('Filament source', 'own');
    expect(await screen.findByText('Manage my spools (0)')).toBeTruthy();
  });

  it('saves, lists and removes personal spools', async () => {
    render(h(FilamentPicker, { palette: palette(), onApply: vi.fn() }));
    select('Filament source', 'own');
    await screen.findByText('Manage my spools (0)');
    fireEvent.change(screen.getByLabelText('Spool make'), { target: { value: 'Local' } });
    fireEvent.change(screen.getByLabelText('Spool colour name'), {
      target: { value: 'Sea glass' },
    });
    fireEvent.change(screen.getByLabelText('Spool swatch'), { target: { value: '#4eb3ae' } });
    await act(async () => {
      fireEvent.submit(screen.getByRole('button', { name: 'Save spool locally' }).closest('form'));
    });
    const mine = await screen.findByRole('list', { name: 'My spools' });
    await waitFor(() => expect(within(mine).getByText('Local · Sea glass')).toBeTruthy());
    expect(screen.getByLabelText('Spool make').value).toBe('');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Remove Local · Sea glass' }));
    });
    await waitFor(() => expect(screen.getByText('Manage my spools (0)')).toBeTruthy());
  });

  it('reports an invalid spool and only resets an unreadable list after confirming', async () => {
    localStorage.setItem('puragami.own-filaments.v1', '{broken');
    const confirm = vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true);
    vi.stubGlobal('confirm', confirm);
    render(h(FilamentPicker, { palette: palette(), onApply: vi.fn() }));
    select('Filament source', 'own');
    expect(await screen.findByText(/could not be read. It has not been replaced/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Save spool locally' }).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Reset saved spool list' }));
    expect(screen.getByText(/could not be read/)).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Reset saved spool list' }));
    });
    await waitFor(() => expect(screen.queryByText(/could not be read/)).toBeNull());
    // A swatch without a valid hex is rejected with a message.
    fireEvent.change(screen.getByLabelText('Spool make'), { target: { value: 'X' } });
    fireEvent.change(screen.getByLabelText('Spool colour name'), { target: { value: 'Y' } });
    fireEvent.change(screen.getByLabelText('Spool material'), { target: { value: '' } });
    await act(async () => {
      fireEvent.submit(screen.getByRole('button', { name: 'Save spool locally' }).closest('form'));
    });
    expect((await screen.findByRole('alert')).textContent).toMatch(/Fill in the make/);
  });
});
