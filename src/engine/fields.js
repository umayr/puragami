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
