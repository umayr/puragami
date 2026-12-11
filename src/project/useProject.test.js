// @vitest-environment happy-dom
import { IDBFactory } from 'fake-indexeddb';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vite-plus/test';
import { createDefaultProject } from '../engine/project.js';
import { storedProject } from './storage.js';
import { editsText, useProject } from './useProject.js';

let factory, failOpen;
const titled = (title) => ({ ...createDefaultProject(), title });
const wait = (assertion) => waitFor(assertion, { timeout: 3000 });

beforeEach(() => {
  factory = new IDBFactory();
  failOpen = false;
  // Lets a test make local storage unreadable, then recover, without losing data.
  vi.stubGlobal('indexedDB', {
    open: (...args) => {
      if (failOpen) throw Error('Local storage is unavailable');
      return factory.open(...args);
    },
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

async function rendered() {
  const hook = renderHook(() => useProject());
  await wait(() => expect(hook.result.current.loadingProject).toBe(false));
  return hook;
}

function pressUndo(target, shiftKey = false) {
  target.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'z', metaKey: true, shiftKey, bubbles: true }),
  );
}

test('hydrates the stored project', async () => {
  await storedProject(titled('Stored'), () => true, 0);
  const { result } = await rendered();
  expect(result.current.project.title).toBe('Stored');
  expect(result.current.saveState).toBe('Saved locally');
});

test('autosaves an edit after the debounce', async () => {
  const { result } = await rendered();
  act(() => result.current.update(null, 'title', 'Edited'));
  await wait(() => expect(result.current.saveState).toBe('Saved locally'));
  const record = await storedProject();
  expect(record.value.title).toBe('Edited');
  expect(record.revision).toBe(1);
});

test('pauses autosave when another tab saved a newer revision', async () => {
  await storedProject(titled('Mine'), () => true, 0);
  const { result } = await rendered();
  await storedProject(titled('Other tab'), () => true, 1);
  act(() => result.current.update(null, 'title', 'Mine, edited'));
  await wait(() => expect(result.current.saveState).toBe('Autosave conflict'));
  expect(result.current.recovery.conflict).toBe(true);
  expect((await storedProject()).value.title).toBe('Other tab');
});

test('replacing after an unreadable start learns the stored revision first', async () => {
  await storedProject(titled('Existing'), () => true, 0);
  failOpen = true;
  const { result } = await rendered();
  expect(result.current.saveState).toBe('Local save unavailable');
  act(() => result.current.update(null, 'title', 'Replacement'));
  failOpen = false;
  await act(() => result.current.resumeAutosave());
  await wait(() => expect(result.current.saveState).toBe('Saved locally'));
  expect(result.current.recovery).toBeNull();
  const record = await storedProject();
  expect(record.value.title).toBe('Replacement');
  expect(record.revision).toBe(2);
});

test('keeps autosave paused when storage is still unreadable on replace', async () => {
  failOpen = true;
  const { result } = await rendered();
  await act(() => result.current.resumeAutosave());
  expect(result.current.recovery).not.toBeNull();
  expect(result.current.saveState).toBe('Local save unavailable');
});

test('keyboard undo and redo work from sliders but not text fields', async () => {
  const { result } = await rendered();
  act(() => result.current.update(null, 'title', 'Changed'));
  const slider = Object.assign(document.createElement('input'), { type: 'range' }),
    text = Object.assign(document.createElement('input'), { type: 'text' });
  document.body.append(slider, text);

  act(() => pressUndo(text));
  expect(result.current.project.title).toBe('Changed');
  act(() => pressUndo(slider));
  expect(result.current.project.title).not.toBe('Changed');
  act(() => pressUndo(slider, true));
  expect(result.current.project.title).toBe('Changed');
});

test('identifies text-editing targets', () => {
  const input = (type) => Object.assign(document.createElement('input'), { type });
  expect(editsText(null)).toBe(false);
  expect(editsText(document.body)).toBe(false);
  for (const type of ['text', 'number', 'search']) expect(editsText(input(type))).toBe(true);
  for (const type of ['range', 'checkbox', 'color']) expect(editsText(input(type))).toBe(false);
  expect(editsText(document.createElement('textarea'))).toBe(true);
  expect(editsText(document.createElement('select'))).toBe(true);
  expect(editsText({ isContentEditable: true })).toBe(true);
});

test('preserves an unreadable stored project and blocks autosave until replaced', async () => {
  await storedProject({ schemaVersion: 99, title: 'future' }, () => true, 0);
  const { result } = await rendered();
  expect(result.current.saveState).toBe('Autosave needs recovery');
  expect(result.current.recovery).toMatchObject({ hasOriginal: true, raw: { title: 'future' } });
  act(() => result.current.update(null, 'title', 'Fresh'));
  await new Promise((resolve) => setTimeout(resolve, 600));
  expect((await storedProject()).value.title).toBe('future');
  await act(() => result.current.resumeAutosave());
  await wait(() => expect(result.current.saveState).toBe('Saved locally'));
  expect((await storedProject()).value.title).toBe('Fresh');
});

test('flushes pending edits before switching designs', async () => {
  const beforeSwitch = { current: null };
  const hook = renderHook(() => useProject(null, beforeSwitch));
  await wait(() => expect(hook.result.current.loadingProject).toBe(false));
  act(() => hook.result.current.update(null, 'title', 'Unsaved yet'));
  // The debounce has not fired; switching must save first and report success.
  await act(async () => expect(await beforeSwitch.current()).toBe(true));
  expect((await storedProject()).value.title).toBe('Unsaved yet');
  hook.unmount();
  expect(beforeSwitch.current).toBeNull();
});
