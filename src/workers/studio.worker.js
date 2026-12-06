import { validateProject, dimensions } from '../engine/project.js';
import { generateTile } from '../engine/geometry.js';
let latestRevision=0;
const yieldTask=()=>globalThis.scheduler?.yield ? globalThis.scheduler.yield() : new Promise(resolve=>setTimeout(resolve,0));
async function generate(project,revision,geometryKey) {
  const p=validateProject(project),d=dimensions(p),vertices=p.shape.family==='peak'?42:60;
  const positions=new Float32Array(d.count*vertices*3),tiles=[];
  let cursor=0;
  for(let i=0;i<d.count;i++){
    if(revision!==latestRevision)return;
    const row=Math.floor(i/p.layout.columns),column=i%p.layout.columns,tile=generateTile(p,row,column,true),m=tile.transform,start=cursor/3;
    for(let j=0;j<tile.positions.length;j+=3){const x=tile.positions[j],y=tile.positions[j+1];positions[cursor++]=m[0]*x+m[4]*y+m[12];positions[cursor++]=m[1]*x+m[5]*y+m[13];positions[cursor++]=tile.positions[j+2];}
    const {positions:unused,...metadata}=tile;tiles.push({...metadata,start,count:vertices});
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
      if(data.kind==='package'){
        bytes=await buildPackage(data.project,{onProgress:progress=>self.postMessage({type:'progress',id:data.id,progress})});filename=`${data.filename}-parts.zip`;mime='application/zip';
      }else{bytes=tileSTL(data.project,data.row,data.column);filename=`R${String(data.row+1).padStart(2,'0')}-C${String(data.column+1).padStart(2,'0')}.stl`;mime='model/stl';}
      self.postMessage({type:'download',id:data.id,bytes,filename,mime},[bytes.buffer]);
    }
  }catch(error){self.postMessage({type:'error',revision:data.type==='generate'?data.revision:undefined,id:data.id,message:error.message||'Generation failed'});}
};
