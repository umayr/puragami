const positive=n=>Number.isFinite(n)&&n>0;
export const PLATE_GROUPS=[['color','By colour · one filament per plate'],['mixed','Mixed colours · multi-filament'],['row','By assembly row'],['height','By height band']];

/** Deterministic shelf packing in coordinates relative to the printable origin. */
export function packPlates(print,parts,{group='color',heightBand=10,reserve=0}={}) {
  if(!print||!Array.isArray(parts))throw TypeError('Print dimensions and parts are required.');
  if(!PLATE_GROUPS.some(([id])=>id===group))throw Error('Unknown plate grouping.');
  if(!positive(heightBand)||heightBand>200||!Number.isFinite(reserve)||reserve<0||reserve>500)throw Error('Invalid height band or reserved space.');
  for(const key of ['bedX','bedY','bedZ'])if(!positive(print[key]))throw RangeError(`${key} must be positive and finite`);
  for(const key of ['margin','spacing'])if(!Number.isFinite(print[key])||print[key]<0)throw RangeError(`${key} must be finite and non-negative`);
  const {margin,spacing}=print,right=print.bedX-margin-reserve,top=print.bedY-margin,groups=new Map();
  const obstacles=(print.keepOuts??[]).map(({x,y,w,h})=>({left:x-spacing,right:x+w+spacing,bottom:y-spacing,top:y+h+spacing}));
  for(const part of parts){
    if(!part||!Array.isArray(part.dimensions)||part.dimensions.length!==3||!part.dimensions.every(positive)||!Number.isInteger(part.paletteIndex)||part.paletteIndex<0)throw Error(`Invalid part ${part?.id??''}`);
    const [w,d,h]=part.dimensions;
    if(w>right-margin||d>top-margin||h>print.bedZ)throw RangeError(`Part ${part.id} does not fit the build volume with the selected margin and reserve.`);
    const key=group==='color'?part.paletteIndex:group==='row'?part.row:group==='height'?Math.floor(h/heightBand):0;
    if(!Number.isInteger(key)||key<0)throw Error(`Invalid group for ${part.id}`);
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(part);
  }
  const result=[];
  for(const [key,bucket] of groups){
    let plate=null,x=margin,y=margin,rowDepth=0,nextClearY=Infinity,colors;
    const begin=()=>{
      const tag=group==='color'?`colour${key+1}`:group==='row'?`row${String(key+1).padStart(2,'0')}`:group==='height'?`height${key*heightBand}-${(key+1)*heightBand}`:'mixed';
      const label=group==='color'?`Colour ${key+1}`:group==='row'?`Row ${key+1}`:group==='height'?`${key*heightBand}–${(key+1)*heightBand} mm`:'Mixed colours';
      colors=new Set();plate={index:result.length+1,group,key,tag,label,paletteIndex:group==='color'?key:null,paletteIndices:[],parts:[]};result.push(plate);x=y=margin;rowDepth=0;nextClearY=Infinity;
    };
    for(const part of bucket){
      const [w,d]=part.dimensions;if(!plate)begin();
      while(true){
        if(y+d>top){
          if(!plate.parts.length)throw Error(`No usable area on the plate fits ${part.id}. Reduce margin, reserve or part size.`);
          begin();continue;
        }
        if(x+w>right){
          // If no part was placed, try the first height where a blocking
          // keep-out ends instead of skipping a whole part-height of bed.
          y=rowDepth>0?y+rowDepth+spacing:Math.min(y+d+spacing,nextClearY);
          x=margin;rowDepth=0;nextClearY=Infinity;continue;
        }
        const hit=obstacles.find(o=>x<o.right&&x+w>o.left&&y<o.top&&y+d>o.bottom);
        if(hit){nextClearY=Math.min(nextClearY,hit.top);x=hit.right;continue;}
        plate.parts.push({id:part.id,x,y});
        if(!colors.has(part.paletteIndex)){colors.add(part.paletteIndex);plate.paletteIndices.push(part.paletteIndex);}
        x+=w+spacing;rowDepth=Math.max(rowDepth,d);break;
      }
    }
  }
  return result;
}

/** A single-colour plate can reuse filament 1; mixed groups require explicit, distinct slots. */
export function validateFilaments(parts,template,mapping={},group='color'){
  if(!template)return {};
  const used=[...new Set(parts.map(part=>part.paletteIndex))];
  const slots=Object.fromEntries(used.map(index=>{
    const slot=Number(mapping[index]??(group==='color'||used.length===1?1:NaN));
    if(!Number.isInteger(slot)||slot<1||slot>template.slots.length)throw Error(`Assign colour ${index+1} to a configured filament slot in your template.`);
    return [index,slot];
  }));
  if(group!=='color'&&new Set(Object.values(slots)).size<used.length)throw Error('Mixed-colour grouping needs a different filament slot for each used colour. Choose By colour to swap filament between plates.');
  return slots;
}