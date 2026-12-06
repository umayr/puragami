import { BufferGeometry, BufferAttribute, Mesh } from 'three';
import { STLExporter } from 'three/addons/exporters/STLExporter.js';
import { zipSync, strToU8 } from 'fflate';
import { validateProject, colorIndex, dimensions } from '../engine/project.js';
import { generateTile, validateMesh } from '../engine/geometry.js';

function encodeTile(tile) {
  const check=validateMesh(tile.positions);
  if(!check.valid)throw Error(`${tile.id}: ${check.errors.join('; ')}`);
  const geometry=new BufferGeometry();geometry.setAttribute('position',new BufferAttribute(tile.positions,3));
  const mesh=new Mesh(geometry);
  try {const data=new STLExporter().parse(mesh,{binary:true});return new Uint8Array(data.buffer,data.byteOffset,data.byteLength);}
  finally {geometry.dispose();mesh.material.dispose();}
}
export function tileSTL(project,row,column){return encodeTile(generateTile(validateProject(project),row,column,true));}
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
export function assemblySVG(project,tiles) {
  const p=validateProject(project),{width,height}=dimensions(p),{tileSize:s,gap}=p.layout;
  const margin=Math.max(15,s*.5),font=Math.min(4,s*.12);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width+margin*2}mm" height="${height+margin*2}mm" viewBox="${-margin} ${-margin} ${width+margin*2} ${height+margin*2}"><title>${escape(p.title)} — assembly map</title><rect x="${-margin}" y="${-margin}" width="${width+2*margin}" height="${height+2*margin}" fill="white"/><text x="0" y="${-margin*.35}" font-family="sans-serif" font-size="${Math.min(margin*.35,6)}">Front view (+Z), top ↑ · mm · ${escape(p.title)}</text>${tiles.map(tile=>{
    const index=tile.paletteIndex??colorIndex(p,tile),x=tile.column*(s+gap),y=tile.row*(s+gap),color=p.palette.colors[index];
    const matrix=tile.transform,angle=matrix?Math.round(Math.atan2(matrix[1],matrix[0])*180/Math.PI):0;
    return `<g transform="translate(${x} ${y})"><rect width="${s}" height="${s}" fill="${color}" stroke="#555" stroke-width="0.15"/><rect x="0" y="${s*.67}" width="${s}" height="${s*.33}" fill="white" fill-opacity="0.85"/><text x="${s/2}" y="${s*.88}" text-anchor="middle" font-family="sans-serif" font-size="${font}">${escape(tile.id)}</text><path d="M ${s*.5} ${s*.54} V ${s*.18} m ${-s*.09} ${s*.1} l ${s*.09} ${-s*.1} l ${s*.09} ${s*.1}" fill="none" stroke="#222" stroke-width="${s*.018}" transform="rotate(${-angle} ${s/2} ${s/2})"/></g>`;
  }).join('')}</svg>`;
}
function checkAbort(signal){if(signal?.aborted)throw new DOMException('Export cancelled','AbortError');}
export async function buildPackage(project,{onProgress=()=>{},signal}={}) {
  const p=validateProject(project),{count}=dimensions(p),triangles=p.shape.family==='peak'?14:20;
  const perFile=84+50*triangles;
  if(perFile>8*1024*1024||count*(perFile+4096)>128*1024*1024)throw Error('Export exceeds safe download limits. Reduce the grid size.');
  checkAbort(signal);onProgress(0);
  const files={},parts=[];
  for(let i=0;i<count;i++) {
    checkAbort(signal);
    const row=Math.floor(i/p.layout.columns),column=i%p.layout.columns,tile=generateTile(p,row,column,true),paletteIndex=colorIndex(p,tile);
    const filename=`parts/${tile.id}-colour${paletteIndex+1}.stl`;
    files[filename]=encodeTile(tile);
    parts.push({id:tile.id,filename,row,column,height:tile.height,paletteIndex,color:p.palette.colors[paletteIndex],transform:tile.transform,dimensions:[p.layout.tileSize,p.layout.tileSize,tile.height]});
    if((i+1)%32===0){onProgress((i+1)/count*.9);await new Promise(resolve=>setTimeout(resolve,0));}
  }
  checkAbort(signal);
  files['project.json']=strToU8(JSON.stringify(p,null,2));
  files['manifest.json']=strToU8(JSON.stringify({units:'mm',view:'front (+Z)',projectVersion:1,generatorVersion:1,parts},null,2));
  files['assembly.svg']=strToU8(assemblySVG(p,parts));
  files['README.txt']=strToU8(`RELIEF STUDIO — ${p.title}\n\nAll numeric STL coordinates are MILLIMETRES. STL itself stores no unit or colour metadata.\nPrint each part flat, with its back on Z=0. Parts are unrotated in their own local XY space; the manifest maps local coordinates to the assembled panel. Match the printed part ID and upward orientation to assembly.svg (viewed from the front, +Z). Colours are in manifest.json, not the STL.\nThese independent tiles are not a fused backing panel. Mounting hardware is not included. Inspect every part in your slicer, check build volume, minimum features and material settings. Sharp tips depend on printer resolution. No physical printing or mounting-strength guarantee.\n`);
  onProgress(.95);await new Promise(resolve=>setTimeout(resolve,0));checkAbort(signal);
  // Compression runs in the owned export worker; cancellation can terminate that worker.
  const output=zipSync(files,{level:1});
  if(output.byteLength>128*1024*1024)throw Error('Package exceeds 128 MiB.');
  checkAbort(signal);onProgress(1);return output;
}
