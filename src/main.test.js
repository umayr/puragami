// @vitest-environment happy-dom
import { act, screen, waitFor } from '@testing-library/react';
import { createElement as h, useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import { createDefaultProject } from './engine/project.js';
import { encodeDesignHash } from './share.js';

// A stand-in App that shows which design is open and controls the unsaved-edits guard.
const app = vi.hoisted(() => ({ saved: true, mounts: 0 }));
vi.mock('./App.jsx', () => ({
  default: function FakeApp({ initialProject, linkError, beforeSwitchRef }) {
    useEffect(() => {
      app.mounts++;
      beforeSwitchRef.current = async () => app.saved;
    }, [beforeSwitchRef]);
    return h(
      'p',
      { 'data-testid': 'app' },
      `${initialProject?.title ?? 'local'}|${linkError ?? ''}`,
    );
  },
}));

const hashFor = (title) => encodeDesignHash({ ...createDefaultProject(), title });
const shown = () => screen.getByTestId('app').textContent;
async function navigate(hash) {
  await act(async () => {
    // happy-dom fires hashchange when the fragment changes.
    location.hash = hash;
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

beforeEach(() => {
  vi.resetModules();
  document.body.innerHTML = '<div id="root"></div>';
  history.replaceState(null, '', '/');
  app.saved = true;
});
afterEach(() => vi.unstubAllGlobals());

describe('editor entry', () => {
  // main.jsx mounts once on import, so one test walks through the navigation cases.
  it('switches between local and shared designs and guards unsaved edits', async () => {
    await act(() => import('./main.jsx'));
    await waitFor(() => expect(shown()).toBe('local|'));
    await navigate(hashFor('Shared A'));
    await waitFor(() => expect(shown()).toBe('Shared A|'));
    await navigate('#design=v1.!!!');
    await waitFor(() => expect(shown()).toMatch(/^local\|.*invalid/i));
    await navigate(hashFor('Shared A'));
    await waitFor(() => expect(shown()).toBe('Shared A|'));

    app.saved = false;
    const confirm = vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true);
    vi.stubGlobal('confirm', confirm);
    const go = vi.spyOn(history, 'go').mockImplementation(() => {});
    await navigate(hashFor('Shared B'));
    expect(confirm).toHaveBeenCalledWith('Leave this design and discard unsaved edits?');
    expect(shown()).toBe('Shared A|');
    // Cancelling steps back through history, or restores the fragment for a replacement.
    expect(go.mock.calls.length > 0 || location.hash === hashFor('Shared A')).toBe(true);
    await navigate(hashFor('Shared C'));
    await waitFor(() => expect(shown()).toBe('Shared C|'));
    expect(confirm).toHaveBeenCalledTimes(2);
  });
});
