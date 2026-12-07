import React, { useMemo, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import { colorIndex, footprintDimensions } from '../engine/project.js';
import { MAX_TEMPLATE_BYTES, readNativeTemplate } from '../export/nativeTemplate.js';
import { PLATE_GROUPS, packPlates, validateFilaments } from '../export/packing.js';
import { Select } from './Controls.jsx';

const formats=[['portable','Portable 3MF · geometry only'],['bambu','Bambu Studio project · native'],['prusa','PrusaSlicer project · native']];

export default function PlateExport({project,panel,ready,onExport}){
  const [format,setFormat]=useState('portable');
  const [group,setGroup]=useState('color');
  const [heightBand,setBand]=useState('10');
  const [reserve,setReserve]=useState('0');
  const [source,setSource]=useState(null);
  const [fileError,setFileError]=useState('');
  const [filaments,setFilaments]=useState({});
  const [plateNumber,selectPlate]=useState(1);
  const generation=useRef(0);
  const native=format!=='portable',template=source?.template;
  const print=template?{...project.print,...template.bed}:project.print;
  const parts=useMemo(()=>{
    if(!panel)return [];
    const [w,d]=footprintDimensions(project.layout);
    return panel.tiles.map(tile=>({id:tile.id,row:tile.row,paletteIndex:colorIndex(project,tile),dimensions:[w,d,tile.height]}));
  },[panel,project]);
  const plan=useMemo(()=>{
    if(!ready||!parts.length||(native&&!template))return {plates:[],error:''};
    try{return {plates:packPlates(print,parts,{group,reserve:Number(reserve),heightBand:group==='height'?Number(heightBand):10}),error:''};}
    catch(error){return {plates:[],error:error.message};}
  },[ready,parts,native,template,project.print,group,reserve,heightBand]);
  const used=[...new Set(parts.map(p=>p.paletteIndex))].sort((a,b)=>a-b);
  let mappingError='';
  if(template)try{validateFilaments(parts,template,filaments,group);}catch(error){mappingError=error.message;}
  const selected=plan.plates.find(p=>p.index===plateNumber)??plan.plates[0];
  const data=useMemo(()=>new Map(parts.map(p=>[p.id,p])),[parts]);
  const shapePaths=useMemo(()=>{
    if(!selected)return [];
    const paths=new Map();
    for(const part of selected.parts){
      const tile=data.get(part.id);if(!tile)continue;
      const [w,h]=tile.dimensions,key=tile.paletteIndex;
      const outline=`M${part.x} ${print.bedY-part.y-h}h${w}v${h}h${-w}Z`;
      paths.set(key,(paths.get(key)??'')+outline);
    }
    return [...paths];
  },[selected,data,print.bedY]);
  const chooseFormat=mode=>{generation.current++;setSource(null);setFilaments({});setFileError('');setFormat(mode);selectPlate(1);};
  const openTemplate=async event=>{
    const file=event.target.files?.[0];event.target.value='';if(!file)return;
    const revision=++generation.current;setSource(null);setFilaments({});setFileError('');
    try{
      if(file.size>MAX_TEMPLATE_BYTES)throw Error('Choose a small, unsliced native project under 16 MiB.');
      const bytes=new Uint8Array(await file.arrayBuffer()),template=readNativeTemplate(bytes,format);
      if(revision===generation.current){setSource({template,bytes});selectPlate(1);}
    }catch(error){if(revision===generation.current)setFileError(error.message);}
  };
  const download=plateIndex=>onExport({format,group,heightBand:group==='height'?Number(heightBand):10,reserve:Number(reserve),filaments,templateBytes:source?.bytes,plateIndex});
  const disabled=!ready||!selected||!!mappingError||!!plan.error;
  return <section className="plate-export" aria-label="Printer plate export">
    <Select label="Plate format" options={formats} value={format} onChange={chooseFormat}/>
    {native?<div className="template-source">
      <label>Load native template<input type="file" accept=".3mf" onChange={openTemplate}/></label>
      <p>Use <strong>Save Project As</strong> in {format==='bambu'?'Bambu Studio':'PrusaSlicer'} with your real printer, nozzle and filaments selected. Use a trusted, unsliced project. Only print settings are reused; the template stays here.</p>
      {template&&<p className="template-detected">{template.printer} · {template.bed.bedX} × {template.bed.bedY} × {template.bed.bedZ} mm · {template.slots.length} configured filament slot{template.slots.length!==1?'s':''}</p>}
      {fileError&&<p className="warning" role="alert">{fileError}</p>}
    </div>:<p className="plate-help">Portable files contain geometry and placements only. Some Bambu Studio versions warn about missing project settings; that does not indicate a broken mesh.</p>}
    <Select label="Group plates" options={PLATE_GROUPS} value={group} onChange={value=>{setGroup(value);selectPlate(1);}}/>
    {group==='height'&&<label className="plate-number-field">Height band (mm)<input type="number" min="1" max="200" step="1" value={heightBand} onChange={event=>{setBand(event.target.value);selectPlate(1);}}/></label>}
    <label className="plate-number-field">Reserve right edge (mm)<input type="number" min="0" max="500" step="1" value={reserve} onChange={event=>{setReserve(event.target.value);selectPlate(1);}}/></label>
    {group!=='color'&&<p className="plate-help">Plates can mix colours. Confirm slots and leave room for a prime or wipe tower, supports and brims in the slicer. This does not detect or control an AMS, MMU or tool changer.</p>}
    {template&&used.length>0&&<div className="filament-mapping" aria-label="Colour to filament slots">
      <p>{group==='color'?'By colour defaults to filament 1. Swap the corresponding spool between plates, or pick a configured slot.':'Assign each used colour to a distinct configured slot before exporting.'}</p>
      {used.map(index=><label key={index}><span className="plate-swatch" style={{background:project.palette.colors[index]}}/>Colour {index+1}<select aria-label={`Filament slot for colour ${index+1}`} value={filaments[index]??(group==='color'||used.length===1?'1':'')} onChange={event=>setFilaments(current=>({...current,[index]:event.target.value}))}>
        <option value="" disabled>Choose slot</option>{template.slots.map(slot=><option key={slot.number} value={slot.number}>{slot.number} · {slot.name}{slot.color?` · ${slot.color}`:''}</option>)}
      </select></label>)}
    </div>}
    {plan.error&&<p className="warning" role="alert">{plan.error}</p>}
    {mappingError&&<p className="warning">{mappingError}</p>}
    {selected&&<div className="plate-preview">
      {plan.plates.length<=150?<Select label="Preview plate" value={selected.index} options={plan.plates.map(p=>[p.index,`${p.index} · ${p.label} · ${p.parts.length} parts`])} onChange={selectPlate}/>:<label className="plate-number-field">Preview plate<input type="number" min="1" max={plan.plates.length} value={plateNumber} onChange={event=>selectPlate(Number(event.target.value))}/></label>}
      <svg viewBox={`0 0 ${print.bedX} ${print.bedY}`} role="img" aria-label={`Packed plate ${selected.index}, ${selected.parts.length} parts`}>
        <rect width={print.bedX} height={print.bedY} fill="#eae4db"/>
        {Number(reserve)>0&&<rect x={print.bedX-project.print.margin-Number(reserve)} width={Number(reserve)} height={print.bedY} fill="#d0b9ac"/>}
        {print.keepOuts?.map((o,i)=><rect key={i} x={o.x} y={print.bedY-o.y-o.h} width={o.w} height={o.h} fill="#c6a18f"/>)}
        {shapePaths.map(([index,path])=><path key={index} d={path} fill={project.palette.colors[index]} stroke="#312320" strokeWidth=".35"/>)}
      </svg>
      <p>{plan.plates.length} plate{plan.plates.length!==1?'s':''} · footprint bounds shown · lower-left origin</p>
    </div>}
    <div className="plate-downloads">
      <button type="button" className="outline-button" disabled={disabled} onClick={()=>download(selected.index)}>Download this plate</button>
      <button type="button" className="primary-button" disabled={disabled} onClick={()=>download(undefined)}><Download size={16}/> Download 3MF plates</button>
    </div>
  </section>;
}
