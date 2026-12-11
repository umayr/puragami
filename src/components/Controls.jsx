import styles from '../editor/Editor.module.css';
import { createContext, useContext, useId, useState } from 'react';
import { Dices } from 'lucide-react';
import { lengthControl, useUnits } from '../editor/units.js';

// Inside a SectionGroup only one section is open at a time, keeping the sidebar short.
const SectionGroupContext = createContext(null);

export function SectionGroup({ initial, children }) {
  const [openTitle, setOpenTitle] = useState(initial);
  return (
    <SectionGroupContext.Provider value={{ openTitle, setOpenTitle }}>
      {children}
    </SectionGroupContext.Provider>
  );
}

export function Section({ title, children, defaultOpen = true, onReset, onRandomize }) {
  const group = useContext(SectionGroupContext);
  const [ownOpen, setOwnOpen] = useState(defaultOpen);
  const open = group ? group.openTitle === title : ownOpen;
  const toggle = (next) => {
    if (!group) return setOwnOpen(next);
    if (next) group.setOpenTitle(title);
    else if (group.openTitle === title) group.setOpenTitle(null);
  };
  return (
    <details
      className={styles.section}
      open={open}
      onToggle={(event) => toggle(event.currentTarget.open)}
    >
      <summary>
        <span>{title}</span>
        {onRandomize && (
          <button
            type="button"
            className={styles.categoryDice}
            aria-label={`Randomize ${title.toLowerCase()}`}
            title={`Randomize ${title.toLowerCase()}`}
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              onRandomize();
            }}
          >
            <Dices size={14} />
          </button>
        )}
        {onReset && (
          <button
            type="button"
            className={styles.resetButton}
            aria-label={`Reset ${title.toLowerCase()}`}
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              onReset();
            }}
          >
            Reset
          </button>
        )}
        <span className={styles.sectionPlus} aria-hidden="true">
          +
        </span>
      </summary>
      <div className={styles.sectionBody}>{children}</div>
    </details>
  );
}
export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  unit,
  length = false,
  onChange,
  beginEdit,
  endEdit,
}) {
  const id = useId();
  const units = useUnits();
  const [draft, setDraft] = useState(null);
  // Length controls show inches when chosen; the range input and project stay in mm.
  const shown = length
    ? lengthControl({ value, min, max, step }, units)
    : { value, min, max, step, unit, toMm: (v) => v };
  const commit = (event) => {
    const raw = event.currentTarget.value;
    if (raw.trim() === '' || !Number.isFinite(Number(raw))) onChange(NaN);
    // Leaving an unedited field must not round-trip the stored millimetres.
    else if (raw === String(shown.value)) onChange(value);
    else onChange(shown.toMm(Number(raw)));
    setDraft(null);
    endEdit?.();
  };
  return (
    <div className={styles.control}>
      <div className={styles.controlHeading}>
        <label htmlFor={id}>{label}</label>
        <span className={styles.numberWrap}>
          <input
            aria-label={`${label} value`}
            type="number"
            min={shown.min}
            max={shown.max}
            step={shown.step}
            value={draft ?? String(shown.value)}
            onChange={(event) => {
              const raw = event.target.value;
              setDraft(raw);
              if (
                raw !== '' &&
                Number.isFinite(Number(raw)) &&
                Number(raw) >= shown.min &&
                Number(raw) <= shown.max
              )
                onChange(shown.toMm(Number(raw)));
            }}
            onFocus={() => {
              setDraft(String(shown.value));
              beginEdit?.();
            }}
            onBlur={commit}
            onKeyDown={(event) => {
              if (event.key === 'Enter') event.currentTarget.blur();
            }}
          />
          {shown.unit && <span>{shown.unit}</span>}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        onPointerDown={beginEdit}
        onPointerUp={endEdit}
        onPointerCancel={endEdit}
        onKeyDown={beginEdit}
        onKeyUp={endEdit}
        onBlur={endEdit}
      />
    </div>
  );
}
export function Select({ label, value, options, groups, onChange }) {
  const id = useId();
  const option = (item) => {
    const [v, text] = Array.isArray(item) ? item : [item, item];
    return (
      <option key={v} value={v}>
        {text}
      </option>
    );
  };
  return (
    <div className={styles.selectControl}>
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        value={value}
        onChange={(event) =>
          onChange(typeof value === 'number' ? Number(event.target.value) : event.target.value)
        }
      >
        {groups
          ? groups.map(([group, items]) => (
              <optgroup key={group} label={group}>
                {items.map(option)}
              </optgroup>
            ))
          : options.map(option)}
      </select>
    </div>
  );
}
export function Toggle({ label, checked, onChange }) {
  const id = useId();
  return (
    <div className={styles.toggleControl}>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
    </div>
  );
}
