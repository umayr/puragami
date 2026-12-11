import { createContext, useCallback, useContext, useState } from 'react';

// A display preference only: projects, share links and exports stay in millimetres.
export const MM_PER_INCH = 25.4;
const KEY = 'puragami.units';

export const UnitsContext = createContext('mm');
export const useUnits = () => useContext(UnitsContext);

function storedUnits() {
  try {
    return globalThis.localStorage?.getItem(KEY) === 'in' ? 'in' : 'mm';
  } catch {
    return 'mm';
  }
}

export function useUnitPreference() {
  const [units, setUnits] = useState(storedUnits);
  const choose = useCallback((next) => {
    const value = next === 'in' ? 'in' : 'mm';
    setUnits(value);
    try {
      globalThis.localStorage?.setItem(KEY, value);
    } catch {
      // Storage may be unavailable; the choice still applies to this session.
    }
  }, []);
  return [units, choose];
}

const number = (value, digits) =>
  Number(value.toFixed(digits)).toLocaleString(undefined, { maximumFractionDigits: digits });

/** Number only, in the chosen unit (mm to 1 decimal, inches to 2). */
export const formatLengthValue = (mm, units) =>
  units === 'in' ? number(mm / MM_PER_INCH, 2) : number(mm, 1);

/** A length with its unit, e.g. "30 mm" or "1.18 in". */
export const formatLength = (mm, units) => `${formatLengthValue(mm, units)} ${units}`;

/** Width × height with one trailing unit, e.g. "619 × 619 mm". */
export const formatSize = (width, height, units) =>
  `${formatLengthValue(width, units)} × ${formatLengthValue(height, units)} ${units}`;

/** Convert a millimetre control (value, bounds and step) for display in the chosen unit. */
export function lengthControl({ value, min, max, step }, units) {
  if (units !== 'in') return { value, min, max, step, unit: 'mm', toMm: (shown) => shown };
  const round = (v) => Number((v / MM_PER_INCH).toFixed(3));
  // Round bounds inward so typed inches never convert outside the millimetre range.
  const ceil = (v) => Math.ceil((v / MM_PER_INCH) * 1000 - 1e-9) / 1000,
    floor = (v) => Math.floor((v / MM_PER_INCH) * 1000 + 1e-9) / 1000;
  return {
    value: round(value),
    min: ceil(min),
    max: floor(max),
    step: Math.max(0.001, Number((step / MM_PER_INCH).toFixed(3))),
    unit: 'in',
    toMm: (shown) => shown * MM_PER_INCH,
  };
}
