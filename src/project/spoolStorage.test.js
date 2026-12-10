import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vite-plus/test';
import { personalSpool } from '../engine/filaments.js';
import { storedSpools } from './spoolStorage.js';

// A failed database open must not trigger a fallback write to the legacy copy.
afterEach(() => vi.unstubAllGlobals());
test.each(['unavailable', 'blocked', 'error', 'request error'])(
  'refuses a spool reset when IndexedDB is %s',
  async (reason) => {
    const request = {};
    vi.stubGlobal('indexedDB', reason === 'unavailable' ? undefined : { open: () => request });
    const legacy = { getItem: vi.fn(), setItem: vi.fn() };
    vi.stubGlobal('localStorage', legacy);
    const reset = storedSpools({ reset: true });
    if (reason === 'blocked') request.onblocked();
    if (reason === 'request error') request.error = Error('Quota exceeded');
    if (reason.endsWith('error')) request.onerror();
    await expect(reset).rejects.toThrow(
      reason === 'request error'
        ? 'Quota exceeded'
        : reason === 'blocked'
          ? 'blocked'
          : 'unavailable',
    );
    expect(legacy.getItem).not.toHaveBeenCalled();
    expect(legacy.setItem).not.toHaveBeenCalled();
  },
);

describe('with IndexedDB', () => {
  const spool = (id, name) =>
    personalSpool({ make: 'Local', name, material: 'PLA', color: '#4eb3ae' }, id);
  const a = spool('own:0000000000000001', 'Teal'),
    b = spool('own:0000000000000002', 'Sea');
  let legacy;
  beforeEach(() => {
    vi.stubGlobal('indexedDB', new IDBFactory());
    legacy = { getItem: vi.fn(() => null), setItem: vi.fn() };
    vi.stubGlobal('localStorage', legacy);
  });

  test('starts empty, then adds and removes entries', async () => {
    expect(await storedSpools()).toEqual([]);
    await storedSpools({ add: a });
    expect(await storedSpools({ add: b })).toEqual([a, b]);
    expect(await storedSpools({ remove: a.id })).toEqual([b]);
    expect(await storedSpools()).toEqual([b]);
  });

  test('migrates the legacy localStorage list on first write and keeps it as a backup', async () => {
    legacy.getItem.mockReturnValue(JSON.stringify([a]));
    expect(await storedSpools()).toEqual([a]);
    expect(await storedSpools({ add: b })).toEqual([a, b]);
    legacy.getItem.mockReturnValue('[]');
    expect(await storedSpools()).toEqual([a, b]);
    expect(legacy.setItem).not.toHaveBeenCalled();
  });

  test('an unreadable list blocks edits but can be reset explicitly', async () => {
    legacy.getItem.mockReturnValue('{not json');
    await expect(storedSpools({ add: a })).rejects.toThrow();
    expect(await storedSpools({ reset: true })).toEqual([]);
    expect(await storedSpools({ add: a })).toEqual([a]);
  });
});
