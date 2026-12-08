import React, { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDownToLine, Box, Camera, Check, Dices, Download, Focus, Grid3X3, Maximize2, Minimize2, FolderOpen, Link2, Images, Menu, Redo2, Scan, Undo2, X } from 'lucide-react';
import { PRESETS, PALETTES, PRINTERS, SHAPE_GROUPS, BASES, FIELD_TYPES, FOOTPRINTS, SILHOUETTES, minimumGap, colorIndex, dimensions, createDefaultProject, reassignColours, usePrinterPreset } from './engine/project';
import StudyArt from './components/StudyArt.jsx';
import SidebarResize from './components/SidebarResize.jsx';
import ShareDialog from './components/ShareDialog.jsx';
import { designURL } from './share.js';
import { FORM_CONTROLS } from './engine/forms.js';
import { readStencil, readHeightMap } from './stencil.js';
import { randomizeProject } from './engine/randomize.js';
import { printWarnings } from './engine/geometry';
import { useProject, useStudioWorker, downloadProject, downloadBytes, openProjectFile } from './studio';
const Viewport = lazy(() => import('./Viewport.jsx'));
const PlateExport = lazy(() => import('./components/PlateExport.jsx'));
const FilamentPicker = lazy(() => import('./components/FilamentPicker.jsx'));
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
const shapeControls=family=>FORM_CONTROLS[family]??(['peak','surface'].includes(family)?[]:family==='flared'?['taper','cupDepth','detail']:family==='coral'?['taper','cupDepth','lobes']:family==='sponge'?['taper','cupDepth','lobes','detail']:family==='ridge'?['taper','ridge']:['taper']);

export default function App({initialProject=null,linkError=null}) {
  const { project, update, replace, undo, redo, canUndo, canRedo, beginEdit, endEdit, saveState, recovery, resumeAutosave, validationError, clearValidation } = useProject(initialProject);
  const { panel, busy, error, retry, job, canExport, exportPart, exportPackage, exportPlates, cancelExport, clearError } = useStudioWorker(project);
  const [selectedId, setSelectedId] = useState(null);
  const [collection,setCollection]=useState('Featured'),[showFilaments,setShowFilaments]=useState(false);
  const stencilRequest=useRef(0);
  const [canCapture, setCanCapture] = useState(false);
  const rendererReady = useCallback(()=>setCanCapture(true),[]);
  const rendererUnavailable = useCallback(()=>setCanCapture(false),[]);
  const [cameraMode, setCameraMode] = useState('perspective');
  const [fitToken, setFitToken] = useState(0);
  const [maximized, setMaximized] = useState(false);
  const [dialog, setDialog] = useState(false);
  const [sharing,setSharing]=useState(null),[showLinkError,setShowLinkError]=useState(!!linkError);
  const shareRef=useRef(null);
  const openShare=()=>{try{setSharing({url:designURL(project,window.location.href)});}catch(error){setSharing({error:error.message});}};
  const closeShare=()=>{setSharing(null);requestAnimationFrame(()=>shareRef.current?.focus());};
  const [mobile, setMobile] = useState(false);
  const [importError, setImportError] = useState('');
  const viewportRef=useRef(null),fileRef=useRef(null),closeRef=useRef(null),exportRef=useRef(null);
  const inspectRef=useRef(null);
  const dismissSelection=useCallback(()=>{
    setSelectedId(null);
    inspectRef.current?.focus({preventScroll:true});
  },[]);
  useEffect(()=>{
    if(dialog||sharing||mobile||(!selectedId&&!maximized))return;
    const exit=event=>{
      if(event.key!=='Escape'||event.defaultPrevented)return;
      if(selectedId)dismissSelection();
      else setMaximized(false);
    };
    window.addEventListener('keydown',exit);
    return()=>window.removeEventListener('keydown',exit);
  },[dialog,sharing,mobile,selectedId,maximized,dismissSelection]);
  const menuRef=useRef(null),drawerRef=useRef(null);
  const closeControls=()=>{setMobile(false);requestAnimationFrame(()=>menuRef.current?.focus());};
  useEffect(()=>{
    if(!mobile)return;
    const drawer=drawerRef.current,wide=window.matchMedia('(min-width: 801px)');
    drawer.querySelector('.mobile-close')?.focus();
    const closeIfWide=()=>{if(wide.matches)setMobile(false);};
    const key=event=>{
      if(event.key==='Escape'){event.preventDefault();closeControls();}
      if(event.key!=='Tab')return;
      const items=[...drawer.querySelectorAll('button:not(:disabled),input:not(:disabled),select,summary')].filter(el=>el.getClientRects().length&&[...drawer.querySelectorAll('details:not([open])')].every(details=>!details.contains(el)||details.firstElementChild?.contains(el)));
      if(!items.length)return;
      // WebKit can skip buttons in its native tab order on macOS; cycle the
      // visible controls explicitly so focus cannot leave the drawer.
      event.preventDefault();
      const current=items.indexOf(document.activeElement),delta=event.shiftKey?-1:1;
      const next=current<0?(event.shiftKey?items.length-1:0):(current+delta+items.length)%items.length;
      items[next].focus();
    };
    wide.addEventListener('change',closeIfWide);window.addEventListener('keydown',key);
    return()=>{wide.removeEventListener('change',closeIfWide);window.removeEventListener('keydown',key);};
  },[mobile]);
  useEffect(() => { if (!dialog) return; closeRef.current?.focus(); const onKey = e => { if (e.key === 'Escape') { setDialog(false); exportRef.current?.focus(); } if(e.key === 'Tab'){const items=[...document.querySelectorAll('.modal button:not(:disabled), .modal input:not(:disabled), .modal select:not(:disabled)' )];const first=items[0],last=items.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}} }; window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey); }, [dialog]);
  if (!project) return <div className="loading">Loading your studio…</div>;
  const selected = panel?.tiles?.find(tile => tile.id === selectedId) || null;
  const size = dimensions(project);
  const printer = PRINTERS.find(p=>p.id===project.print.preset)?.name??'Custom';
  const deepest=panel?.tiles.reduce((max,tile)=>Math.max(max,tile.height),0)??project.shape.maxHeight;
  const randomize=group=>{endEdit();replace(randomizeProject(project,group));if(group==='all'||group==='layout')setSelectedId(null);};
  const warnings = selected ? printWarnings(project, selected) : [];
  const selectedColor=selected&&project.palette.colors[colorIndex(project,selected)];
  const changeColours=(colors,spools=[])=>update(null,'palette',value=>({...value,colors,spools}));
  const exportWarnings = printWarnings(project, {height:deepest});
  const set = (group, key) => value => update(group, key, value);
  const slider = (group, key, label, min, max, step, unit) => <Slider key={key} label={label} value={project[group][key]} min={min} max={max} step={step} unit={unit} onChange={set(group, key)} beginEdit={beginEdit} endEdit={endEdit} />;
  const select = (group, key, label, options) => <Select label={label} value={project[group][key]} options={options} onChange={set(group, key)} />;
  const toggle = (group, key, label) => <Toggle label={label} checked={project[group][key]} onChange={set(group, key)} />;
  const closeDialog = () => { setDialog(false); exportRef.current?.focus(); };
  const importFile = async e => { const file = e.target.files?.[0]; e.target.value = ''; if (!file) return; stencilRequest.current++; try { const next = await openProjectFile(file); replace(next); setSelectedId(null); setImportError(''); } catch (err) { setImportError(err?.message || 'Could not open project.'); } };
  const importStencil=async (event,heightMap=false)=>{
    const file=event.target.files?.[0];event.target.value='';if(!file)return;
    const revision=++stencilRequest.current;
    try{
      const stencil=await (heightMap?readHeightMap:readStencil)(file);
      if(stencilRequest.current!==revision)return;
      if(heightMap)update(null,'field',field=>({...field,heightMap:stencil,type:'height-map'}));
      else update(null,'layout',layout=>({...layout,stencil,silhouette:'stencil',stencilInvert:false}));
      setSelectedId(null);setImportError('');
    }catch(error){if(stencilRequest.current===revision)setImportError(error.message);}
  };
  const field=project.field.type,family=project.shape.family,studies=PRESETS.filter(item=>item.category===collection);
  const loadStudy=preset=>{stencilRequest.current++;replace({...structuredClone(preset.project),palette:project.palette,print:project.print,view:project.view});setSelectedId(null);};
  return <div className="app-shell">
    <header className="topbar" inert={mobile?true:undefined}>
      <div className="brand"><span className="brand-mark"><Box size={19} strokeWidth={1.7}/></span><span className="brand-name">Puragami</span></div>
      <nav className="workspace-nav" aria-label="Workspace">
        <span className="editor-nav" aria-current="page">Editor</span>
        <a href="./showcase.html" aria-label="Showcase"><Images size={16}/><span>Showcase</span></a>
      </nav>
      <div className="top-actions">
        <span className="save-status" title={initialProject?'Edits to a shared copy aren’t autosaved. Use Save to keep them.':undefined}><span className="status-dot"/>{saveState}</span>
        <div className="divider"/>
        <button type="button" className="icon-button history-button" aria-label="Undo" title="Undo" onClick={undo} disabled={!canUndo}><Undo2 size={17}/></button>
        <button type="button" className="icon-button history-button" aria-label="Redo" title="Redo" onClick={redo} disabled={!canRedo}><Redo2 size={17}/></button>
        <div className="divider"/>
        <input ref={fileRef} className="sr-only" type="file" accept=".json,application/json" onChange={importFile} aria-label="Open project file" tabIndex={-1}/>
        <button type="button" className="text-button" aria-label="Open" title="Open project" onClick={()=>fileRef.current?.click()}><FolderOpen size={16}/><span>Open</span></button>
        <button type="button" className="text-button" aria-label="Save" title="Save project file" onClick={()=>downloadProject(project)}><ArrowDownToLine size={16}/><span>Save</span></button>
        <button type="button" className="text-button share-trigger" ref={shareRef} aria-label="Share design" title="Share design" disabled={saveState==='Loading'} onClick={openShare}><Link2 size={17}/><span>Share</span></button>
        <button type="button" className="primary-button export-trigger" ref={exportRef} aria-label="Export parts" title="Export parts" onClick={()=>setDialog(true)}><Download size={16}/><span>Export parts</span></button>
        <button type="button" className="icon-button mobile-menu" ref={menuRef} aria-label="Open controls" aria-expanded={mobile} aria-controls="design-sidebar" onClick={()=>setMobile(true)}><Menu size={20}/></button>
      </div>
    </header>
    <div className="alerts">{showLinkError&&<div role="alert">Could not open this design link. {linkError}<button type="button" aria-label="Dismiss link error" onClick={()=>setShowLinkError(false)}><X size={15}/></button></div>}{recovery && <div role="alert" className="recovery-alert"><p>{recovery.message}</p>{recovery.hasOriginal && <button type="button" onClick={()=>{try{downloadBytes(JSON.stringify(recovery.raw,null,2),'relief-original-autosave.json','application/json');}catch{setImportError('The original record cannot be encoded as JSON. It remains preserved in local storage.');}}}>Download original autosave</button>}<button type="button" onClick={()=>{if(window.confirm('Replace the existing autosave with this current project? Download the original first if you need to keep it.'))resumeAutosave();}}>Replace saved autosave</button></div>}{validationError && <div role="alert">{validationError}<button type="button" aria-label="Dismiss validation error" onClick={clearValidation}><X size={15}/></button></div>}{importError && <div role="alert">{importError}<button type="button" aria-label="Dismiss import error" onClick={() => setImportError('')}><X size={15}/></button></div>}{error && <div role="alert">{error}<button type="button" onClick={retry}>Retry</button><button type="button" aria-label="Dismiss error" onClick={clearError}><X size={15}/></button></div>}</div>
    <main className="workspace"><aside id="design-sidebar" ref={drawerRef} className={`sidebar ${mobile ? 'is-open' : ''}`} aria-label="Design controls"><div className="sidebar-title"><button type="button" className="icon-button mobile-close" aria-label="Close controls" onClick={closeControls}><X size={19}/></button><div><h1>Design</h1><button type="button" className="random-design" onClick={()=>randomize('all')}><Dices size={16}/> Randomize design</button></div></div>
      <div className="preset-block">
        <div className="block-heading"><span>Presets</span><span>{PRESETS.length} designs</span></div>
        <Select label="Study collection" value={collection} options={CATEGORIES} onChange={setCollection}/>
        <div className="presets">{studies.map(preset=><button type="button" className="preset" key={preset.id} title={preset.description} onClick={()=>loadStudy(preset)}><StudyArt project={preset.project}/><span>{preset.name}</span></button>)}</div>
      </div>
      <Section number="01" title="Layout" onRandomize={()=>randomize('layout')} onReset={()=>replace({...project,layout:createDefaultProject().layout})}>
        <Select label="Footprint" value={project.layout.footprint} options={FOOTPRINTS} onChange={footprint=>update(null,'layout',layout=>({...layout,footprint,gap:Math.max(layout.gap,minimumGap(footprint))}))}/>
        {project.layout.footprint==='organic'&&<>
          {slider('layout','cellJitter','Cell irregularity',0,1,.05)}
          {slider('layout','cellSeed','Cell seed',0,4294967295,1)}
          {slider('layout','cellRounding','Cell rounding',.25,1,.05)}
          <p className="control-note">Cells vary in size. Tile size sets their average pitch; part IDs still follow the original grid.</p>
        </>}
        {select('layout','silhouette','Silhouette',SILHOUETTES)}
        {project.layout.silhouette==='stencil'&&<div className="stencil-controls">
          <label className="stencil-label">Load stencil image<input type="file" accept="image/png,image/jpeg,image/webp" onChange={importStencil}/></label>
          {toggle('layout','stencilInvert','Invert stencil')}
          <p className="control-note">Light pixels keep tiles; dark or transparent pixels hide them. Adjust rows and columns for the aspect ratio. The image stays local; a share link contains only its tile mask.</p>
        </div>}
        {project.layout.footprint==='pentagon'&&<p className="control-note">Regular pentagons leave space between tiles; they do not tessellate.</p>}
        {slider('layout','rows','Rows',1,100,1)}{slider('layout','columns','Columns',1,100,1)}
        {slider('layout','tileSize','Tile size',5,200,1,'mm')}{slider('layout','gap','Gap',minimumGap(project.layout.footprint),20,project.layout.footprint==='organic'?.05:.5,'mm')}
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
          const coral=['coral','sponge','flared'].includes(family);
          return slider('shape',key,coral&&key==='taper'?'Mouth width':coral&&key==='lobes'?'Coral lobes':label,...args);
        })}
        {family==='flared'&&<>
          {slider('shape','rimThickness','Rim thickness',.6,5,.05,'mm')}
          {slider('shape','rimTilt','Rim tilt',0,.85,.05)}
        </>}
        {family==='sponge'&&<>
          {select('shape','pores','Pore type',[['cups','Closed cups'],['through','Through-pores']])}
          <p className="control-note">Several mouths grow from each tile. Through-pores open at the rear and use manual assembly labels instead of engraving.</p>
        </>}
        {['peak','ridge','taper','coral','cone','mushroom','sponge','flared'].includes(family)&&<>{slider('shape','offsetX','Offset X',-.45,.45,.01)}{slider('shape','offsetY','Offset Y',-.45,.45,.01)}</>}
        {family==='surface'?<>
          {slider('shape','detail','Surface detail',1,3,1)}
          <p className="control-note">Samples one pattern across the panel. Each tile is still a separate solid, with the gap set in Layout.</p>
        </>:<>
          {slider('shape','rotation','Rotation',0,360,1,'°')}
          {toggle('shape','alternate','Alternate rotation')}
          {select('shape','pose','Tile pose',[['fixed','Fixed'],['flow','Follow pattern slope'],['scatter','Seeded scatter']])}
          {project.shape.pose!=='fixed'&&slider('shape','variation','Pose variation',0,1,.05)}
          <p className="control-note">Pose changes the relief without moving its base or changing its assembly ID.</p>
        </>}
        {slider('shape','paramVariation','Parameter variation',0,1,.05)}
        {(project.shape.paramVariation>0||family==='sponge')&&slider('shape','paramSeed','Variation seed',0,4294967295,1)}
        {(project.shape.paramVariation>0||family==='sponge')&&<p className="control-note">{family==='surface'?'Varies base thickness and inset only; the surface stays continuous.':'Varies the active shape dimensions per tile without changing the grid, colours or part IDs.'}</p>}
      </Section>
      <Section number="03" title="Pattern" onRandomize={()=>randomize('field')} onReset={()=>replace({...project,field:createDefaultProject().field})}>
        {select('field','type','Pattern',FIELD_TYPES)}
        {field==='height-map'&&<div className="stencil-controls">
          <label className="stencil-label">Load height map image<input type="file" accept="image/png,image/jpeg,image/webp" onChange={event=>importStencil(event,true)}/></label>
          <p className="control-note">Light pixels raise the relief. Only a 24 × 24 luminance grid is stored or shared; the image stays local.</p>
        </div>}
        {!['bulge','crater','height-map'].includes(field)&&slider('field','frequency','Frequency',.1,12,.1)}
        {['wave','fold'].includes(field)&&slider('field','angle','Angle',0,360,1,'°')}
        {['wave','rings','fold','spiral','ripple'].includes(field)&&slider('field','phase','Phase',0,360,1,'°')}
        {['rings','bulge','crater','spiral','ripple'].includes(field)&&<>{slider('field','centerX','Centre X',0,1,.01)}{slider('field','centerY','Centre Y',0,1,.01)}</>}
        {['rings','bulge','crater','spiral'].includes(field)&&slider('field','radius','Radius',.05,2,.01)}
        {['bulge','fold','crater'].includes(field)&&slider('field','falloff','Falloff',.2,8,.1)}
        {['fold','ripple'].includes(field)&&slider('field','warp',field==='ripple'?'Ripple interference':'Fold bend',0,2,.05)}
        {['spiral','mosaic'].includes(field)&&slider('field','repeat',field==='spiral'?'Spiral arms':'Motif levels',2,8,1)}
        {(['noise','mosaic'].includes(field)||(family!=='surface'&&project.shape.pose==='scatter'))&&slider('field','seed','Seed',0,4294967295,1)}
        {field==='noise'&&slider('field','octaves','Octaves',1,6,1)}
        <Select label="Height bands" value={String(project.field.levels)} options={ [['0','Smooth'],...Array.from({length:11},(_,i)=>[String(i+2),`${i+2} levels`])] } onChange={value=>update('field','levels',Number(value))}/>
        {toggle('field','invert','Invert pattern')}
      </Section>
      <Section number="04" title="Palette" onRandomize={()=>randomize('palette')} onReset={()=>replace(reassignColours({...project,palette:createDefaultProject().palette}))}>
        <Select label="Colour by" value={project.palette.mode} options={ [['height','Pattern at assignment'],['position','Column at assignment'],['solid','Solid']] } onChange={mode=>replace(reassignColours(project,mode))}/>
        <p className="control-note">Tile colours are locked while you edit the geometry.</p>
        {project.palette.mode!=='solid'&&<>
          {slider('palette','randomAmount','Colour randomness',0,1,.05)}
          {project.palette.randomAmount>0&&<>
            {select('palette','randomStyle','Colour distribution',[['scatter','Seeded scatter'],['clusters','Seeded clusters']])}
            {slider('palette','randomSeed','Colour seed',0,4294967295,1)}
          </>}
        </>}
        <button type="button" className="secondary-action" disabled={project.palette.mode==='solid'} onClick={()=>replace(reassignColours(project))}>Reassign from current design</button>
        <div className="palette-label">Preset palettes</div>
        <div className="palette-list">{PALETTES.map((p,i)=><button type="button" key={`${p.name}-${i}`} className="palette-choice" aria-label={`Use ${p.name} palette`} title={p.name} onClick={()=>changeColours([...p.colors])}>{p.colors.map((color,j)=><span key={j} style={{background:color}}/>)}</button>)}</div>
        <div className="color-inputs">{project.palette.colors.map((color,i)=><label key={i}>Colour {i+1}<input type="color" value={color} onChange={e=>{
          const colors=[...project.palette.colors],spools=project.palette.spools.length?[...project.palette.spools]:[];
          colors[i]=e.target.value;if(spools.length)spools[i]=null;changeColours(colors,spools);
        }} onFocus={beginEdit} onBlur={endEdit}/></label>)}</div>
        <div className="palette-actions">
          <button type="button" disabled={project.palette.colors.length>=8} onClick={()=>changeColours([...project.palette.colors,project.palette.colors.at(-1)],project.palette.spools.length?[...project.palette.spools,null]:[])}>Add colour</button>
          <button type="button" disabled={project.palette.colors.length<=1} onClick={()=>changeColours(project.palette.colors.slice(0,-1),project.palette.spools.slice(0,-1))}>Remove colour</button>
        </div>
        <button type="button" className="secondary-action" aria-expanded={showFilaments} onClick={()=>setShowFilaments(v=>!v)}>{showFilaments?'Hide filament palette':'Match filament colours'}</button>
        {showFilaments&&<Suspense fallback={<p>Loading filament controls…</p>}><FilamentPicker palette={project.palette} onApply={changeColours}/></Suspense>}
      </Section>
      <Section number="05" title="Print profile" defaultOpen={false} onReset={()=>replace({...project,print:createDefaultProject().print})}>
        <Select label="Printer" value={project.print.preset} options={ [['custom','Custom'],...PRINTERS.map(p=>[p.id,p.name])] } onChange={id=>replace(usePrinterPreset(project,id))}/>
        {slider('print','bedX','Bed width',5,1000,1,'mm')}{slider('print','bedY','Bed depth',5,1000,1,'mm')}{slider('print','bedZ','Build height',5,1000,1,'mm')}
        {slider('print','margin','Plate margin',0,50,.5,'mm')}{slider('print','spacing','Part spacing',.5,30,.5,'mm')}
        {slider('print','minFeature','Minimum feature',.1,5,.1,'mm')}{slider('print','nozzle','Nozzle diameter',.2,1.2,.05,'mm')}
        {toggle('print','engrave','Engrave rear IDs')}
        <p className="control-note">Portable 3MF uses these build dimensions. A native export instead uses the loaded slicer template’s bed and nozzle settings.</p>
      </Section>
      <Section number="06" title="Scene" onRandomize={()=>randomize('view')} defaultOpen={false} onReset={()=>replace({...project,view:createDefaultProject().view})}>{toggle('view','edges','Show edges')}{toggle('view','wireframe','Show triangle wires')}{slider('view','lightAngle','Light angle',0,360,1,'°')}<label className="background-control">Background <input type="color" value={project.view.background} onChange={e => update('view','background',e.target.value)}/></label></Section>
      <Section number="07" title="Project settings" defaultOpen={false}>
        <label className="project-name-field">Project title
          <input maxLength={80} value={project.title} onChange={event=>update(null,'title',event.target.value)} onFocus={beginEdit} onBlur={endEdit}/>
        </label>
      </Section>
    </aside><SidebarResize/>{mobile && <button type="button" className="mobile-scrim" aria-label="Dismiss controls backdrop" tabIndex={-1} onClick={closeControls}/>}
    <div className="stage-column" inert={mobile?true:undefined}>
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
          <p className="part-engraving">ID {String(selected.row+1).padStart(3,'0')}{String(selected.column+1).padStart(3,'0')}{selected.perforated?' · manual label':''}</p>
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
        {initialProject&&<span className="shared-note">Shared copy · Save to keep edits</span>}
      </div>
    </div></main>
    {sharing&&<ShareDialog {...sharing} onClose={closeShare}/>}
    {dialog && <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)closeDialog();}}><div className="modal" role="dialog" aria-modal="true" aria-label="Export parts">
      <button type="button" ref={closeRef} className="icon-button modal-close" aria-label="Close export dialog" onClick={closeDialog}><X size={19}/></button>
      <h2>Export parts</h2>
      <div className="export-summary"><div><span>PARTS</span><strong>{size.count.toLocaleString()}</strong></div><div><span>PRINTER</span><strong>{printer}</strong></div><div><span>BUILD VOLUME</span><strong>{project.print.bedX} × {project.print.bedY} × {project.print.bedZ} mm</strong></div></div>
      <p><strong>Parts ZIP:</strong> individual STL files, project JSON and both assembly maps. {project.print.engrave?'Rear IDs are recessed where the base and nozzle allow.':'Rear engraving is off; label parts as you remove them.'}</p>
      <button type="button" className="outline-button" disabled={!canExport||!size.count||!!job} onClick={exportPackage}>Download package</button>
      <Suspense fallback={<p>Loading plate options…</p>}><PlateExport project={project} panel={panel} ready={canExport&&!job&&!!size.count} onExport={exportPlates}/></Suspense>
      {exportWarnings.map((w,i)=><p className="warning" key={i}>{w}</p>)}
      {job&&<div className="progress"><div><span>{job.label}</span><strong>{Math.round(job.progress*100)}%</strong></div><progress max="1" value={job.progress}/></div>}
      {error&&<p role="alert" className="warning">{error}</p>}
      <div className="modal-actions"><button type="button" className="outline-button" onClick={closeDialog}>Close</button>{job&&<button type="button" className="primary-button" onClick={cancelExport}>Cancel export</button>}</div>
    </div></div>}
  </div>;
}
