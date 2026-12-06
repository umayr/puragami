import React, { useId, useState } from 'react';

export function Section({ number, title, children, defaultOpen = true }) {
  const [open, setOpen] = useState(defaultOpen);
  return <details className="section" open={open} onToggle={event => setOpen(event.currentTarget.open)}><summary><span className="section-number">{number}</span><span>{title}</span><span className="section-plus" aria-hidden="true">+</span></summary><div className="section-body">{children}</div></details>;
}
export function Slider({ label, value, min, max, step = 1, unit, onChange, beginEdit, endEdit }) {
  const id = useId();
  const change = e => { if (e.target.value !== '') onChange(Number(e.target.value)); };
  return <div className="control"><div className="control-heading"><label htmlFor={id}>{label}</label><span className="number-wrap"><input aria-label={`${label} value`} type="number" min={min} max={max} step={step} value={value} onChange={change} onFocus={beginEdit} onBlur={endEdit} />{unit && <span>{unit}</span>}</span></div><input id={id} type="range" min={min} max={max} step={step} value={value} onChange={change} onPointerDown={beginEdit} onPointerUp={endEdit} onPointerCancel={endEdit} onKeyDown={beginEdit} onKeyUp={endEdit} onBlur={endEdit} /></div>;
}
export function Select({ label, value, options, onChange }) {
  const id = useId();
  return <div className="select-control"><label htmlFor={id}>{label}</label><select id={id} value={value} onChange={e => onChange(typeof value === 'number' ? Number(e.target.value) : e.target.value)}>{options.map(option => { const [v, text] = Array.isArray(option) ? option : [option, option]; return <option key={v} value={v}>{text}</option>; })}</select></div>;
}
export function Toggle({ label, checked, onChange }) {
  const id = useId();
  return <div className="toggle-control"><label htmlFor={id}>{label}</label><input id={id} type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} /></div>;
}
