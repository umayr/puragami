import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, expect, test, vi } from 'vite-plus/test';
import { AutosaveConflict, database, storedProject } from './storage.js';

beforeEach(() => vi.stubGlobal('indexedDB', new IDBFactory()));
afterEach(() => vi.unstubAllGlobals());

async function putRaw(entries) {
  const db = await database();
  await new Promise((resolve, reject) => {
    const tx = db.transaction('projects', 'readwrite');
    for (const [key, value] of Object.entries(entries)) tx.objectStore('projects').put(value, key);
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error);
  });
  db.close();
}

test('reads an empty database as a missing record at revision zero', async () => {
  await expect(storedProject()).resolves.toEqual({ value: undefined, exists: false, revision: 0 });
});

test('each write stores the project and increments the revision', async () => {
  expect(await storedProject({ title: 'A' }, () => true, 0)).toBe(1);
  expect(await storedProject({ title: 'B' }, () => true, 1)).toBe(2);
  await expect(storedProject()).resolves.toEqual({
    value: { title: 'B' },
    exists: true,
    revision: 2,
  });
});

test('a stale expected revision rejects without overwriting the newer record', async () => {
  await storedProject({ title: 'other tab' }, () => true, 0);
  await expect(storedProject({ title: 'stale' }, () => true, 0)).rejects.toBeInstanceOf(
    AutosaveConflict,
  );
  expect((await storedProject()).value).toEqual({ title: 'other tab' });
});

test('a legacy record without a revision is revision zero and upgrades on write', async () => {
  await putRaw({ autosave: { title: 'legacy' } });
  await expect(storedProject()).resolves.toMatchObject({ exists: true, revision: 0 });
  expect(await storedProject({ title: 'new' }, () => true, 0)).toBe(1);
});

test('skips the write when the caller is no longer current', async () => {
  expect(await storedProject({ title: 'late' }, () => false, 0)).toBeUndefined();
  await expect(storedProject()).resolves.toMatchObject({ exists: false, revision: 0 });
});

test('reports a blocked or unavailable database', async () => {
  vi.stubGlobal('indexedDB', undefined);
  await expect(storedProject()).rejects.toThrow('unavailable');
});
