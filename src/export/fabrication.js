import { BufferGeometry, BufferAttribute, Mesh } from 'three';
import { STLExporter } from 'three/addons/exporters/STLExporter.js';
import { zipSync, strToU8 } from 'fflate';
import { colorIndex, dimensions, footprintDimensions, PRINTERS, validateProject } from '../engine/project.js';
import { activeCells, footprintRing, includesCell } from '../engine/layout.js';
import { generateTile, tilePlacement, validateMesh } from '../engine/geometry.js';
import { engraveBack } from './engraving.js';
import { packPlates, encodePlate } from './plates.js';

function forPrinting(project,row,column){
  const tile=generateTile(project,row,column,true),mark=engraveBack(tile,project);
  // The engraving path verifies its new geometry before accepting it.
  if(!mark.marked){const check=validateMesh(mark.positions);if(!check.valid)throw Error(`${tile.id}: ${check.errors.join('; ')}`);}
  return {...tile,positions:mark.positions,mark:{text:mark.text,marked:mark.marked,reason:mark.reason}};
}
function encodeTile(tile) {
  const geometry=new BufferGeometry();geometry.setAttribute('position',new BufferAttribute(tile.positions,3));
  const mesh=new Mesh(geometry);
  try {const data=new STLExporter().parse(mesh,{binary:true});return new Uint8Array(data.buffer,data.byteOffset,data.byteLength);}
  finally {geometry.dispose();mesh.material.dispose();}
}
export function tileSTL(project,row,column){
  const p=validateProject(project);
  if(!includesCell(p.layout,row,column))throw Error('This tile is outside the current silhouette.');
  return encodeTile(forPrinting(p,row,column));
}
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const number=v=>Number(v.toFixed(5));
export function assemblySVG(project,tiles,{rear=false}={}) {
  const p=validateProject(project),{width,height}=dimensions(p),[w,h]=footprintDimensions(p.layout),ring=footprintRing(p.layout);
  const margin=Math.max(15,w*.5),font=Math.min(4,w*(p.layout.footprint==='triangle'?.095:.125));
  const view=rear?'Rear view (−Z), mirrored left–right, top ↑':'Front view (+Z), top ↑';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width+margin*2}mm" height="${height+margin*2}mm" viewBox="${-margin} ${-margin} ${width+margin*2} ${height+margin*2}"><title>${escape(p.title)} — ${rear?'rear':'front'} assembly map</title><rect x="${-margin}" y="${-margin}" width="${width+2*margin}" height="${height+2*margin}" fill="white"/><text x="0" y="${-margin*.45}" font-family="sans-serif" font-size="${Math.min(margin*.3,5)}">${view} · mm · ${escape(p.title)}</text>${tiles.map(tile=>{
    const index=tile.paletteIndex??colorIndex(p,tile),placement=tilePlacement(p,tile.row,tile.column),x=width/2+(rear?-placement.x:placement.x),y=height/2-placement.y;
    const angle=(rear?1:-1)*placement.assemblyAngle,mark=tile.mark,label=rear?(mark?.marked?mark.text:'UNMARKED'):tile.id;
    const m=placement.transform,points=ring.map(([a,b])=>`${number((rear?-1:1)*(m[0]*a+m[4]*b))},${number(-(m[1]*a+m[5]*b))}`).join(' ');
    const outline=`<polygon points="${points}"`;
    return `<g data-part="${escape(tile.id)}" transform="translate(${number(x)} ${number(y)})"><title>${escape(tile.id)}${mark?.reason?` — ${escape(mark.reason)}`:''}</title>${outline} fill="${p.palette.colors[index]}" stroke="#555" stroke-width="0.15"/><path d="M 0 ${number(-h*.17)} V ${number(-h*.39)} m ${number(-w*.07)} ${number(h*.07)} l ${number(w*.07)} ${number(-h*.07)} l ${number(w*.07)} ${number(h*.07)}" fill="none" stroke="#222" stroke-width="${w*.018}" transform="rotate(${angle})"/><rect x="${-w*.38}" y="${h*.07}" width="${w*.76}" height="${font*1.15}" fill="#fff" fill-opacity=".9"/><text x="0" y="${h*.07+font*.86}" text-anchor="middle" font-family="monospace" font-size="${font}">${escape(label)}</text>${rear?`<text x="0" y="${h*.07+font*2}" text-anchor="middle" font-family="monospace" font-size="${font*.68}">${escape(tile.id)}</text>`:''}</g>`;
  }).join('')}</svg>`;
}
const limit=128*1024*1024;
function checkAbort(signal){if(signal?.aborted)throw new DOMException('Export cancelled','AbortError');}
const yieldOnce=()=>new Promise(resolve=>setTimeout(resolve,0));
export async function buildPackage(project,{onProgress=()=>{},signal,packed=false}={}) {
  const p=validateProject(project),cells=activeCells(p.layout),count=cells.length,[w,d]=footprintDimensions(p.layout),{columns}=p.layout;
  if(!count)throw Error('No tiles match the current silhouette.');
  const bodyTriangles=generateTile(p,0,0,true).positions.length/9;
  const possibleMark=p.print.engrave&&w>=20&&p.print.nozzle<=.6&&p.shape.baseThickness>=1.35;
  const upperTriangleLimit=bodyTriangles+(possibleMark?570:0);
  if(count*(84+50*upperTriangleLimit+5600)>limit)throw Error('This design exceeds the export memory budget. Reduce the number of tiles or turn off engraving.');
  checkAbort(signal);onProgress(0);
  const files={},parts=[],plates=[];
  const metadata=(tile)=>{
    const paletteIndex=colorIndex(p,tile);
    return {id:tile.id,row:tile.row,column:tile.column,height:tile.height,paletteIndex,color:p.palette.colors[paletteIndex],transform:tile.transform,dimensions:[w,d,tile.height]};
  };
  // Non-packed exports stream each part to its ZIP entry. Packed exports group
  // only metadata at first and hold meshes for just one build plate at a time.
  for(let i=0;i<count;i++){
    checkAbort(signal);const cell=cells[i],row=Math.floor(cell/columns),column=cell%columns;
    const tile=packed?generateTile(p,row,column,true):forPrinting(p,row,column),part=metadata(tile);
    if(!packed){part.filename=`parts/${tile.id}-colour${part.paletteIndex+1}.stl`;part.mark=tile.mark;files[part.filename]=encodeTile(tile);}
    parts.push(part);
    if((i+1)%32===0){onProgress((i+1)/count*(packed?.15:.85));await yieldOnce();}
  }
  if(packed){
    const placements=packPlates(p.print,parts),byId=new Map(parts.map(part=>[part.id,part]));
    let processed=0;
    for(const plate of placements){
      const filename=`plates/plate-${String(plate.index).padStart(3,'0')}-colour${plate.paletteIndex+1}.3mf`;
      const meshes=new Map();let triangles=0;
      for(const entry of plate.parts){
        checkAbort(signal);const part=byId.get(entry.id),tile=forPrinting(p,part.row,part.column);
        triangles+=tile.positions.length/9;
        if(triangles>280000)throw Error('A plate has too many triangles to encode at once. Increase spacing or turn off engraving.');
        meshes.set(tile.id,tile);part.mark=tile.mark;part.plate=plate.index;part.filename=filename;part.printOrigin=[entry.x,entry.y,0];
        if(++processed%32===0){onProgress(.15+processed/count*.7);await yieldOnce();}
      }
      checkAbort(signal);files[filename]=encodePlate(plate,meshes,`${p.title} — plate ${plate.index}`);
      plates.push({filename,number:plate.index,paletteIndex:plate.paletteIndex,color:p.palette.colors[plate.paletteIndex],parts:plate.parts});await yieldOnce();
    }
  }
  checkAbort(signal);
  const printer=PRINTERS.find(item=>item.id===p.print.preset)?.name??'Custom';
  const unmarked=parts.filter(part=>!part.mark.marked).length;
  files['project.json']=strToU8(JSON.stringify(p,null,2));
  files['manifest.json']=strToU8(JSON.stringify({units:'mm',view:'front (+Z)',projectVersion:p.schemaVersion,generatorVersion:p.generatorVersion,printer:{...p.print,name:printer},unmarked,parts,...(packed?{plates}:{})}));
  files['assembly.svg']=strToU8(assemblySVG(p,parts));
  files['assembly-rear.svg']=strToU8(assemblySVG(p,parts,{rear:true}));
  files['README.txt']=strToU8(`PURAGAMI — ${p.title}\n\nMillimetres throughout. Keep part IDs through printing and assembly. Recessed six-digit marks, when enabled and feasible, encode row then column (e.g. 001002 = R01-C02). The arrow points to local +Y. Match each mark and arrow to assembly-rear.svg with the back facing you and top up, or use assembly.svg for the front. ${unmarked} part(s) are unmarked; label them as they come off the plate using filenames/manifest and placement coordinates. Marks are not tested on physical hardware.\n\n${packed?`Packed generic 3MF geometry for ${printer} (${p.print.bedX} × ${p.print.bedY} × ${p.print.bedZ} mm). Open each 3MF as geometry in your slicer, select your real printer/profile and corresponding filament colour from the manifest, and verify plate origin, keep-outs, brims, support and clearances before slicing. No vendor settings or G-code are included.`:'STL has no unit or colour fields. Import in mm. Colour assignments and local-to-assembly transforms are in the manifest.'}\n`);
  onProgress(.95);await yieldOnce();checkAbort(signal);
  const output=zipSync(files,{level:1});
  if(output.byteLength>limit)throw Error('Package exceeds 128 MiB.');
  checkAbort(signal);onProgress(1);return output;
}
