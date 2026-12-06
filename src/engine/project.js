export const PALETTES = [
  { name: 'Terracotta', colors: ['#f1d4bc','#e7b18f','#d68b68','#b86144','#84432f'] },
  { name: 'Limestone', colors: ['#ece8dc','#d5d0be','#bbb39e','#9b927e','#746e60'] },
  { name: 'Ocean', colors: ['#d8f3dc','#95d5b2','#52b69a','#168aad','#184e77'] },
  { name: 'Sunset', colors: ['#ffcdb2','#ffb4a2','#e5989b','#b5838d','#6d6875'] },
  { name: 'Spectrum', colors: ['#264653','#2a9d8f','#e9c46a','#f4a261','#e76f51'] }
];
const defaults = {schemaVersion:1,generatorVersion:1,title:'Tidal study',layout:{rows:20,columns:20,tileSize:30,gap:1},shape:{family:'taper',minHeight:6,maxHeight:60,baseThickness:2,taper:.32,offsetX:.12,offsetY:-.06,rotation:0,alternate:false},field:{type:'wave',frequency:1.6,angle:35,phase:0,centerX:.5,centerY:.5,radius:.6,falloff:2,invert:false,seed:42,octaves:3},palette:{colors:[...PALETTES[0].colors],mode:'height'},print:{bedX:220,bedY:220,bedZ:250,minFeature:1},view:{edges:false,lightAngle:45,background:'#e9e8e2'}};
const clone = x => JSON.parse(JSON.stringify(x));
export function createDefaultProject(){ return clone(defaults); }
const number=(v,path,min,max,integer=false)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max||(integer&&!Number.isInteger(v))) throw Error(`${path} is invalid`);return v;};
export function validateProject(value){
 if(!value||typeof value!=='object'||Array.isArray(value)) throw Error('project must be an object');
 const d=createDefaultProject();
 for(const k of Object.keys(d)) if(!(k in value)) throw Error(`${k} is required`);
 if(value.schemaVersion!==1||value.generatorVersion!==1) throw Error('unsupported project version');
 const p=clone(d); p.title=value.title;
 if(typeof p.title!=='string'||p.title.length>80) throw Error('title is invalid');
 const obj=(k)=>{if(!value[k]||typeof value[k]!=='object'||Array.isArray(value[k]))throw Error(`${k} is invalid`);return value[k];};
 const l=obj('layout'),s=obj('shape'),f=obj('field'),pal=obj('palette'),pr=obj('print'),vw=obj('view');
 p.layout={rows:number(l.rows,'layout.rows',1,100,true),columns:number(l.columns,'layout.columns',1,100,true),tileSize:number(l.tileSize,'layout.tileSize',5,200),gap:number(l.gap,'layout.gap',.5,20)};if(p.layout.rows*p.layout.columns>10000)throw Error('layout grid too large');
 p.shape={family:s.family,minHeight:number(s.minHeight,'shape.minHeight',1,200),maxHeight:number(s.maxHeight,'shape.maxHeight',1,200),baseThickness:number(s.baseThickness,'shape.baseThickness',.2,20),taper:number(s.taper,'shape.taper',.05,.95),offsetX:number(s.offsetX,'shape.offsetX',-.45,.45),offsetY:number(s.offsetY,'shape.offsetY',-.45,.45),rotation:number(s.rotation,'shape.rotation',0,270),alternate:s.alternate};
 if(!['taper','peak'].includes(s.family))throw Error('shape.family must be taper or peak');
 if(![0,90,180,270].includes(s.rotation)||typeof s.alternate!=='boolean')throw Error('shape.rotation must be a quarter-turn and alternate must be boolean');
 if(p.shape.baseThickness>=p.shape.minHeight)throw Error('Base thickness must be smaller than minimum height.');
 if(p.shape.minHeight>p.shape.maxHeight)throw Error('Minimum height must not exceed maximum height.');
 if(s.family==='taper'&&(Math.abs(s.offsetX)>(1-s.taper)/2-.01||Math.abs(s.offsetY)>(1-s.taper)/2-.01))throw Error('shape.offset exceeds taper bounds');
 p.field={type:f.type,frequency:number(f.frequency,'field.frequency',.1,12),angle:number(f.angle,'field.angle',0,360),phase:number(f.phase,'field.phase',0,360),centerX:number(f.centerX,'field.centerX',0,1),centerY:number(f.centerY,'field.centerY',0,1),radius:number(f.radius,'field.radius',.05,2),falloff:number(f.falloff,'field.falloff',.2,8),invert:f.invert,seed:number(f.seed,'field.seed',0,4294967295,true),octaves:number(f.octaves,'field.octaves',1,6,true)};
 if(!['wave','rings','bulge','noise'].includes(f.type)||typeof f.invert!=='boolean')throw Error('field is invalid');
 if(!Array.isArray(pal.colors)||pal.colors.length<1||pal.colors.length>8||pal.colors.some(c=>typeof c!=='string'||!/^#[0-9a-f]{6}$/i.test(c))||!['height','position','solid'].includes(pal.mode))throw Error('palette is invalid');p.palette={colors:[...pal.colors],mode:pal.mode};
 p.print={bedX:number(pr.bedX,'print.bedX',5,1000),bedY:number(pr.bedY,'print.bedY',5,1000),bedZ:number(pr.bedZ,'print.bedZ',5,1000),minFeature:number(pr.minFeature,'print.minFeature',.1,5)};
 if(typeof vw.edges!=='boolean'||!/^#[0-9a-f]{6}$/i.test(vw.background))throw Error('view is invalid');p.view={edges:vw.edges,lightAngle:number(vw.lightAngle,'view.lightAngle',0,360),background:vw.background};return p;
}
export function parseProject(text){if(typeof text!=='string'||new TextEncoder().encode(text).byteLength>1048576)throw Error('project JSON exceeds 1MiB');return validateProject(JSON.parse(text));}
export function dimensions(project){const p=validateProject(project);return {width:p.layout.columns*p.layout.tileSize+(p.layout.columns-1)*p.layout.gap,height:p.layout.rows*p.layout.tileSize+(p.layout.rows-1)*p.layout.gap,depth:p.shape.maxHeight,count:p.layout.rows*p.layout.columns};}
const presetNames = ['Tidal rhythm', 'Orbital', 'Soft terrain', 'Wild strata'];
const descriptions = ['A quiet, directional flow', 'Concentric peaks in motion', 'A landscape of gentle contours', 'Seeded, organic variation'];
export const PRESETS=['wave','rings','bulge','noise'].map((type,i)=>{const project=createDefaultProject();project.title=presetNames[i];project.field.type=type;if(i===1){project.shape.family='peak';project.field.frequency=1.1;project.field.radius=.85;}if(i===2){project.shape.taper=.6;project.shape.offsetX=0;project.shape.offsetY=0;project.field.radius=.65;}if(i===3){project.shape.family='peak';project.palette.colors=[...PALETTES[1].colors];}return {id:type,name:presetNames[i],description:descriptions[i],project};});
export function colorIndex(p,tile){const n=p.palette.colors.length;if(p.palette.mode==='solid')return 0;const v=p.palette.mode==='position'?(tile.column/(p.layout.columns-1||1)):tile.value;return Math.min(n-1,Math.floor(Math.max(0,Math.min(.999999,v??0))*n));}
