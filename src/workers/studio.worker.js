import { validateProject, dimensions } from '../engine/project.js';
import { generateTile, placeTile } from '../engine/geometry.js';
let latestRevision=0;
const yieldTask=()=>globalThis.scheduler?.yield ? globalThis.scheduler.yield() : new Promise(resolve=>setTimeout(resolve,0));
async function generate(project,revision,geometryKey) {
  const p=validateProject(project),d=dimensions(p),first=generateTile(p,0,0,true),stride=first.positions.length;
  const positions=new Float32Array(d.count*stride),tiles=[];
  for(let i=0;i<d.count;i++){
    if(revision!==latestRevision)return;
    const row=Math.floor(i/p.layout.columns),column=i%p.layout.columns;
    tiles.push(placeTile(i===0?first:generateTile(p,row,column,true),positions,i*stride));
    if((i+1)%64===0)await yieldTask();
  }
  if(revision===latestRevision)self.postMessage({type:'panel',revision,geometryKey,panel:{...d,positions,tiles}},[positions.buffer]);
}
self.onmessage=async({data})=>{
  try {
    if(data.type==='generate'){latestRevision=data.revision;await generate(data.project,data.revision,data.geometryKey);}
    if(data.type==='export'){
      const {tileSTL,buildPackage}=await import('../export/fabrication.js');
      let bytes,filename,mime;
      if(data.kind==='package'||data.kind==='plates'){
        const packed=data.kind==='plates';
        bytes=await buildPackage(data.project,{packed,onProgress:progress=>self.postMessage({type:'progress',id:data.id,progress})});filename=`${data.filename}-${packed?'printer-plates':'parts'}.zip`;mime='application/zip';
      }else{bytes=tileSTL(data.project,data.row,data.column);filename=`R${String(data.row+1).padStart(2,'0')}-C${String(data.column+1).padStart(2,'0')}.stl`;mime='model/stl';}
      self.postMessage({type:'download',id:data.id,bytes,filename,mime},[bytes.buffer]);
    }
  }catch(error){self.postMessage({type:'error',revision:data.type==='generate'?data.revision:undefined,id:data.id,message:error.message||'Generation failed'});}
};
