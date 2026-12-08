// Deterministic per-cell keys; masking and traversal order never change the sample.
export function cellRandom(seed,row,column,salt){
  let hash=seed^Math.imul(row+1,0x9e3779b1)^Math.imul(column+1,0x85ebca77)^Math.imul(salt,0xc2b2ae3d);
  hash=Math.imul(hash^(hash>>>16),0x7feb352d);
  hash=Math.imul(hash^(hash>>>15),0x846ca68b);
  return ((hash^(hash>>>16))>>>0)/4294967296;
}

// Explicit channels are stable across releases or parameter reordering. The last
// value is the maximum deviation at full strength, in the parameter's own units.
const CHANNELS=[
  ['baseInset',1,.02,.22,.065], ['baseThickness',2,.2,20,.7],
  ['taper',3,.05,.95,.24], ['offsetX',4,-.45,.45,.16], ['offsetY',5,-.45,.45,.16],
  ['ridge',6,.05,.9,.19], ['cupDepth',7,.1,.85,.24], ['lobes',8,3,12,3],
  ['strength',9,.1,1,.26], ['twist',10,-60,60,25], ['curve',11,.25,2.5,.5],
  ['rimThickness',14,.6,5,.35], ['rimTilt',15,0,.85,.25],
];

export function tileVariation(shape,row,column,value){
  const amount=shape.paramVariation;
  if(!amount)return {shape,value,rotationDelta:0};
  const varied={...shape},surface=shape.family==='surface';
  const signed=channel=>2*cellRandom(shape.paramSeed,row,column,channel)-1;
  const change=(base,channel,min,max,span)=>{
    // Fit the random amplitude into the available interval before sampling. A
    // slider at a limit still moves inward rather than clipping half the cells.
    const lo=Math.max(min,base-span),hi=Math.min(max,base+span);
    return base+amount*((lo+hi)/2-base+signed(channel)*(hi-lo)/2);
  };
  for(const [key,channel,min,max,span] of CHANNELS){
    if(surface&&channel>2)break;
    if(channel>=14&&shape.family!=='flared')continue;
    // Keep a nonzero relief without changing a valid imported, near-limit base.
    const limit=key==='baseThickness'?Math.min(max,Math.max(shape.baseThickness,shape.minHeight-.04)):max;
    const sample=change(shape[key],channel,min,limit,span);
    varied[key]=key==='lobes'?Math.round(sample):Math.max(min,Math.min(limit,sample));
  }
  return {shape:varied,value:surface?value:change(value,12,0,1,.24),rotationDelta:surface?0:amount*24*signed(13)};
}
