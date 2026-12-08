import { afterEach, expect, test, vi } from 'vite-plus/test';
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
