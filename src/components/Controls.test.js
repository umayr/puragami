// @vitest-environment happy-dom
import { act, cleanup, render, screen } from '@testing-library/react';
import { createElement as h } from 'react';
import { afterEach, describe, expect, it } from 'vite-plus/test';
import { Section, SectionGroup } from './Controls.jsx';

afterEach(cleanup);

const details = (title) => screen.getByText(title, { selector: 'summary span' }).closest('details');
// Simulate the browser toggling a <details> element (as a summary click does).
const toggle = (title, open) =>
  act(() => {
    const el = details(title);
    el.open = open;
    el.dispatchEvent(new Event('toggle'));
  });

describe('sidebar sections', () => {
  it('keeps one section open at a time inside a group', () => {
    render(
      h(
        SectionGroup,
        { initial: 'Layout' },
        h(Section, { title: 'Layout' }, 'layout body'),
        h(Section, { title: 'Shape' }, 'shape body'),
        h(Section, { title: 'Palette', defaultOpen: true }, 'palette body'),
      ),
    );
    const open = () => ['Layout', 'Shape', 'Palette'].filter((t) => details(t).open);
    expect(open()).toEqual(['Layout']);
    toggle('Shape', true);
    expect(open()).toEqual(['Shape']);
    toggle('Palette', true);
    expect(open()).toEqual(['Palette']);
    toggle('Palette', false);
    expect(open()).toEqual([]);
  });

  it('sections outside a group keep their own open state', () => {
    render(
      h(
        'div',
        null,
        h(Section, { title: 'A' }, 'a'),
        h(Section, { title: 'B', defaultOpen: false }, 'b'),
      ),
    );
    expect([details('A').open, details('B').open]).toEqual([true, false]);
    toggle('B', true);
    expect([details('A').open, details('B').open]).toEqual([true, true]);
  });
});
