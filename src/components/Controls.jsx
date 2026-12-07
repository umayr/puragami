import React, { useEffect, useId, useState } from 'react';
import { Dices } from 'lucide-react';

export function Section({number,title,children,defaultOpen=true,onReset,onRandomize}) {
  const [open,setOpen]=useState(defaultOpen);
  return <details className="section" open={open} onToggle={event=>setOpen(event.currentTarget.open)}><summary><span className="section-number">{number}</span><span>{title}</span>{onRandomize&&<button type="button" className="category-dice" aria-label={`Randomize ${title.toLowerCase()}`} title={`Randomize ${title.toLowerCase()}`} onClick={event=>{event.preventDefault();event.stopPropagation();onRandomize();}}><Dices size={14}/></button>}{onReset&&<button type="button" className="reset-button" aria-label={`Reset ${title.toLowerCase()}`} onClick={event=>{event.preventDefault();event.stopPropagation();onReset();}}>Reset</button>}<span className="section-plus" aria-hidden="true">+</span></summary><div className="section-body">{children}</div></details>;
}
export function Slider({label,value,min,max,step=1,unit,onChange,beginEdit,endEdit}) {
  const id=useId(),[draft,setDraft]=useState(String(value)),[editing,setEditing]=useState(false);
  useEffect(()=>{if(!editing)setDraft(String(value));},[value,editing]);
  const commit=event=>{
    const raw=event.currentTarget.value;
    if(raw.trim()===''||!Number.isFinite(Number(raw)))onChange(NaN);
    else onChange(Number(raw));
    setEditing(false);setDraft(String(value));endEdit?.();
  };
  return <div className="control"><div className="control-heading"><label htmlFor={id}>{label}</label><span className="number-wrap"><input aria-label={`${label} value`} type="number" min={min} max={max} step={step} value={draft}
    onChange={event=>{const raw=event.target.value;setDraft(raw);if(raw!==''&&Number.isFinite(Number(raw))&&Number(raw)>=min&&Number(raw)<=max)onChange(Number(raw));}}
    onFocus={()=>{setEditing(true);beginEdit?.();}} onBlur={commit} onKeyDown={event=>{if(event.key==='Enter')event.currentTarget.blur();}}/>{unit&&<span>{unit}</span>}</span></div><input id={id} type="range" min={min} max={max} step={step} value={value} onChange={event=>onChange(Number(event.target.value))} onPointerDown={beginEdit} onPointerUp={endEdit} onPointerCancel={endEdit} onKeyDown={beginEdit} onKeyUp={endEdit} onBlur={endEdit}/></div>;
}
export function Select({label,value,options,groups,onChange}) {
  const id=useId();
  const option=item=>{const [v,text]=Array.isArray(item)?item:[item,item];return <option key={v} value={v}>{text}</option>;};
  return <div className="select-control"><label htmlFor={id}>{label}</label><select id={id} value={value} onChange={event=>onChange(typeof value==='number'?Number(event.target.value):event.target.value)}>{groups?groups.map(([group,items])=><optgroup key={group} label={group}>{items.map(option)}</optgroup>):options.map(option)}</select></div>;
}
export function Toggle({label,checked,onChange}) {
  const id=useId();return <div className="toggle-control"><label htmlFor={id}>{label}</label><input id={id} type="checkbox" checked={checked} onChange={event=>onChange(event.target.checked)}/></div>;
}
