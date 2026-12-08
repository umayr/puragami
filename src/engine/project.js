import { FIELD_TYPES, HEIGHT_MAP_SIZE, fieldValue } from './fields.js';
import { activeCells, FOOTPRINTS, gridMetrics, minimumGap, SILHOUETTES, STENCIL_SIZE } from './layout.js';
export { FOOTPRINTS, SILHOUETTES, STENCIL_SIZE, footprintDimensions, minimumGap } from './layout.js';
export { FIELD_TYPES };
import { STUDIES } from './studies.js';
import { cellRandom } from './variation.js';

export const PALETTES = [
  { name: 'Terracotta', colors: ['#f1d4bc','#e7b18f','#d68b68','#b86144','#84432f'] },
  { name: 'Limestone', colors: ['#ece8dc','#d5d0be','#bbb39e','#9b927e','#746e60'] },
  { name: 'Ocean', colors: ['#d8f3dc','#95d5b2','#52b69a','#168aad','#184e77'] },
  { name: 'Sunset', colors: ['#ffcdb2','#ffb4a2','#e5989b','#b5838d','#6d6875'] },
  { name: 'Spectrum', colors: ['#264653','#2a9d8f','#e9c46a','#f4a261','#e76f51'] },
];
export const PRINTERS = [
  {id:'a1-mini', name:'Bambu Lab A1 mini', bedX:180, bedY:180, bedZ:180},
  {id:'a1', name:'Bambu Lab A1', bedX:256, bedY:256, bedZ:256},
  {id:'p1s', name:'Bambu Lab P1S', bedX:256, bedY:256, bedZ:256},
  {id:'prusa-mini', name:'Original Prusa MINI+', bedX:180, bedY:180, bedZ:180},
  {id:'prusa-mk4s', name:'Original Prusa MK4S', bedX:250, bedY:210, bedZ:220},
  {id:'prusa-core-one', name:'Prusa CORE One', bedX:250, bedY:220, bedZ:270},
];
export const SHAPE_GROUPS=[['Polygons',[['taper','Tapered block'],['twist','Twisted polygon']]],['Peaks',[['peak','Faceted peak'],['cone','Rounded cone'],['coral','Coral cup'],['flared','Flared coral cup']]],['Folds',[['ridge','Ridge'],['fold','Pleated fold'],['surface','Continuous surface']]],['Radial',[['bowl','Crater bowl'],['helix','Helical ramp'],['dome','Dome']]],['Organic',[['leaf','Veined leaf'],['mushroom','Mushroom'],['moss','Moss cushion'],['ripple','Water ripples'],['sponge','Coral sponge']]]];
export const SHAPES=SHAPE_GROUPS.flatMap(([,forms])=>forms);
export const BASES = [['straight','Straight'],['bevel','Bevelled foot'],['step','Stepped plinth']];
const field = {type:'wave',frequency:1.6,angle:35,phase:0,centerX:.5,centerY:.5,radius:.6,falloff:2,invert:false,seed:42,octaves:3,warp:.5,repeat:3,heightMap:'',levels:0};
const print = {preset:'custom',bedX:220,bedY:220,bedZ:250,minFeature:1,margin:5,spacing:3,nozzle:.4,engrave:true};
const dimensionsDefault = {rows:20,columns:20,tileSize:30,gap:1,footprint:'square',silhouette:'full',stencil:'',stencilInvert:false,cellJitter:.84,cellSeed:42,cellRounding:1};
const defaults = {
  schemaVersion:6,generatorVersion:6,title:'Tidal study',layout:dimensionsDefault,
  shape:{family:'taper',base:'straight',baseInset:.1,minHeight:6,maxHeight:60,baseThickness:2,taper:.32,offsetX:.12,offsetY:-.06,rotation:0,alternate:false,ridge:.6,cupDepth:.45,lobes:6,strength:.85,twist:24,curve:1,detail:2,pose:'fixed',variation:.6,paramSeed:42,paramVariation:0,pores:'cups',rimThickness:1.15,rimTilt:.5},
  field,palette:{colors:PALETTES[0].colors,mode:'height',anchor:{field:{...field},rows:20,columns:20},randomAmount:0,randomStyle:'scatter',randomSeed:42,spools:[]}, print,
  view:{edges:false,wireframe:false,lightAngle:45,background:'#e9e8e2'},
};
export function createDefaultProject(){return structuredClone(defaults);}
const number=(v,path,min,max,int=false)=>{
  if(!Number.isFinite(v)||v<min||v>max||(int&&!Number.isInteger(v)))throw Error(`${path} must be ${int?'an integer':'a number'} from ${min} to ${max}.`);
  return v;
};
const flag=(v,path)=>{if(typeof v!=='boolean')throw Error(`${path} must be true or false.`);return v;};
const choice=(v,path,values)=>{if(!values.includes(v))throw Error(`${path} must be one of ${values.join(', ')}.`);return v;};
const color=(v,path)=>{if(typeof v!=='string'||!/^#[0-9a-f]{6}$/i.test(v))throw Error(`${path} must be an RGB hex colour.`);return v;};
const object=(v,path)=>{if(!v||typeof v!=='object'||Array.isArray(v))throw Error(`${path} must be an object.`);return v;};
const count=(v,path)=>number(v,path,1,100,true);
function validateField(input,path,current) {
  const f={warp:.5,repeat:3,heightMap:'',levels:0,...object(input,path)},n=(key,min,max,int)=>number(f[key],`${path}.${key}`,min,max,int);
  const heightMap=current?f.heightMap:'',levels=current&&f.levels!==0?n('levels',2,12,true):0;
  if(typeof heightMap!=='string'||(heightMap&&(heightMap.length!==HEIGHT_MAP_SIZE**2||/[^0-9a-f]/i.test(heightMap))))throw Error(`${path} height map is invalid.`);
  return {type:choice(f.type,`${path}.type`,FIELD_TYPES.map(([id])=>id).filter(id=>current||id!=='height-map')),frequency:n('frequency',.1,12),angle:n('angle',0,360),phase:n('phase',0,360),centerX:n('centerX',0,1),centerY:n('centerY',0,1),radius:n('radius',.05,2),falloff:n('falloff',.2,8),invert:flag(f.invert,`${path}.invert`),seed:n('seed',0,4294967295,true),octaves:n('octaves',1,6,true),warp:n('warp',0,2),repeat:n('repeat',2,8,true),heightMap,levels};
}
export function validateProject(input){
  const value=object(input,'Project');
  const legacy=value.schemaVersion===1&&value.generatorVersion===1,hasPose=value.schemaVersion>=4,hasVariation=value.schemaVersion>=5,current=value.schemaVersion===6;
  if(![1,2,3,4,5,6].includes(value.schemaVersion)||value.generatorVersion!==value.schemaVersion)throw Error('Unsupported project version.');
  const {title}=value;
  if(typeof title!=='string'||title.length>80||/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/.test(title)||/(?:[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF])/.test(title))throw Error('Title is invalid.');
  const l=object(value.layout,'Layout'),s=object(value.shape,'Shape'),p=object(value.palette,'Palette'),pr=object(value.print,'Print profile'),vw=object(value.view,'View');
  const footprint=legacy?'square':choice(l.footprint,'Footprint',FOOTPRINTS.map(([id])=>id));
  const layout={rows:count(l.rows,'Rows'),columns:count(l.columns,'Columns'),tileSize:number(l.tileSize,'Tile size',5,200),gap:number(l.gap,'Gap',minimumGap(footprint),20),footprint,silhouette:legacy?'full':choice(l.silhouette??'full','Silhouette',SILHOUETTES.map(([id])=>id)),stencil:legacy?'':l.stencil??'',stencilInvert:legacy?false:flag(l.stencilInvert??false,'Invert stencil')};
  if(!current&&['organic','circle'].includes(layout.footprint))throw Error('This footprint requires project version 6.');
  layout.cellJitter=current?number(l.cellJitter,'Cell jitter',0,1):dimensionsDefault.cellJitter;
  layout.cellSeed=current?number(l.cellSeed,'Cell seed',0,4294967295,true):dimensionsDefault.cellSeed;
  layout.cellRounding=current?number(l.cellRounding??1,'Cell rounding',.25,1):1;
  if(typeof layout.stencil!=='string'||(layout.stencil!==''&&(layout.stencil.length!==STENCIL_SIZE**2||/[^01]/.test(layout.stencil))))throw Error('Image stencil is invalid.');
  if(layout.rows*layout.columns>10000)throw Error('Layout exceeds 10,000 tiles.');
  const shape={family:choice(s.family,'Shape',legacy?['taper','peak']:SHAPES.map(([id])=>id)),base:legacy?'straight':choice(s.base,'Base profile',BASES.map(([id])=>id)),baseInset:legacy?.1:number(s.baseInset,'Base inset',.02,.22),minHeight:number(s.minHeight,'Minimum height',1,200),maxHeight:number(s.maxHeight,'Maximum height',1,200),baseThickness:number(s.baseThickness,'Base thickness',.2,20),taper:number(s.taper,'Taper',.05,.95),offsetX:number(s.offsetX,'Offset X',-.45,.45),offsetY:number(s.offsetY,'Offset Y',-.45,.45),rotation:number(s.rotation,'Rotation',0,legacy?270:360),alternate:flag(s.alternate,'Alternate rotation'),ridge:legacy?.6:number(s.ridge,'Ridge span',.05,.9),cupDepth:legacy?.45:number(s.cupDepth,'Cup depth',.1,.85),lobes:legacy?6:number(s.lobes,'Profile repeats',3,12,true),strength:legacy?.85:number(s.strength??.85,'Relief strength',.1,1),twist:legacy?24:number(s.twist??24,'Twist',-60,60),curve:legacy?1:number(s.curve??1,'Profile curve',.25,2.5),detail:legacy?2:number(s.detail??2,'Profile detail',1,3,true)};
  shape.pose=hasPose?choice(s.pose,'Tile pose',['fixed','flow','scatter']):'fixed';
  shape.variation=hasPose?number(s.variation,'Pose variation',0,1):.6;
  if(!hasPose&&shape.family==='surface')throw Error('Continuous surface requires project version 4.');
  if(!hasVariation&&shape.family==='sponge')throw Error('Coral sponge requires project version 5.');
  shape.paramSeed=hasVariation?number(s.paramSeed,'Variation seed',0,4294967295,true):42;
  shape.paramVariation=hasVariation?number(s.paramVariation,'Parameter variation',0,1):0;
  shape.pores=hasVariation?choice(s.pores,'Pores',['cups','through']):'cups';
  if(!current&&shape.family==='flared')throw Error('Flared coral cup requires project version 6.');
  shape.rimThickness=current?number(s.rimThickness,'Rim thickness',.6,5):defaults.shape.rimThickness;
  shape.rimTilt=current?number(s.rimTilt,'Rim tilt',0,.85):defaults.shape.rimTilt;
  if(legacy&&![0,90,180,270].includes(shape.rotation))throw Error('Invalid legacy rotation.');
  if(shape.baseThickness>=shape.minHeight)throw Error('Base thickness must be smaller than minimum height.');
  if(shape.minHeight>shape.maxHeight)throw Error('Minimum height must not exceed maximum height.');
  const field=validateField(value.field,'Pattern',current);
  if(!Array.isArray(p.colors)||p.colors.length<1||p.colors.length>8)throw Error('Palette must contain 1–8 colours.');
  const source=legacy?{field,rows:layout.rows,columns:layout.columns}:object(p.anchor,'Colour assignment');
  const palette={colors:Array.from(p.colors,c=>color(c,'Palette colour')),mode:choice(p.mode,'Colour by',['height','position','solid']),anchor:{rows:count(source.rows,'Colour source rows'),columns:count(source.columns,'Colour source columns'),field:validateField(source.field,'Colour source pattern',current)},randomAmount:current?number(p.randomAmount??0,'Colour randomness',0,1):0,randomStyle:current?choice(p.randomStyle??'scatter','Colour distribution',['scatter','clusters']):'scatter',randomSeed:current?number(p.randomSeed??42,'Colour seed',0,4294967295,true):42,spools:[]};
  if(current&&p.spools!==undefined){
    if(!Array.isArray(p.spools)||(p.spools.length&&p.spools.length!==p.colors.length))throw Error('Filament references must line up with palette colours.');
    palette.spools=p.spools.map(id=>{
      if(id===null)return null;
      if(typeof id!=='string'||!/^(sm|own):[a-f0-9]{16}$/.test(id))throw Error('Invalid filament reference.');
      return id;
    });
  }
  const basePrint=legacy?{...print,...pr,preset:'custom',engrave:false}:pr;
  const validatedPrint={preset:choice(basePrint.preset,'Printer',['custom',...PRINTERS.map(p=>p.id)]),bedX:number(basePrint.bedX,'Bed width',5,1000),bedY:number(basePrint.bedY,'Bed depth',5,1000),bedZ:number(basePrint.bedZ,'Build height',5,1000),minFeature:number(basePrint.minFeature,'Minimum feature',.1,5),margin:number(basePrint.margin,'Plate margin',0,50),spacing:number(basePrint.spacing,'Part spacing',.5,30),nozzle:number(basePrint.nozzle,'Nozzle diameter',.2,1.2),engrave:flag(basePrint.engrave,'Engrave IDs')};
  const view={edges:flag(vw.edges,'Edges'),wireframe:legacy?false:flag(vw.wireframe,'Wireframe'),lightAngle:number(vw.lightAngle,'Light angle',0,360),background:color(vw.background,'Background')};
  return {schemaVersion:6,generatorVersion:6,title,layout,shape,field,palette,print:validatedPrint,view};
}
export function parseProject(text){if(typeof text!=='string'||text.length>1048576||new TextEncoder().encode(text).byteLength>1048576)throw Error('Project JSON exceeds 1 MiB (1MiB).');return validateProject(JSON.parse(text));}
export function dimensions(project){
  const {layout,shape}=project,{width,height}=gridMetrics(layout);
  return {width,height,depth:shape.maxHeight,count:layout.silhouette&&layout.silhouette!=='full'?activeCells(layout).length:layout.rows*layout.columns};
}
export function reassignColours(project,mode=project.palette.mode){
  return {...project,palette:{...project.palette,mode,anchor:{rows:project.layout.rows,columns:project.layout.columns,field:{...project.field}}}};
}
const presetNames=['Tidal rhythm','Orbital','Soft terrain','Wild strata','Coral colony','Honeycomb folds'];
const descriptions=['A quiet, directional flow','Concentric peaks in motion','A landscape of gentle contours','Seeded, organic variation','A reef of scalloped cups','A tessellation of bevelled hexagons'];
const featured=['wave','rings','bulge','noise','coral','hex'].map((id,i)=>{
  const p=createDefaultProject();p.title=presetNames[i];p.field.type=i<4?id:i===4?'noise':'wave';
  if(i===1){p.shape.family='peak';p.field.frequency=1.1;p.field.radius=.85;}
  if(i===2){p.shape.taper=.6;p.shape.offsetX=0;p.shape.offsetY=0;p.field.radius=.65;}
  if(i===3){p.shape.family='peak';p.palette.colors=[...PALETTES[2].colors];}
  if(i===4){p.layout={...p.layout,rows:14,columns:16,footprint:'hex',tileSize:36};Object.assign(p.shape,{family:'coral',base:'bevel',taper:.85,maxHeight:44,offsetX:0,offsetY:0});p.palette.colors=[...PALETTES[3].colors];}
  if(i===5){p.layout.footprint='hex';Object.assign(p.shape,{family:'ridge',base:'step',rotation:25,ridge:.78,maxHeight:35});}
  return {id,name:presetNames[i],category:'Featured',description:descriptions[i],project:reassignColours(p)};
});
export const PRESETS=[...featured,...STUDIES.map(study=>{
  const p=createDefaultProject();p.title=study.name;
  Object.assign(p.layout,study.layout);Object.assign(p.shape,study.shape);Object.assign(p.field,study.field);
  if(study.palette!==undefined)p.palette.colors=[...PALETTES[study.palette].colors];
  return {id:study.id,name:study.name,category:study.category,description:study.description,project:validateProject(reassignColours(p))};
})];
export function colorIndex(p,tile){
  const {mode,anchor,colors,randomAmount,randomSeed,randomStyle}=p.palette;
  if(mode==='solid')return 0;
  const c=Math.min(tile.column??0,anchor.columns-1),r=Math.min(tile.row??0,anchor.rows-1);
  const u=(c+.5)/anchor.columns,y=1-(r+.5)/anchor.rows;
  const v=mode==='position'?c/(anchor.columns-1||1):fieldValue(anchor,u,y);
  const pick=value=>Math.min(colors.length-1,Math.floor(Math.max(0,value)*colors.length));
  if(!randomAmount)return pick(v);
  if(randomStyle==='clusters'){
    const noise=fieldValue({field:{type:'noise',seed:randomSeed,frequency:6,octaves:2,phase:0}},u,y);
    return pick(v+(noise-v)*randomAmount);
  }
  return cellRandom(randomSeed,r,c,61)<randomAmount?pick(cellRandom(randomSeed,r,c,62)):pick(v);
}
export function usePrinterPreset(project,id){
  const preset=PRINTERS.find(p=>p.id===id);
  return {...project,print:{...project.print,...(preset?{bedX:preset.bedX,bedY:preset.bedY,bedZ:preset.bedZ,margin:5,spacing:3,nozzle:.4}:{}),preset:preset?.id??'custom'}};
}