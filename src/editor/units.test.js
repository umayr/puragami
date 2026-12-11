// @vitest-environment happy-dom
import { act, cleanup, render, renderHook, screen, fireEvent } from '@testing-library/react';
import { createElement as h } from 'react';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import { Slider } from '../components/Controls.jsx';
import {
  formatLength,
  formatSize,
  lengthControl,
  MM_PER_INCH,
  UnitsContext,
  useUnitPreference,
} from './units.js';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe('display units', () => {
  it('formats millimetres and inches', () => {
    expect(formatLength(30, 'mm')).toBe('30 mm');
    expect(formatLength(30, 'in')).toBe('1.18 in');
    expect(formatSize(619, 619, 'mm')).toBe('619 × 619 mm');
    expect(formatSize(619, 619, 'in')).toBe('24.37 × 24.37 in');
    expect(formatLength(12.345, 'mm')).toBe('12.3 mm');
  });

  it('rounds converted bounds inward so typed inches stay within the mm range', () => {
    const c = lengthControl({ value: 30, min: 1, max: 200, step: 1 }, 'in');
    expect(c).toMatchObject({ unit: 'in', value: 1.181, step: 0.039 });
    expect(c.toMm(c.min)).toBeGreaterThanOrEqual(1);
    expect(c.toMm(c.max)).toBeLessThanOrEqual(200);
    expect(c.toMm(1.25)).toBeCloseTo(31.75, 10);
    expect(lengthControl({ value: 30, min: 1, max: 200, step: 1 }, 'mm')).toMatchObject({
      unit: 'mm',
      value: 30,
    });
  });

  it('remembers the preference and ignores unknown values', () => {
    const { result, unmount } = renderHook(() => useUnitPreference());
    expect(result.current[0]).toBe('mm');
    act(() => result.current[1]('in'));
    expect(result.current[0]).toBe('in');
    unmount();
    expect(renderHook(() => useUnitPreference()).result.current[0]).toBe('in');
    localStorage.setItem('puragami.units', 'furlongs');
    expect(renderHook(() => useUnitPreference()).result.current[0]).toBe('mm');
  });

  it('shows a length slider in inches and stores millimetres', () => {
    const onChange = vi.fn();
    render(
      h(
        UnitsContext.Provider,
        { value: 'in' },
        h(Slider, {
          label: 'Tile size',
          value: 30,
          min: 5,
          max: 200,
          unit: 'mm',
          length: true,
          onChange,
        }),
        h(Slider, {
          label: 'Bed width',
          value: 220,
          min: 5,
          max: 1000,
          unit: 'mm',
          onChange: vi.fn(),
        }),
      ),
    );
    const tile = screen.getByLabelText('Tile size value');
    expect(tile.value).toBe('1.181');
    expect(screen.getByText('in')).toBeTruthy();
    // Non-length (printer) controls stay in mm.
    expect(screen.getByLabelText('Bed width value').value).toBe('220');
    fireEvent.focus(tile);
    fireEvent.change(tile, { target: { value: '2' } });
    expect(onChange).toHaveBeenLastCalledWith(2 * MM_PER_INCH);
    // Leaving an unedited field keeps the exact stored millimetres.
    onChange.mockClear();
    fireEvent.change(tile, { target: { value: '1.181' } });
    fireEvent.blur(tile);
    expect(onChange).toHaveBeenLastCalledWith(30);
  });
});
