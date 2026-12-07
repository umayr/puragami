import { zipSync } from 'fflate';

const finitePositive = (n) => Number.isFinite(n) && n > 0;
const esc = (s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');

/** Deterministic conservative shelf packing; parts retain caller order within each colour. */
export function packPlates(print, parts) {
  if (!print || !Array.isArray(parts)) throw new TypeError('print and parts are required');
  for (const k of ['bedX','bedY','bedZ']) if (!finitePositive(print[k])) throw new RangeError(`${k} must be positive and finite`);
  for (const k of ['margin','spacing']) if (!Number.isFinite(print[k]) || print[k] < 0) throw new RangeError(`${k} must be finite and non-negative`);
  const groups = new Map();
  for (const p of parts) {
    if (!p || !Array.isArray(p.dimensions) || p.dimensions.length !== 3 || !p.dimensions.every(finitePositive)) throw new RangeError(`Invalid dimensions for part ${p?.id ?? '(unknown)'}`);
    if (!Number.isInteger(p.paletteIndex)) throw new TypeError(`Invalid palette index for part ${p.id}`);
    if (!groups.has(p.paletteIndex)) groups.set(p.paletteIndex, []);
    groups.get(p.paletteIndex).push(p);
  }
  const result=[];
  for (const [paletteIndex, group] of groups) {
    let plate=null, x=print.margin, y=print.margin, rowDepth=0;
    const newPlate=()=>{ plate={index:result.length+1,paletteIndex,parts:[]}; result.push(plate); x=print.margin;y=print.margin;rowDepth=0; };
    for (const p of group) {
      const [w,d,h]=p.dimensions;
      if (h>print.bedZ || w>print.bedX-2*print.margin || d>print.bedY-2*print.margin) throw new RangeError(`Part ${p.id} does not fit the build volume`);
      if (!plate) newPlate();
      if (x+w>print.bedX-print.margin) { x=print.margin; y+=rowDepth+print.spacing; rowDepth=0; }
      if (y+d>print.bedY-print.margin) newPlate();
      plate.parts.push({id:p.id,x,y});
      x+=w+print.spacing; rowDepth=Math.max(rowDepth,d);
    }
  }
  return result;
}

/** Encode one packed plate as a generic 3MF Core package. */
export function encodePlate(plate, partsById, title='Plate') {
  if (!plate || !Array.isArray(plate.parts) || !(partsById instanceof Map)) throw new TypeError('plate and partsById Map are required');
  const objects=[]; const build=[]; let nextId=1;
  for (const placement of plate.parts) {
    const source=partsById.get(placement.id);
    if (!source || !(source.positions instanceof Float32Array) || source.positions.length===0 || source.positions.length%9!==0) throw new TypeError(`Invalid mesh for part ${placement.id}`);
    if (!Number.isFinite(placement.x)||!Number.isFinite(placement.y)) throw new TypeError(`Invalid placement for part ${placement.id}`);
    const verts=[], lookup=new Map(), tris=[];
    for(let i=0;i<source.positions.length;i+=3){
      const x=source.positions[i],y=source.positions[i+1],z=source.positions[i+2];
      if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(z)) throw new TypeError(`Non-finite mesh coordinate for part ${placement.id}`);
      const key=`${x},${y},${z}`; let idx=lookup.get(key);
      if(idx===undefined){idx=verts.length;lookup.set(key,idx);verts.push([x,y,z]);}
      tris.push(idx);
    }
    const id=nextId++;
    const vxml=verts.map(v=>`<vertex x="${v[0]}" y="${v[1]}" z="${v[2]}"/>`).join('');
    let tx=''; for(let i=0;i<tris.length;i+=3) tx+=`<triangle v1="${tris[i]}" v2="${tris[i+1]}" v3="${tris[i+2]}"/>`;
    objects.push(`<object id="${id}" type="model" name="${esc(source.id ?? placement.id)}"><mesh><vertices>${vxml}</vertices><triangles>${tx}</triangles></mesh></object>`);
    build.push(`<item objectid="${id}" transform="1 0 0 0 1 0 0 0 1 ${placement.x} ${placement.y} 0"/>`);
  }
  const model=`<?xml version="1.0" encoding="UTF-8"?><model xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" unit="millimeter" xml:lang="en-US"><metadata name="Title">${esc(title)}</metadata><resources>${objects.join('')}</resources><build>${build.join('')}</build></model>`;
  const files={
    '[Content_Types].xml':new TextEncoder().encode('<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>'),
    '_rels/.rels':new TextEncoder().encode('<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>'),
    '3D/3dmodel.model':new TextEncoder().encode(model)
  };
  return zipSync(files,{level:6});
}
