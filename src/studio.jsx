import { useCallback, useEffect, useRef, useState } from 'react';
import { createDefaultProject, parseProject, validateProject } from './engine/project.js';

async function database() {
  return new Promise((resolve,reject)=>{
    if(!globalThis.indexedDB)return reject(Error('Local storage is unavailable'));
    const request=indexedDB.open('relief-studio',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('projects');
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error||Error('Local storage is unavailable'));
    request.onblocked=()=>reject(Error('Local storage is blocked by another tab'));
  });
}
let saveQueue=Promise.resolve();
async function storedProject(project,stillCurrent=()=>true) {
  const db=await database();
  if(project&&!stillCurrent()){db.close();return;}
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('projects',project?'readwrite':'readonly'),store=tx.objectStore('projects');
    const request=project?store.put(project,'autosave'):store.get('autosave');let result,exists=false;
    if(!project){const key=store.getKey('autosave');key.onsuccess=()=>{exists=key.result!==undefined;};}
    request.onsuccess=()=>{result=request.result;};
    tx.oncomplete=()=>{db.close();resolve(project?result:{exists,value:result});};
    tx.onerror=()=>{db.close();reject(tx.error||request.error||Error('Local save failed'));};
    tx.onabort=()=>{db.close();reject(tx.error||Error('Local save failed'));};
  });
}
export function useProject(initialProject=null) {
  const [project,setProject]=useState(()=>initialProject??createDefaultProject()),[saveState,setSaveState]=useState(initialProject?'Shared copy':'Loading'),[hydrated,setHydrated]=useState(false),[validationError,setValidationError]=useState(null),[historyTick,setHistoryTick]=useState(0);
  const [recovery,setRecovery]=useState(null),[autosaveBlocked,setAutosaveBlocked]=useState(false);
  const current=useRef(project),history=useRef({past:[],future:[]}),gesture=useRef(null),dirty=useRef(false),saveRevision=useRef(0);
  current.current=project;
  useEffect(()=>{if(initialProject)return;let active=true;storedProject().then(record=>{
    if(!active)return;
    const value=record.value;
    if(record.exists){
      try{const restored=validateProject(value);if(!dirty.current){current.current=restored;setProject(restored);}}
      catch(error){setRecovery({raw:value,hasOriginal:true,message:`The saved project could not be opened: ${error.message}. Its original data has been preserved.`});setAutosaveBlocked(true);setSaveState('Autosave needs recovery');return;}
    }
    setSaveState('Saved locally');
  }).catch(()=>{if(active){setSaveState('Local save unavailable');setAutosaveBlocked(true);setRecovery({raw:null,message:'Local storage could not be read. Editing and project downloads still work. Autosave is paused to protect any existing project.'});}}).finally(()=>{if(active)setHydrated(true);});return()=>{active=false;};},[initialProject]);
  useEffect(()=>{
    if(initialProject||!hydrated||autosaveBlocked)return;
    const revision=++saveRevision.current;setSaveState('Saving');
    const timer=setTimeout(()=>{
      // Opening a database may finish out of order. Serialize complete writes and
      // check revision again before creating the transaction, not just its label.
      saveQueue=saveQueue.catch(()=>{}).then(()=>storedProject(project,()=>revision===saveRevision.current));
      saveQueue.then(()=>{if(revision===saveRevision.current)setSaveState('Saved locally');}).catch(()=>{if(revision===saveRevision.current)setSaveState('Local save unavailable');});
    },450);
    return()=>{clearTimeout(timer);if(saveRevision.current===revision)saveRevision.current++;};
  },[project,hydrated,autosaveBlocked,initialProject]);
  const push=before=>{history.current.past=[...history.current.past.slice(-99),before];history.current.future=[];setHistoryTick(n=>n+1);};
  const apply=useCallback(value=>{
    try {
      const next=validateProject(value),before=current.current;
      if(JSON.stringify(next)===JSON.stringify(before))return;
      if(!gesture.current)push(before);
      current.current=next;dirty.current=true;setProject(next);setValidationError(null);
    }catch(error){setValidationError(error.message);}
  },[]);
  const endEdit=useCallback(()=>{const before=gesture.current;gesture.current=null;if(before&&JSON.stringify(before)!==JSON.stringify(current.current))push(before);},[]);
  const update=useCallback((group,key,value)=>{
    const next=structuredClone(current.current);
    const target=group?next[group]:next;
    target[key]=typeof value==='function'?value(target[key]):value;
    if(group==='print'&&['bedX','bedY','bedZ'].includes(key))next.print.preset='custom';
    apply(next);
  },[apply]);
  const travel=useCallback(direction=>{
    endEdit();const h=history.current,source=direction==='undo'?h.past:h.future,target=direction==='undo'?h.future:h.past;
    if(!source.length)return;
    target.push(current.current);const next=source.pop();current.current=next;dirty.current=true;setProject(next);setValidationError(null);setHistoryTick(n=>n+1);
  },[endEdit]);
  // Complete pointer drags even when released outside an input.
  useEffect(()=>{window.addEventListener('pointerup',endEdit);window.addEventListener('blur',endEdit);return()=>{window.removeEventListener('pointerup',endEdit);window.removeEventListener('blur',endEdit);};},[endEdit]);
  useEffect(()=>{
    const listener=e=>{if(!(e.metaKey||e.ctrlKey)||e.key.toLowerCase()!=='z'||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;e.preventDefault();travel(e.shiftKey?'redo':'undo');};
    window.addEventListener('keydown',listener);return()=>window.removeEventListener('keydown',listener);
  },[travel]);
  void historyTick;
  return {project,update,replace:apply,undo:()=>travel('undo'),redo:()=>travel('redo'),canUndo:history.current.past.length>0,canRedo:history.current.future.length>0,beginEdit:()=>{if(!gesture.current)gesture.current=current.current;},endEdit,saveState,recovery,resumeAutosave:()=>{setRecovery(null);setAutosaveBlocked(false);},validationError,clearValidation:()=>setValidationError(null)};
}
export function downloadBytes(bytes,name,type) {
  const url=URL.createObjectURL(new Blob([bytes],{type})),link=document.createElement('a');
  link.href=url;link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
const filename=title=>(title.trim().replace(/[^a-z0-9_-]+/gi,'-').slice(0,70)||'relief');
export function downloadProject(project){downloadBytes(JSON.stringify(project,null,2),`${filename(project.title)}.puragami.json`,'application/json');}
export async function openProjectFile(file){if(file.size>1048576)throw Error('Project JSON exceeds 1 MiB.');return parseProject(await file.text());}

export function useStudioWorker(project) {
  const [panel,setPanel]=useState(null),[busy,setBusy]=useState(true),[error,setError]=useState(null),[job,setJob]=useState(null),[epoch,setEpoch]=useState(0),[readyKey,setReadyKey]=useState(null);
  const worker=useRef(null),latest=useRef(project),revision=useRef(0),jobSequence=useRef(0),exportJob=useRef(null);
  latest.current=project;
  const geometryKey=JSON.stringify([project.layout,project.shape,project.field]);
  useEffect(()=>{
    let instance;
    try {
      if(!globalThis.Worker)throw Error('Web Workers are unavailable in this browser.');
      instance=new Worker(new URL('./workers/studio.worker.js',import.meta.url),{type:'module'});worker.current=instance;
      instance.onmessage=({data})=>{
        if(data.type==='panel'&&data.revision===revision.current){setPanel(data.panel);setReadyKey(data.geometryKey);setBusy(false);setError(null);}
        if(data.type==='progress'&&data.id===exportJob.current?.id)setJob({label:exportJob.current.label,progress:data.progress});
        if(data.type==='download'&&data.id===exportJob.current?.id){downloadBytes(data.bytes,data.filename,data.mime);exportJob.current=null;setJob(null);}
        if(data.type==='error'){
          if(data.revision!==undefined&&data.revision!==revision.current)return;
          setError(data.message);if(data.id){exportJob.current=null;setJob(null);}else {setBusy(false);setReadyKey(null);}
        }
      };
      const failed=message=>{instance.terminate();if(worker.current===instance)worker.current=null;setReadyKey(null);setError(message);setBusy(false);setJob(null);exportJob.current=null;};
      instance.onerror=event=>{event.preventDefault();failed('The geometry worker stopped. Retry to recover your preview; your project is preserved.');};
      instance.onmessageerror=()=>failed('The worker response could not be read. Retry the preview.');
    }catch(failure){setError(failure.message);setBusy(false);}
    return()=>{instance?.terminate();if(worker.current===instance)worker.current=null;};
  },[epoch]);
  useEffect(()=>{
    if(!worker.current)return;
    setBusy(true);setReadyKey(null);const next=++revision.current;
    const timer=setTimeout(()=>worker.current?.postMessage({type:'generate',revision:next,geometryKey,project:latest.current}),25);
    return()=>clearTimeout(timer);
  },[geometryKey,epoch]);
  const startExport=useCallback((kind,row,column,options)=>{
    if(exportJob.current||!worker.current||readyKey!==geometryKey||busy||error)return;
    const id=`job-${++jobSequence.current}`,snapshot=structuredClone(latest.current),label=kind==='plates'?'Packing printer plates':kind==='package'?'Building print package':'Preparing selected part';
    exportJob.current={id,label};setJob({label,progress:0});setError(null);
    worker.current.postMessage({type:'export',kind,row,column,id,project:snapshot,filename:filename(snapshot.title),options});
  },[readyKey,geometryKey,busy,error]);
  const cancelExport=useCallback(()=>{
    if(!exportJob.current)return;
    worker.current?.terminate();worker.current=null;exportJob.current=null;setJob(null);setEpoch(n=>n+1);
  },[]);
  return {panel,busy,error,canExport:readyKey===geometryKey&&!!worker.current&&!busy&&!error,retry:()=>{exportJob.current=null;setJob(null);setError(null);setEpoch(n=>n+1);},clearError:()=>{setError(null);if(!worker.current||readyKey!==geometryKey)setEpoch(n=>n+1);},job,exportPart:(r,c)=>startExport('part',r,c),exportPackage:()=>startExport('package'),exportPlates:options=>startExport('plates',undefined,undefined,options),cancelExport};
}
