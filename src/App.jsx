import React, { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDownToLine, Box, Camera, Check, Dices, Download, Focus, Grid3X3, Maximize2, Minimize2, FolderOpen, Menu, Redo2, Scan, Undo2, X } from 'lucide-react';
import { PRESETS, PALETTES, PRINTERS, SHAPE_GROUPS, BASES, FIELD_TYPES, FOOTPRINTS, SILHOUETTES, colorIndex, dimensions, footprintDimensions, createDefaultProject, reassignColours, usePrinterPreset } from './engine/project';
import StudyArt from './components/StudyArt.jsx';
import SidebarResize from './components/SidebarResize.jsx';
import { FORM_CONTROLS } from './engine/forms.js';
import { readStencil } from './stencil.js';
import { randomizeProject } from './engine/randomize.js';
import { printWarnings } from './engine/geometry';
import { useProject, useStudioWorker, downloadProject, downloadBytes, openProjectFile } from './studio';
const Viewport = lazy(() => import('./Viewport.jsx'));
import { Section, Slider, Select, Toggle } from './components/Controls';
import './styles.css';

const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const fmt = n => Number(n.toFixed(1)).toLocaleString();

const CATEGORIES=[...new Set(PRESETS.map(({category})=>category))];
const PROFILE_CONTROLS={
  strength:['Relief strength',.1,1,.01],twist:['Twist',-60,60,1,'°'],curve:['Profile curve',.25,2.5,.05],
  taper:['Taper',.05,.95,.01],detail:['Profile detail',1,3,1],
  lobes:['Profile repeats',3,12,1],cupDepth:['Cup depth',.1,.85,.01],ridge:['Ridge sharpness',.05,.9,.01],
};
const shapeControls=family=>FORM_CONTROLS[family]??(family==='peak'?[]:family==='coral'?['taper','cupDepth','lobes']:family==='ridge'?['taper','ridge']:['taper']);

export default function App() {
  const { project, update, replace, undo, redo, canUndo, canRedo, beginEdit, endEdit, saveState, recovery, resumeAutosave, validationError, clearValidation } = useProject();
  const { panel, busy, error, retry, job, canExport, exportPart, exportPackage, exportPlates, cancelExport, clearError } = useStudioWorker(project);
  const [selectedId, setSelectedId] = useState(null);
  const [collection,setCollection]=useState('Featured');
  const stencilRequest=useRef(0);
  const [canCapture, setCanCapture] = useState(false);
  const rendererReady = useCallback(()=>setCanCapture(true),[]);
  const rendererUnavailable = useCallback(()=>setCanCapture(false),[]);
  const [cameraMode, setCameraMode] = useState('perspective');
  const [fitToken, setFitToken] = useState(0);
  const [maximized, setMaximized] = useState(false);
  const [dialog, setDialog] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [importError, setImportError] = useState('');
  const viewportRef=useRef(null),fileRef=useRef(null),closeRef=useRef(null),exportRef=useRef(null);
  const inspectRef=useRef(null);
  const dismissSelection=useCallback(()=>{
    setSelectedId(null);
    inspectRef.current?.focus({preventScroll:true});
  },[]);
  useEffect(()=>{
    if(dialog||mobile||(!selectedId&&!maximized))return;
    const exit=event=>{
      if(event.key!=='Escape'||event.defaultPrevented)return;
      if(selectedId)dismissSelection();
      else setMaximized(false);
    };
    window.addEventListener('keydown',exit);
    return()=>window.removeEventListener('keydown',exit);
  },[dialog,mobile,selectedId,maximized,dismissSelection]);
  useEffect(() => { if (!dialog) return; closeRef.current?.focus(); const onKey = e => { if (e.key === 'Escape') { setDialog(false); exportRef.current?.focus(); } if(e.key === 'Tab'){const items=[...document.querySelectorAll('.modal button:not(:disabled), .modal input')];const first=items[0],last=items.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}} }; window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey); }, [dialog]);
  if (!project) return <div className="loading">Loading your studio…</div>;
  const selected = panel?.tiles?.find(tile => tile.id === selectedId) || null;
  const size = dimensions(project);
  const printer = PRINTERS.find(p=>p.id===project.print.preset)?.name??'Custom';
  const [partWidth,partDepth] = footprintDimensions(project.layout);
  const deepest=panel?.tiles.reduce((max,tile)=>Math.max(max,tile.height),0)??project.shape.maxHeight;
  const inPlateBounds=partWidth<=project.print.bedX-2*project.print.margin&&partDepth<=project.print.bedY-2*project.print.margin&&deepest<=project.print.bedZ;
  const randomize=group=>{endEdit();replace(randomizeProject(project,group));if(group==='all'||group==='layout')setSelectedId(null);};
  const warnings = selected ? printWarnings(project, selected) : [];
  const selectedColor=selected&&project.palette.colors[colorIndex(project,selected)];
  const exportWarnings = printWarnings(project, {height:deepest});
  const set = (group, key) => value => update(group, key, value);
  const slider = (group, key, label, min, max, step, unit) => <Slider key={key} label={label} value={project[group][key]} min={min} max={max} step={step} unit={unit} onChange={set(group, key)} beginEdit={beginEdit} endEdit={endEdit} />;
  const select = (group, key, label, options) => <Select label={label} value={project[group][key]} options={options} onChange={set(group, key)} />;
  const toggle = (group, key, label) => <Toggle label={label} checked={project[group][key]} onChange={set(group, key)} />;
  const closeDialog = () => { setDialog(false); exportRef.current?.focus(); };
  const importFile = async e => { const file = e.target.files?.[0]; e.target.value = ''; if (!file) return; stencilRequest.current++; try { const next = await openProjectFile(file); replace(next); setSelectedId(null); setImportError(''); } catch (err) { setImportError(err?.message || 'Could not open project.'); } };
  const importStencil=async event=>{
    const file=event.target.files?.[0];event.target.value='';if(!file)return;
    const revision=++stencilRequest.current;
    try{
      const stencil=await readStencil(file);
      if(stencilRequest.current!==revision)return;
      update(null,'layout',layout=>({...layout,stencil,silhouette:'stencil',stencilInvert:false}));
      setSelectedId(null);setImportError('');
    }catch(error){if(stencilRequest.current===revision)setImportError(error.message);}
  };
  const field=project.field.type,family=project.shape.family,studies=PRESETS.filter(item=>item.category===collection);
  const loadStudy=preset=>{stencilRequest.current++;replace({...structuredClone(preset.project),palette:project.palette,print:project.print,view:project.view});setSelectedId(null);};
  return <div className="app-shell">
    <header className="topbar"><div className="brand"><div className="brand-mark"><Box size={20} strokeWidth={1.5}/></div><div><div className="brand-name">puragami<i>.</i></div><div className="brand-kicker">PLASTIC / ORIGAMI</div></div></div>
      <div className="top-actions"><span className="save-status"><span className="status-dot"/>{saveState}</span><div className="divider"/><button type="button" className="icon-button" aria-label="Undo" title="Undo" onClick={undo} disabled={!canUndo}><Undo2 size={17}/></button><button type="button" className="icon-button" aria-label="Redo" title="Redo" onClick={redo} disabled={!canRedo}><Redo2 size={17}/></button><div className="divider"/><input ref={fileRef} className="sr-only" type="file" accept=".json,application/json" onChange={importFile} aria-label="Open project file"/><button type="button" className="text-button" aria-label="Open" onClick={() => fileRef.current?.click()}><FolderOpen size={16}/> <span>Open</span></button><button type="button" className="text-button" aria-label="Save" onClick={() => downloadProject(project)}><ArrowDownToLine size={16}/> <span>Save</span></button><button type="button" className="primary-button" ref={exportRef} onClick={() => setDialog(true)}><Download size={16}/> Export parts</button><button type="button" className="icon-button mobile-menu" aria-label="Open controls" onClick={() => setMobile(true)}><Menu size={20}/></button></div>
    </header>
    <div className="alerts">{recovery && <div role="alert" className="recovery-alert"><p>{recovery.message}</p>{recovery.hasOriginal && <button type="button" onClick={()=>{try{downloadBytes(JSON.stringify(recovery.raw,null,2),'relief-original-autosave.json','application/json');}catch{setImportError('The original record cannot be encoded as JSON. It remains preserved in local storage.');}}}>Download original autosave</button>}<button type="button" onClick={()=>{if(window.confirm('Replace the existing autosave with this current project? Download the original first if you need to keep it.'))resumeAutosave();}}>Replace saved autosave</button></div>}{validationError && <div role="alert">{validationError}<button type="button" aria-label="Dismiss validation error" onClick={clearValidation}><X size={15}/></button></div>}{importError && <div role="alert">{importError}<button type="button" aria-label="Dismiss import error" onClick={() => setImportError('')}><X size={15}/></button></div>}{error && <div role="alert">{error}<button type="button" onClick={retry}>Retry</button><button type="button" aria-label="Dismiss error" onClick={clearError}><X size={15}/></button></div>}</div>
    <main className="workspace"><aside id="design-sidebar" className={`sidebar ${mobile ? 'is-open' : ''}`} aria-label="Design controls"><div className="sidebar-title"><div><span className="eyebrow">MAKE IT YOURS</span><h1>Design your relief</h1><p>Shape, pattern and colour, all in your hands.</p><button type="button" className="random-design" onClick={()=>randomize('all')}><Dices size={16}/> Randomize design</button></div><button type="button" className="icon-button mobile-close" aria-label="Close controls" onClick={() => setMobile(false)}><X size={19}/></button></div>
      <div className="preset-block">
        <div className="block-heading"><span>STUDY LIBRARY</span><span>{PRESETS.length} ORIGINAL STUDIES</span></div>
        <Select label="Study collection" value={collection} options={CATEGORIES} onChange={setCollection}/>
        <div className="presets">{studies.map(preset=><button type="button" className="preset" key={preset.id} title={preset.description} onClick={()=>loadStudy(preset)}><StudyArt project={preset.project}/><span>{preset.name}</span></button>)}</div>
      </div>
      <Section number="01" title="Layout" onRandomize={()=>randomize('layout')} onReset={()=>replace({...project,layout:createDefaultProject().layout})}>
        {select('layout','footprint','Footprint',FOOTPRINTS)}
        {select('layout','silhouette','Silhouette',SILHOUETTES)}
        {project.layout.silhouette==='stencil'&&<div className="stencil-controls">
          <label className="stencil-label">Load stencil image<input type="file" accept="image/png,image/jpeg,image/webp" onChange={importStencil}/></label>
          {toggle('layout','stencilInvert','Invert stencil')}
          <p className="control-note">Light pixels keep tiles; dark or transparent pixels hide them. Adjust rows and columns for the aspect ratio. Images stay on this device.</p>
        </div>}
        {project.layout.footprint==='pentagon'&&<p className="control-note">Regular pentagons leave space between tiles; they do not tessellate.</p>}
        {slider('layout','rows','Rows',1,100,1)}{slider('layout','columns','Columns',1,100,1)}
        {slider('layout','tileSize','Tile size',5,200,1,'mm')}{slider('layout','gap','Gap',.5,20,.5,'mm')}
        <div className="measurement">{project.layout.silhouette==='full'?'Overall size':'Grid envelope'} <strong>{fmt(size.width)} × {fmt(size.height)} mm</strong></div>
      </Section>
      <Section number="02" title="Shape" onRandomize={()=>randomize('shape')} onReset={()=>replace({...project,shape:createDefaultProject().shape})}>
        <Select label="Shape" value={family} groups={SHAPE_GROUPS} onChange={set('shape','family')}/>
        {select('shape','base','Base profile',BASES)}
        {slider('shape','baseThickness','Base thickness',.2,20,.1,'mm')}
        {project.shape.base!=='straight'&&slider('shape','baseInset','Base inset',.02,.22,.01)}
        {slider('shape','minHeight','Minimum height',1,200,1,'mm')}
        {slider('shape','maxHeight','Maximum height',1,200,1,'mm')}
        {shapeControls(family).map(key=>{
          const [label,...args]=PROFILE_CONTROLS[key];
          return slider('shape',key,family==='coral'&&key==='taper'?'Mouth width':family==='coral'&&key==='lobes'?'Coral lobes':label,...args);
        })}
        {['peak','ridge','taper','coral','cone','mushroom'].includes(family)&&<>{slider('shape','offsetX','Offset X',-.45,.45,.01)}{slider('shape','offsetY','Offset Y',-.45,.45,.01)}</>}
        {slider('shape','rotation','Rotation',0,360,1,'°')}
        {toggle('shape','alternate','Alternate rotation')}
        <p className="control-note">The relief stays inside its footprint. Directional profiles respond to rotation; round profiles may look the same.</p>
      </Section>
      <Section number="03" title="Pattern" onRandomize={()=>randomize('field')} onReset={()=>replace({...project,field:createDefaultProject().field})}>
        {select('field','type','Pattern',FIELD_TYPES)}
        {!['bulge','crater'].includes(field)&&slider('field','frequency','Frequency',.1,12,.1)}
        {['wave','fold'].includes(field)&&slider('field','angle','Angle',0,360,1,'°')}
        {['wave','rings','fold','spiral','ripple'].includes(field)&&slider('field','phase','Phase',0,360,1,'°')}
        {['rings','bulge','crater','spiral','ripple'].includes(field)&&<>{slider('field','centerX','Centre X',0,1,.01)}{slider('field','centerY','Centre Y',0,1,.01)}</>}
        {['rings','bulge','crater','spiral'].includes(field)&&slider('field','radius','Radius',.05,2,.01)}
        {['bulge','fold','crater'].includes(field)&&slider('field','falloff','Falloff',.2,8,.1)}
        {['fold','ripple'].includes(field)&&slider('field','warp',field==='ripple'?'Ripple interference':'Fold bend',0,2,.05)}
        {['spiral','mosaic'].includes(field)&&slider('field','repeat',field==='spiral'?'Spiral arms':'Motif levels',2,8,1)}
        {['noise','mosaic'].includes(field)&&slider('field','seed','Seed',0,4294967295,1)}
        {field==='noise'&&slider('field','octaves','Octaves',1,6,1)}
        {toggle('field','invert','Invert pattern')}
      </Section>
      <Section number="04" title="Palette" onRandomize={()=>randomize('palette')} onReset={()=>replace(reassignColours({...project,palette:createDefaultProject().palette}))}><Select label="Colour by" value={project.palette.mode} options={ [['height','Pattern at assignment'],['position','Column at assignment'],['solid','Solid']] } onChange={mode=>replace(reassignColours(project,mode))}/><p className="control-note">Tile colours are locked while you edit the geometry.</p><button type="button" className="secondary-action" disabled={project.palette.mode==='solid'} onClick={()=>replace(reassignColours(project))}>Reassign from current design</button><div className="palette-label">COLOUR STUDIES</div><div className="palette-list">{PALETTES.map((p, i) => <button type="button" key={`${p.name}-${i}`} className="palette-choice" aria-label={`Use ${p.name} palette`} title={p.name} onClick={() => update('palette','colors',[...p.colors])}>{p.colors.map((color,j) => <span key={j} style={{background:color}}/>)}</button>)}</div><div className="color-inputs">{project.palette.colors.map((color,i) => <label key={i}>Colour {i+1}<input type="color" value={color} onChange={e => { const colors = [...project.palette.colors]; colors[i] = e.target.value; update('palette','colors',colors); }} onFocus={beginEdit} onBlur={endEdit}/></label>)}</div><div className="palette-actions"><button type="button" disabled={project.palette.colors.length>=8} onClick={()=>update('palette','colors',[...project.palette.colors,project.palette.colors.at(-1)])}>Add colour</button><button type="button" disabled={project.palette.colors.length<=1} onClick={()=>update('palette','colors',project.palette.colors.slice(0,-1))}>Remove colour</button></div></Section>
      <Section number="05" title="Print profile" defaultOpen={false} onReset={()=>replace({...project,print:createDefaultProject().print})}>
        <Select label="Printer" value={project.print.preset} options={ [['custom','Custom'],...PRINTERS.map(p=>[p.id,p.name])] } onChange={id=>replace(usePrinterPreset(project,id))}/>
        {slider('print','bedX','Bed width',5,1000,1,'mm')}{slider('print','bedY','Bed depth',5,1000,1,'mm')}{slider('print','bedZ','Build height',5,1000,1,'mm')}
        {slider('print','margin','Plate margin',0,50,.5,'mm')}{slider('print','spacing','Part spacing',.5,30,.5,'mm')}
        {slider('print','minFeature','Minimum feature',.1,5,.1,'mm')}{slider('print','nozzle','Nozzle diameter',.2,1.2,.05,'mm')}
        {toggle('print','engrave','Engrave rear IDs')}
        <p className="control-note">3MF uses the rectangular build volume. Check printer keep-outs and slicing settings in your slicer.</p>
      </Section>
      <Section number="06" title="Scene" onRandomize={()=>randomize('view')} defaultOpen={false} onReset={()=>replace({...project,view:createDefaultProject().view})}>{toggle('view','edges','Show edges')}{toggle('view','wireframe','Show triangle wires')}{slider('view','lightAngle','Light angle',0,360,1,'°')}<label className="background-control">Background <input type="color" value={project.view.background} onChange={e => update('view','background',e.target.value)}/></label></Section>
      <Section number="07" title="Project settings" defaultOpen={false}>
        <label className="project-name-field">Project title
          <input maxLength={80} value={project.title} onChange={event=>update(null,'title',event.target.value)} onFocus={beginEdit} onBlur={endEdit}/>
        </label>
      </Section>
    </aside><SidebarResize/>{mobile && <button type="button" className="mobile-scrim" aria-label="Dismiss controls backdrop" onClick={() => setMobile(false)}/>}
    <div className="stage-column">
      <div className={`canvas ${maximized?'canvas-maximized':''}`}>
        <Suspense fallback={<div className="graphics-fallback">Loading the 3D renderer…</div>}>
          <Viewport ref={viewportRef} onReady={rendererReady} onUnavailable={rendererUnavailable} project={project} panel={panel} onSelect={tile=>setSelectedId(tile?.id??null)} selectedId={selected?.id} cameraMode={cameraMode} fitToken={fitToken}/>
        </Suspense>
        {panel&&size.count===0&&!busy&&<p className="empty-preview" role="status">No tiles match this silhouette. Load a stencil, invert it, or choose a different silhouette.</p>}

        <div className="canvas-hud">
          <div className="canvas-summary" aria-label="Design measurements">
            <span title="Assembly dimensions">{fmt(size.width)} × {fmt(size.height)} mm</span>
            <span title="Maximum depth">{fmt(size.depth)} mm deep</span>
            <span title={size.count>2500?'Large previews and exports may take longer.':'Part count'}>{size.count.toLocaleString()} parts</span>
          </div>
          <div className="stage-status" role="status"><span className={`status-dot ${busy?'is-busy':''}`}/>{error?'Preview paused':busy?'Generating':panel?'Preview ready':'Preparing preview'}</div>
        </div>
        {(cameraMode==='back'||panel?.simplified)&&<div className="canvas-note">
          {cameraMode==='back'&&<span>REAR ASSEMBLY GUIDE</span>}
          {panel?.simplified&&<span>SIMPLIFIED PREVIEW · EXPORTS USE FULL DETAIL</span>}
        </div>}

        {selected&&<aside className="part-overlay" aria-label="Part inspector">
          <div className="part-overlay-header">
            <div><span className="eyebrow">SELECTED PART</span><h3>{selected.id}</h3></div>
            <button type="button" className="icon-button" aria-label="Dismiss part inspector" title="Dismiss part inspector (Esc)" onClick={dismissSelection}><X size={16}/></button>
          </div>
          <p>{fmt(selected.height)} mm high · Row {selected.row+1}, column {selected.column+1}</p>
          <p className="part-engraving">ID {String(selected.row+1).padStart(3,'0')}{String(selected.column+1).padStart(3,'0')}</p>
          <p className="selected-colour"><span style={{background:selectedColor}}/>{selectedColor}</p>
          {warnings.length?<ul className="part-warnings">{warnings.map(w=><li key={w}>{w}</li>)}</ul>:<p className="all-clear"><Check size={13}/> No print warnings</p>}
          <button type="button" className="outline-button" disabled={!!job||!canExport} onClick={()=>exportPart(selected.row,selected.column)}><Download size={14}/> Export selected STL</button>
        </aside>}

        <div className="canvas-tools" aria-label="Camera tools">
          {['perspective','front','back','side'].map(mode=><button type="button" key={mode} aria-pressed={cameraMode===mode} className={cameraMode===mode?'active':''} onClick={()=>setCameraMode(mode)}>{cap(mode)}</button>)}
          <span/>
          <button type="button" aria-label="Wireframe" title="Toggle triangle wires" aria-pressed={project.view.wireframe} className={project.view.wireframe?'active':''} onClick={()=>update('view','wireframe',!project.view.wireframe)}><Grid3X3 size={16}/></button>
          <button type="button" ref={inspectRef} aria-label="Inspect first tile" title="Inspect first tile" disabled={!panel?.tiles.length||!canExport} onClick={()=>setSelectedId(panel.tiles[0].id)}><Scan size={16}/></button>
          <button type="button" aria-label={maximized?'Exit maximized preview':'Maximize preview'} title={maximized?'Exit maximized preview':'Maximize preview'} onClick={()=>setMaximized(!maximized)}>{maximized?<Minimize2 size={16}/>:<Maximize2 size={16}/>}</button>
          <button type="button" aria-label="Fit to view" title="Fit to view" onClick={()=>setFitToken(n=>n+1)}><Focus size={16}/></button>
          <button type="button" aria-label="Download PNG" title="Download PNG" disabled={!canCapture||!canExport||!size.count} onClick={()=>viewportRef.current?.capture()}><Camera size={16}/></button>
        </div>
        <div className="canvas-hint">DRAG TO ORBIT <span>·</span> SCROLL TO ZOOM</div>
      </div>
    </div></main>
    {dialog && <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)closeDialog();}}><div className="modal" role="dialog" aria-modal="true" aria-label="Export parts">
      <button type="button" ref={closeRef} className="icon-button modal-close" aria-label="Close export dialog" onClick={closeDialog}><X size={19}/></button>
      <span className="eyebrow">READY TO MAKE</span><h2>From screen to sculpture<span>.</span></h2>
      <div className="export-summary"><div><span>PARTS</span><strong>{size.count.toLocaleString()}</strong></div><div><span>PRINTER</span><strong>{printer}</strong></div><div><span>BUILD VOLUME</span><strong>{project.print.bedX} × {project.print.bedY} × {project.print.bedZ} mm</strong></div></div>
      <ul><li><strong>Parts ZIP:</strong> individual STL files, project JSON and both assembly maps.</li><li><strong>Printer plates:</strong> packed 3MF files, one per plate, grouped by colour. Select the actual printer and filament in your slicer.</li><li>{project.print.engrave?'Recessed rear IDs and arrows where the base and nozzle allow. The rear map flags any unmarked tiles.':'Rear engraving is off. Label the parts as you remove them.'}</li></ul>
      {!inPlateBounds&&<p className="warning">Packed plates are unavailable: one or more parts exceed the build volume or plate margin. Individual STLs are still available.</p>}
      {exportWarnings.map((w,i)=><p className="warning" key={i}>{w}</p>)}
      {job&&<div className="progress"><div><span>{job.label}</span><strong>{Math.round(job.progress*100)}%</strong></div><progress max="1" value={job.progress}/></div>}
      {error&&<p role="alert" className="warning">{error}</p>}
      <div className="modal-actions"><button type="button" className="outline-button" onClick={closeDialog}>Close</button>{job?<button type="button" className="primary-button" onClick={cancelExport}>Cancel export</button>:<><button type="button" className="outline-button" disabled={!canExport||!size.count} onClick={exportPackage}>Download package</button><button type="button" className="primary-button" disabled={!canExport||!inPlateBounds||!size.count} onClick={exportPlates}><Download size={16}/> Download 3MF plates</button></>}</div>
    </div></div>}
  </div>;
}
