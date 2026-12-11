// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createElement as h } from 'react';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import FirstRunGuide from './FirstRunGuide.jsx';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe('first-run guide', () => {
  it('shows the four workflow steps until dismissed on this device', () => {
    const first = render(h(FirstRunGuide));
    const guide = screen.getByRole('region', { name: 'How Puragami works' });
    expect([...guide.querySelectorAll('li strong')].map((el) => el.textContent)).toEqual([
      'Design',
      'Colour',
      'Export',
      'Assemble',
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Got it' }));
    expect(screen.queryByRole('region', { name: 'How Puragami works' })).toBeNull();
    first.unmount();
    render(h(FirstRunGuide));
    expect(screen.queryByRole('region', { name: 'How Puragami works' })).toBeNull();
  });

  it('the corner close button dismisses too', () => {
    render(h(FirstRunGuide));
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss guide' }));
    expect(localStorage.getItem('puragami.guide.v1')).toBe('dismissed');
  });

  it('still works when storage is unavailable', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw Error('blocked');
      },
      setItem: () => {
        throw Error('blocked');
      },
    });
    render(h(FirstRunGuide));
    fireEvent.click(screen.getByRole('button', { name: 'Got it' }));
    expect(screen.queryByRole('region', { name: 'How Puragami works' })).toBeNull();
  });
});
