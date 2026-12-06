import { dimensions, validateProject } from './project.js';

const clamp = x => Math.max(0, Math.min(1, x));
const mix = (a,b,t) => a+(b-a)*t;
function hash(x,y,seed) {
  let n = Math.imul(x,374761393)^Math.imul(y,668265263)^seed;
  n = Math.imul(n^(n>>>13),1274126177);
  return ((n^(n>>>16))>>>0)/4294967295;
}
function noise(x,y,seed) {
  const ix=Math.floor(x), iy=Math.floor(y), fx=x-ix, fy=y-iy;
  const sx=fx*fx*(3-2*fx), sy=fy*fy*(3-2*fy);
  return mix(mix(hash(ix,iy,seed),hash(ix+1,iy,seed),sx),mix(hash(ix,iy+1,seed),hash(ix+1,iy+1,seed),sx),sy);
}
export function fieldValue(project,u,v) {
  const f=project.field, phase=f.phase*Math.PI/180;
  let value;
  if(f.type==='wave') {
    const a=f.angle*Math.PI/180;
    value=.5+.5*Math.sin(((u-.5)*Math.cos(a)+(v-.5)*Math.sin(a))*Math.PI*2*f.frequency+phase);
  } else if(f.type==='rings') {
    value=.5+.5*Math.cos(Math.hypot(u-f.centerX,v-f.centerY)/f.radius*Math.PI*2*f.frequency+phase);
  } else if(f.type==='bulge') {
    value=Math.max(0,1-Math.hypot(u-f.centerX,v-f.centerY)/f.radius)**f.falloff;
  } else {
    let total=0, weight=0, amp=1, freq=f.frequency;
    for(let i=0;i<f.octaves;i++) { total+=amp*noise(u*freq+17,v*freq+31,(f.seed+i*1013)>>>0);weight+=amp;amp*=.5;freq*=2; }
    value=total/weight;
  }
  return clamp(f.invert?1-value:value);
}
export function generateTile(project,row,column,trusted=false) {
  const p=trusted?project:validateProject(project), {rows,columns,tileSize:s,gap}=p.layout;
  if(!Number.isInteger(row)||row<0||row>=rows||!Number.isInteger(column)||column<0||column>=columns) throw Error('Tile index out of range');
  const value=fieldValue(p,(column+.5)/columns,1-(row+.5)/rows);
  const height=p.shape.minHeight+(p.shape.maxHeight-p.shape.minHeight)*value, b=p.shape.baseThickness;
  const vertices=[[0,0,0],[s,0,0],[s,s,0],[0,s,0],[0,0,b],[s,0,b],[s,s,b],[0,s,b]];
  const faces=[[0,2,1],[0,3,2]];
  for(let i=0;i<4;i++){const j=(i+1)%4;faces.push([i,j,4+j],[i,4+j,4+i]);}
  const cx=s*(.5+p.shape.offsetX), cy=s*(.5+p.shape.offsetY);
  if(p.shape.family==='peak') {
    vertices.push([cx,cy,height]);
    for(let i=0;i<4;i++) faces.push([4+i,4+(i+1)%4,8]);
  } else {
    const a=s*p.shape.taper/2;
    vertices.push([cx-a,cy-a,height],[cx+a,cy-a,height],[cx+a,cy+a,height],[cx-a,cy+a,height]);
    for(let i=0;i<4;i++){const j=(i+1)%4;faces.push([4+i,4+j,8+j],[4+i,8+j,8+i]);}
    faces.push([8,9,10],[8,10,11]);
  }
  const positions=new Float32Array(faces.flatMap(face=>face.flatMap(i=>vertices[i])));
  const width=columns*s+(columns-1)*gap, panelHeight=rows*s+(rows-1)*gap;
  const theta=(p.shape.rotation+(p.shape.alternate&&(row+column)%2?180:0))*Math.PI/180;
  // Rounded quarter-turn coefficients avoid small trigonometric placement drift.
  const co=Math.round(Math.cos(theta))||0, si=Math.round(Math.sin(theta))||0;
  const x=-width/2+column*(s+gap), y=panelHeight/2-s-row*(s+gap);
  const transform=[co,si,0,0,-si,co,0,0,0,0,1,0,x+s/2-co*s/2+si*s/2,y+s/2-si*s/2-co*s/2,0,1];
  return {id:`R${String(row+1).padStart(2,'0')}-C${String(column+1).padStart(2,'0')}`,row,column,height,value,positions,transform};
}
export function validateMesh(positions) {
  const errors=[],min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  if(!positions || positions.length===0 || positions.length%9 || Array.from(positions).some(v=>!Number.isFinite(v))) {
    return {valid:false,errors:['Invalid or non-finite triangle buffer'],volume:0,bounds:{min,max},triangles:0};
  }
  for(let i=0;i<positions.length;i++) {const a=i%3;min[a]=Math.min(min[a],positions[i]);max[a]=Math.max(max[a],positions[i]);}
  const epsilon=Math.max(1e-5,Math.hypot(...max.map((v,i)=>v-min[i]))*1e-7);
  // Canonical solids reuse exactly matching coordinates; quantization welds flat-shading duplicates.
  const key=v=>v.map(x=>Math.round(x/epsilon)).join(',');
  const edges=new Map();let volume=0;
  for(let i=0;i<positions.length;i+=9) {
    const a=Array.from(positions.slice(i,i+3)),b=Array.from(positions.slice(i+3,i+6)),c=Array.from(positions.slice(i+6,i+9));
    const ab=b.map((v,j)=>v-a[j]),ac=c.map((v,j)=>v-a[j]);
    const cross=[ab[1]*ac[2]-ab[2]*ac[1],ab[2]*ac[0]-ab[0]*ac[2],ab[0]*ac[1]-ab[1]*ac[0]];
    if(Math.hypot(...cross)/2<=epsilon**2) errors.push('Degenerate triangle');
    volume+=(a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0]))/6;
    for(const [u,v] of [[a,b],[b,c],[c,a]]) {
      const ku=key(u),kv=key(v),edgeKey=[ku,kv].sort().join('|');
      const edge=edges.get(edgeKey)||{count:0,direction:0};edge.count++;edge.direction+=ku<kv?1:-1;edges.set(edgeKey,edge);
    }
  }
  if([...edges.values()].some(e=>e.count!==2||e.direction!==0)) errors.push('Open/non-manifold edge or inconsistent winding');
  if(volume<=epsilon**3) errors.push('Nonpositive enclosed volume');
  return {valid:errors.length===0,errors:[...new Set(errors)],volume,bounds:{min,max},triangles:positions.length/9};
}
export function generatePanel(project) {
  const p=validateProject(project),d=dimensions(p),tiles=[];
  const verticesPerTile=p.shape.family==='peak'?42:60;
  const positions=new Float32Array(d.count*verticesPerTile*3);
  let cursor=0;
  for(let row=0;row<p.layout.rows;row++) for(let column=0;column<p.layout.columns;column++) {
    const tile=generateTile(p,row,column,true),m=tile.transform,start=cursor/3;
    for(let i=0;i<tile.positions.length;i+=3){const x=tile.positions[i],y=tile.positions[i+1];positions[cursor++]=m[0]*x+m[4]*y+m[12];positions[cursor++]=m[1]*x+m[5]*y+m[13];positions[cursor++]=tile.positions[i+2];}
    const {positions:unused,...metadata}=tile;tiles.push({...metadata,start,count:tile.positions.length/3});
  }
  return {...d,positions,tiles};
}
export function printWarnings(project,tile) {
  const {layout,shape,print}=project,warnings=[];
  if(layout.tileSize>print.bedX||layout.tileSize>print.bedY||tile.height>print.bedZ)warnings.push('Part exceeds the selected printer build volume.');
  if(shape.family==='peak')warnings.push('Sharp peak: tip fidelity depends on nozzle and layer settings.');
  if(shape.family==='taper'&&layout.tileSize*shape.taper<print.minFeature)warnings.push('Top plateau is smaller than your minimum feature advisory.');
  if(shape.baseThickness<print.minFeature)warnings.push('Base thickness is below your minimum feature advisory.');
  return warnings;
}
