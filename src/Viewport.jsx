import React, { Component, forwardRef, useEffect, useImperativeHandle, useMemo, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { BufferGeometry, BufferAttribute, Color, EdgesGeometry } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { colorIndex } from './engine/project.js';

function Controls({panel,mode,fitToken}) {
  const {camera,gl,invalidate}=useThree();
  const controls=useMemo(()=>new OrbitControls(camera,gl.domElement),[camera,gl]);
  useEffect(()=>{controls.connect(gl.domElement);controls.enableDamping=false;controls.addEventListener('change',invalidate);controls.minDistance=10;return()=>{controls.removeEventListener('change',invalidate);controls.dispose();};},[controls,invalidate]);
  useEffect(()=>{
    if(!panel)return;
    const size=Math.max(panel.width,panel.height,100),aspect=gl.domElement.clientWidth/Math.max(1,gl.domElement.clientHeight);
    const distance=size*1.6/Math.min(1,aspect);
    camera.up.set(0,1,0);
    if(mode==='front')camera.position.set(0,0,distance);
    else if(mode==='side')camera.position.set(distance,0,panel.depth*.5);
    else camera.position.set(size*.78,-size*.85,distance*.88);
    controls.target.set(0,0,panel.depth*.3);camera.near=.1;camera.far=size*100;camera.updateProjectionMatrix();controls.update();invalidate();
  },[camera,controls,gl,invalidate,panel?.width,panel?.height,mode,fitToken]);
  return null;
}
function Chunk({panel,start,end,project,onSelect}) {
  const invalidate=useThree(s=>s.invalidate);
  const geometry=useMemo(()=>{
    const first=panel.tiles[start],last=panel.tiles[end-1],g=new BufferGeometry();
    g.setAttribute('position',new BufferAttribute(panel.positions.slice(first.start*3,(last.start+last.count)*3),3));g.computeVertexNormals();g.computeBoundingSphere();return g;
  },[panel,start,end]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  useEffect(()=>{
    const colors=new Float32Array(geometry.attributes.position.count*3),c=new Color();let vertex=0;
    for(let i=start;i<end;i++){
      const tile=panel.tiles[i];c.set(project.palette.colors[colorIndex(project,tile)]);
      for(let j=0;j<tile.count;j++){colors[vertex++]=c.r;colors[vertex++]=c.g;colors[vertex++]=c.b;}
    }
    geometry.setAttribute('color',new BufferAttribute(colors,3));invalidate();
  },[geometry,project.palette,panel,start,end,invalidate]);
  const edges=useMemo(()=>project.view.edges?new EdgesGeometry(geometry,25):null,[geometry,project.view.edges]);
  useEffect(()=>()=>edges?.dispose(),[edges]);
  return <group><mesh geometry={geometry} onClick={event=>{
    event.stopPropagation();const globalVertex=panel.tiles[start].start+event.faceIndex*3;
    const tile=panel.tiles.slice(start,end).find(t=>globalVertex>=t.start&&globalVertex<t.start+t.count);if(tile)onSelect(tile);
  }}><meshStandardMaterial vertexColors roughness={.78} metalness={0}/></mesh>{edges&&<lineSegments geometry={edges}><lineBasicMaterial color="#544237" transparent opacity={.25}/></lineSegments>}</group>;
}
function Selection({panel,selectedId}) {
  const tile=panel?.tiles.find(t=>t.id===selectedId);
  const geometry=useMemo(()=>{
    if(!tile)return null;
    const g=new BufferGeometry();g.setAttribute('position',new BufferAttribute(panel.positions.slice(tile.start*3,(tile.start+tile.count)*3),3));const edges=new EdgesGeometry(g);g.dispose();return edges;
  },[panel,tile]);
  useEffect(()=>()=>geometry?.dispose(),[geometry]);
  return geometry?<lineSegments geometry={geometry} renderOrder={10}><lineBasicMaterial color="#422d22" depthTest={false}/></lineSegments>:null;
}
const Scene=forwardRef(function Scene({project,panel,onSelect,selectedId,cameraMode,fitToken},ref){
  const {gl,scene,camera,invalidate}=useThree();
  useImperativeHandle(ref,()=>({capture(){
    gl.render(scene,camera);
    gl.domElement.toBlob(blob=>{if(!blob)return;const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='relief-study.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);},'image/png');
  }}),[gl,scene,camera]);
  useEffect(()=>{invalidate();},[project.view.lightAngle,invalidate]);
  const a=project.view.lightAngle*Math.PI/180,d=panel?Math.max(panel.width,panel.height)*2:1000;
  const chunks=[];if(panel)for(let i=0;i<panel.tiles.length;i+=256)chunks.push(<Chunk key={`${i}-${panel.count}`} panel={panel} start={i} end={Math.min(panel.tiles.length,i+256)} project={project} onSelect={onSelect}/>);
  return <><color attach="background" args={[project.view.background]}/><ambientLight intensity={1.1}/><directionalLight position={[Math.cos(a)*d,Math.sin(a)*d,d*1.4]} intensity={2.5}/><directionalLight position={[-d,-d,d*.8]} intensity={.35}/>{chunks}<Selection panel={panel} selectedId={selectedId}/><Controls panel={panel} mode={cameraMode} fitToken={fitToken}/></>;
});
class SceneBoundary extends Component {
  state={error:false};static getDerivedStateFromError(){return {error:true};}
  render(){return this.state.error?<div className="graphics-fallback" role="alert"><strong>3D preview unavailable</strong><p>Enable hardware acceleration or use a browser with WebGL2. You can still edit, save and export your design.</p></div>:this.props.children;}
}
const Viewport=forwardRef(function Viewport(props,ref){
  const [contextLost,setContextLost]=useState(false),[recovery,setRecovery]=useState(0);
  return <div className="viewport" data-testid="viewport"><SceneBoundary key={recovery}><Canvas frameloop="demand" dpr={[1,1.5]} camera={{fov:38,position:[800,-800,1300],near:.1,far:100000}} gl={{antialias:true,preserveDrawingBuffer:false}} onCreated={({gl})=>{
    const canvas=gl.domElement;
    canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();setContextLost(true);},{once:true});
  }} onPointerMissed={()=>props.onSelect(null)} fallback={<div className="graphics-fallback">WebGL2 is unavailable. Saving and exporting remain available.</div>}><Scene {...props} ref={ref}/></Canvas></SceneBoundary>{contextLost&&<div className="graphics-fallback" role="alert"><strong>Graphics context lost</strong><p>Your project is preserved.</p><button type="button" onClick={()=>{setContextLost(false);setRecovery(n=>n+1);}}>Restore preview</button></div>}</div>;
});
export default Viewport;
