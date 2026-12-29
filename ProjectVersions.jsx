import {useEffect,useState} from 'react'
import {collection,doc,limit,onSnapshot,orderBy,query} from './moderatedFirestore'
import {db} from './firebase'
import {saveProjectVersion,restoreProjectVersion} from './projectVersions.js'
import './ProjectVersions.css'

export default function ProjectVersions({project,user,flush,onClose,readOnly=false}){
 const [versions,setVersions]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[busy,setBusy]=useState(false),[label,setLabel]=useState(''),[confirm,setConfirm]=useState(null)
 const owner=project.ownerUid||user?.uid
 useEffect(()=>{
  if(!owner||!user){setLoading(false);setError('Sign in to use saved project history.');return}
  return onSnapshot(query(collection(db,'users',owner,'projects',project.id,'versions'),orderBy('createdAt','desc'),limit(100)),snap=>{setVersions(snap.docs.map(d=>({id:d.id,...d.data()})));setLoading(false)},e=>{setError(e.message);setLoading(false)})
 },[owner,project.id,user?.uid])
 const run=async(action)=>{setBusy(true);setError('');try{if(!await flush())throw new Error('Wait for your current build to finish saving, then try again.');await action(doc(db,'users',owner,'projects',project.id));setConfirm(null);return true}catch(e){setError(e.message);return false}finally{setBusy(false)}}
 return <div className="project-versions-backdrop"><section className="project-versions" role="dialog" aria-modal="true" aria-label="Version history">
  <header><h2>Version history</h2><button disabled={busy} onClick={onClose} aria-label="Close version history">×</button></header>
  <p>Every successful autosave creates a version automatically. You can also save named versions. History starts with this update. Showing the latest 100 versions.</p>
  {!readOnly&&<form onSubmit={e=>{e.preventDefault();run(ref=>saveProjectVersion(ref,user.uid,label||'Named checkpoint')).then(ok=>{if(ok)setLabel('')})}}><input autoFocus aria-label="Version name" placeholder="Name this version…" maxLength={120} value={label} onChange={e=>setLabel(e.target.value)}/><button disabled={busy||!user}>Save version</button></form>}
  {error&&<p role="alert">{error}</p>}
  {loading?<p>Loading versions…</p>:!versions.length?<p>No saved versions yet. Save a version above, or keep building.</p>:<ol>{versions.map(v=><li key={v.id}><div><strong>{v.label}</strong><small>{v.createdAt?.toDate?.().toLocaleString()||'Saving…'} · {v.partCount} parts · revision {v.revision}</small></div><button disabled={busy||readOnly} onClick={()=>setConfirm(v)}>Restore</button></li>)}</ol>}
  {confirm&&<div className="version-restore-backdrop"><aside role="alertdialog" aria-modal="true" aria-label="Restore saved version"><h3>Restore “{confirm.label}”?</h3><p>This replaces the current build, electronics and code. A backup of the current version will be saved first.</p>{error&&<p role="alert">{error}</p>}<button autoFocus disabled={busy} onClick={()=>run(ref=>restoreProjectVersion(ref,confirm.id,user.uid)).then(ok=>{if(ok)onClose()})}>{busy?'Restoring…':'Restore version'}</button><button disabled={busy} onClick={()=>setConfirm(null)}>Cancel</button></aside></div>}
  {busy&&<p role="status">Saving…</p>}
 </section></div>
}
