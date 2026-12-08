import { PRESETS, reassignColours, validateProject } from '../src/engine/project.js';
import { HEIGHT_MAP_SIZE } from '../src/engine/fields.js';

// These are original editable variants. Capture and link generation consume
// the same validated snapshot; the static gallery never needs React or WebGL.
function study(id, source, title, caption, {layout,shape,field,colors,mode,view,palette}={}){
  const project=structuredClone(PRESETS.find(p=>p.id===source).project);
  project.title=title;
  Object.assign(project.layout,layout);
  Object.assign(project.shape,shape);
  Object.assign(project.field,field);
  Object.assign(project.view,view);
  Object.assign(project.palette,palette);
  if(colors)project.palette.colors=colors;
  return {id,caption,project:validateProject(reassignColours(project,mode))};
}
export const designs=[
  study('porcelain-tide','wind-pleats','Porcelain Tide','Panel-wide waves across square tiles',{
    layout:{rows:12,columns:16,gap:.65},shape:{family:'surface',base:'straight',minHeight:5,maxHeight:36,detail:3},
    field:{type:'wave',frequency:2.7,angle:30,phase:40},colors:['#96bac8'],mode:'solid',view:{background:'#e1e7e7',lightAngle:155},
  }),
  study('cinder-field','triangle-after-rain','Cinder Field','Seeded triangular peaks',{
    layout:{rows:11,columns:23,tileSize:40,gap:1.5},shape:{family:'peak',base:'straight',pose:'scatter',variation:1,minHeight:5,maxHeight:44,offsetX:.08,offsetY:0},
    field:{type:'noise',frequency:2,seed:81},colors:['#e9bb88','#d79960','#b96140','#8c4038','#673339'],view:{background:'#eee1d4',lightAngle:145},
  }),
  study('reef-cups','reef-cups','Reef Cups','Scalloped hexagonal cups with flowing pose',{
    layout:{rows:10,columns:13,tileSize:38,gap:1.6,silhouette:'oval'},shape:{pose:'flow',variation:.85,maxHeight:40,taper:.85,offsetX:0,offsetY:0},
    colors:['#bfe8dc','#7bbaa9','#519a90','#26737b','#215267'],view:{background:'#dce6e0',lightAngle:170},
  }),
  study('coral-shoal','coral-shoal','Coral Shoal','Tilted coral cups packed on irregular cells',{
    colors:['#eee1c7','#e49576','#ce694e','#a73940','#762c47'],palette:{randomAmount:.3,randomStyle:'scatter',randomSeed:525},view:{background:'#ece7df',lightAngle:148},
  }),
  study('sponge-bed','sponge-bed','Sponge Bed','Irregular clusters with real through-pores',{
    shape:{pores:'through'},colors:['#e6ba9e','#d9a183','#c58a72','#b27363'],view:{background:'#ede1d9',lightAngle:150},
  }),
  study('turning-pentagons','turning-pentagons','Turning Pentagons','Twisted polygon caps with open spacing',{
    layout:{rows:10,columns:13,gap:4.2},shape:{pose:'scatter',variation:.62,maxHeight:36},
    colors:['#d4ae8c','#c28568','#9a665d','#72545f','#55485a'],view:{background:'#eadfd8',lightAngle:145},
  }),
  study('orbit','orbiting-helix','Copper Orbit','Helical ramps arranged in a spiral',{
    layout:{rows:13,columns:13,silhouette:'oval',tileSize:32,gap:1.2},shape:{maxHeight:38},
    colors:['#efd4a8','#dfaf76','#b8744d','#8d4f3d','#6b4039'],view:{background:'#eee6d9',lightAngle:125},
  }),
  study('islands','island-atlas','Island Atlas','Masked grid of organic cushions',{
    layout:{rows:18,columns:22,tileSize:27},shape:{pose:'scatter',variation:.7,maxHeight:34},
    colors:['#d4c9a8','#abb485','#819563','#617c58','#405c4d'],view:{background:'#e7e7dd',lightAngle:160},
  }),
  study('basalt','paper-current','Basalt Pleats','Directionally aligned ridges in staggered hexagons',{
    layout:{rows:12,columns:16,footprint:'hex',gap:1.2},shape:{family:'ridge',taper:.62,ridge:.75,pose:'flow',variation:.85,rotation:14,minHeight:6,maxHeight:44},
    field:{angle:68,frequency:2.15,warp:1.3},colors:['#a0a8b2','#7c899d','#606d85','#4a5369','#31374b'],view:{background:'#d9dce3',lightAngle:140},
  }),
  study('pebble-circles','pebble-circles','Pebble Circles','Round bases in a staggered radial composition',{
    layout:{rows:12,columns:15},colors:['#d6d6bf','#b5bdad','#8c9e94','#65877c','#426962'],view:{background:'#dee3d9',lightAngle:136},
  }),
  study('terrace-basin','surface-folds','Terrace Basin','An original height map with seven contour bands',{
    layout:{rows:14,columns:15,footprint:'hex',gap:.7},shape:{maxHeight:39},
    field:{type:'height-map',levels:7,heightMap:Array.from({length:HEIGHT_MAP_SIZE**2},(_,i)=>{
      const x=i%HEIGHT_MAP_SIZE/(HEIGHT_MAP_SIZE-1),y=Math.floor(i/HEIGHT_MAP_SIZE)/(HEIGHT_MAP_SIZE-1);
      const v=.55+.36*Math.sin(13*Math.hypot(x-.43,y-.42)-2*Math.cos(6*y))+.09*Math.sin(10*x+6*y);
      return Math.round(Math.max(0,Math.min(1,v))*15).toString(16);
    }).join('')},
    colors:['#d7dcd7','#9ca999','#7a8e78','#52766a','#344f46'],view:{background:'#e1dfd3',lightAngle:152},
  }),
  study('pool','rain-on-stone','Still Pool','A continuous interference pattern on hexagonal cells',{
    layout:{rows:13,columns:14,footprint:'hex',silhouette:'diamond',gap:.7},shape:{family:'surface',minHeight:5,maxHeight:55,detail:3},
    field:{type:'ripple',frequency:1.68,warp:.4,phase:25},colors:['#64787f','#819ba0','#a2b8b9'],view:{background:'#e1e8e5',lightAngle:168},
  }),
];
