import {lazy,Suspense,useEffect,useState} from 'react'
import {loadClassFile} from './classroomFileStorage'
import {sharedBuildItems} from './classroomMediaModel'
const ModelView=lazy(()=>import('./NotebookModelView'))
export function ClassAttachment({roomId,file,onImportProject}){
 const [url,setUrl]=useState(''),[build,setBuild]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false)
 useEffect(()=>()=>{if(url)URL.revokeObjectURL(url)},[url])
 async function open(){setBusy(true);setError('');try{const blob=await loadClassFile(roomId,file);if(file.type==='application/x-vex-build+json'){const value=JSON.parse(await blob.text());sharedBuildItems(value);setBuild(value);}setUrl(URL.createObjectURL(blob))}catch(e){setError(e.message)}finally{setBusy(false)}}
 const image=/^image\/(png|jpeg|webp|gif)$/.test(file.type),video=/^video\/(mp4|webm|ogg|quicktime)$/.test(file.type),audio=/^audio\//.test(file.type)
 return <article className="cl-attachment"><strong>{file.name}</strong><small>{(file.size/1024).toFixed(0)} KB</small>{!url?<button type="button" disabled={busy} onClick={open}>{busy?'Loading…':'Open attachment'}</button>:<><a href={url} download={file.name}>Download</a>{build&&onImportProject&&<button disabled={busy} onClick={async()=>{setBusy(true);try{await onImportProject(build)}catch(e){setError(e.message)}finally{setBusy(false)}}}>Save a copy to my projects</button>}{image&&<img src={url} alt={file.name}/ >}{video&&<video src={url} controls/>}{audio&&<audio src={url} controls/>}{build&&<div className="cl-build-preview"><Suspense fallback={<p>Loading build…</p>}><ModelView object={{items:sharedBuildItems(build),label:build.name}} onClose={()=>setBuild(null)}/></Suspense></div>}</>}{error&&<p role="alert">{error}</p>}</article>
}
