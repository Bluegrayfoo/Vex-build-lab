import {importGalleryProject} from './galleryImport.js'
import {newId} from './browserCompat'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { watchAuth, logoutUser, db, checkAdmin, loadProjects, saveProject } from './firebase'
import { watchGallery, galleryProject, publishGallery, removeGallery } from './galleryFirebase'
import { galleryFGF } from './galleryModel'
import { doc, getDoc, onSnapshot } from './moderatedFirestore'
import { BuildLabHeader, StudioSidebar } from './BuildLabNavigation'
export { GalleryTab } from './BuildLabNavigation'
import { renderGalleryPreview } from './galleryPreview'
import { galleryPath } from './galleryRoutes'
import './Gallery.css'
const ModelView = lazy(() => import('./NotebookModelView'))
const previews = new Map()
function GalleryThumbnail({ entry }) {
  const container=useRef(),[visible,setVisible]=useState(()=>typeof window!=='undefined'&&!window.IntersectionObserver),[image,setImage]=useState(entry.preview||''),[failed,setFailed]=useState(false)
  useEffect(()=>{
    if(!window.IntersectionObserver)return
    const observer=new IntersectionObserver(entries=>{if(entries.some(item=>item.isIntersecting)){setVisible(true);observer.disconnect()}},{rootMargin:'200px'})
    observer.observe(container.current);return()=>observer.disconnect()
  },[])
  useEffect(()=>{
    if(!visible||entry.preview)return
    let live=true
    const key=`${entry.id}:${entry.updatedAt?.seconds||0}`
    if(!previews.has(key))previews.set(key,galleryProject(entry.id).then(project=>renderGalleryPreview(project.data.placed)))
    previews.get(key).then(url=>{if(live)setImage(url)}).catch(()=>{previews.delete(key);if(live)setFailed(true)})
    return()=>{live=false}
  },[entry.id,entry.preview,entry.updatedAt,visible])
  return <div ref={container} className="gallery-card-art">{image?<img src={image} alt={`Preview of ${entry.title}`} loading="lazy"/>:<span>{failed?'Preview unavailable':'Loading build preview…'}</span>}</div>
}
export function GalleryExport({ user, username, project, data, onClose }) {
  const [title,setTitle]=useState(project.name),[description,setDescription]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[published,setPublished]=useState('')
  const publish=async event=>{event.preventDefault();setBusy(true);setError('');try{setPublished(await publishGallery({user,username,project,title,description,data}))}catch(e){setError(e.message)}finally{setBusy(false)}}
  return <div className="dialog-backdrop"><form className="gallery-export" onSubmit={publish}><button type="button" className="dialog-close" disabled={busy} onClick={onClose}>×</button><h2>Export to Gallery</h2><p>This publishes a public copy of your build. Anyone can view and download it. Exporting again updates your existing entry.</p>{published?<><p role="status">Published.</p><a href={`/gallery/project?id=${encodeURIComponent(published)}`}>View your public project ↗</a><button type="button" onClick={onClose}>Done</button></>:<><label>Title<input required maxLength={100} value={title} onChange={e=>setTitle(e.target.value)} /></label><label>Description<textarea maxLength={2000} value={description} onChange={e=>setDescription(e.target.value)} /></label>{error&&<p role="alert">{error}</p>}<button className="primary" disabled={busy||!title.trim()}>{busy?'Publishing…':'Publish to Gallery'}</button></>}</form></div>
}
export default function Gallery({ embedded = false, classroomId = '', projectId, navigate }) {
  const id = projectId ?? new URLSearchParams(window.location.search).get('id')
  const backPath = galleryPath(classroomId)
  const follow = event => { if(navigate&&!event.metaKey&&!event.ctrlKey&&!event.shiftKey&&!event.altKey&&event.button===0){event.preventDefault();navigate(event.currentTarget.getAttribute('href'))} }
  const [entries,setEntries]=useState([]),[pageSize,setPageSize]=useState(24),[more,setMore]=useState(false),[project,setProject]=useState(null),[user,setUser]=useState(null),[busy,setBusy]=useState(true),[error,setError]=useState(''),[view,setView]=useState(true)
  const [importing,setImporting]=useState(false),importLock=useRef(false),importTarget=useRef(null)
  const [account,setAccount]=useState(null),[admin,setAdmin]=useState(false)
  useEffect(()=>watchAuth(setUser),[])
  useEffect(()=>{let live=true;if(user)getDoc(doc(db,'users',user.uid)).then(async snapshot=>{const profile=snapshot.data();const isAdmin=await checkAdmin(user,profile);if(live){setAccount(profile);setAdmin(isAdmin)}}).catch(()=>{});return()=>{live=false}},[user])
  useEffect(()=>{
    try{localStorage.setItem('vex-gallery-visited','yes')}catch{/* Optional preference. */}
    setBusy(true);setProject(null);setError('')
    const fail=error=>{setProject(null);setEntries([]);setError(error.message);setBusy(false)}
    if(!id)return watchGallery(pageSize,(rows,hasMore)=>{
      setEntries(rows);setMore(hasMore);setBusy(false)
    },fail)
    let generation=0
    const stop=onSnapshot(doc(db,'gallery',id),snapshot=>{
      const token=++generation
      if(!snapshot.exists()){fail(new Error('This project is no longer in the gallery.'));return}
      galleryProject(id).then(value=>{
        if(token!==generation)return
        setProject(value);setError('');setBusy(false)
      }).catch(error=>{if(token===generation)fail(error)})
    },error=>{generation++;fail(error)})
    return()=>{generation++;stop()}
  },[id,pageSize])
  const loadMore=()=>setPageSize(size=>size+24)
  const download=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(galleryFGF(project.title,project.data),null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=`${project.title.replace(/[^a-z0-9_-]/gi,'-')}.fgf`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
  const importBuild=async()=>{
    if(importLock.current)return
    importLock.current=true;setImporting(true);setError('')
    try{
      if(!importTarget.current||importTarget.current.source!==id||importTarget.current.uid!==user?.uid)importTarget.current={source:id,uid:user?.uid,id:newId()}
      const imported=await importGalleryProject({user,entry:project,id:importTarget.current.id,loadProjects,saveProject})
      const context=classroomId||new URLSearchParams(location.search).get('class')||(location.pathname.includes('/classroom/')?new URLSearchParams(location.search).get('id'):'')
      const params=new URLSearchParams({id:imported.id});if(context)params.set('class',context)
      window.location.assign(`/build?${params}`)
    }catch(e){setError(e.message);importLock.current=false;setImporting(false)}
  }
  const remove=async()=>{if(!window.confirm('Remove this project from the public gallery? Your private project will remain.'))return;setBusy(true);try{await removeGallery(id);navigate?navigate(backPath):window.location.assign(backPath)}catch(e){setError(e.message);setBusy(false)}}
  const content = <div className="gallery-body">{id&&<a className="gallery-back-link" href={backPath} onClick={follow}>← Back to Gallery</a>}<h1>{project?.title||'Public Projects Gallery'}</h1>{!id&&<p>Explore community builds. Publish yours using Export to Gallery in the build workspace.</p>}{error&&<p role="alert">{error}</p>}{busy&&<p role="status">Loading…</p>}{project&&<><p>By {project.authorName} · {project.partCount} parts</p><p className="gallery-description">{project.description}</p><div className="gallery-actions"><button onClick={download}>Download FGF</button><button onClick={importBuild} disabled={busy||importing}>{importing?'Importing…':'Import'}</button>{user?.uid===project.ownerUid&&<button disabled={busy} onClick={remove}>Remove from Gallery</button>}</div>{view?<div className="gallery-view"><Suspense fallback={<p>Loading 3D view…</p>}><ModelView object={{id:project.id,items:project.data.placed}} onClose={()=>setView(false)}/></Suspense></div>:<button onClick={()=>setView(true)}>Show 3D view</button>}</>}{!id&&<><div className="gallery-grid">{entries.map(entry=><a className="gallery-card" href={galleryPath(classroomId,entry.id)} onClick={follow} key={entry.id}><GalleryThumbnail entry={entry}/><h2>{entry.title}</h2><p>By {entry.authorName} · {entry.partCount} parts</p><p>{entry.description}</p><span>Explore build →</span></a>)}</div>{!busy&&!error&&!entries.length&&<p>No public projects yet. Be the first to share a build.</p>}{more&&<button disabled={busy} onClick={loadMore}>Load more</button>}</>}</div>
  if(embedded)return content
  return <main className="classroom cl-open public-gallery"><BuildLabHeader title="PUBLIC GALLERY" username={user ? account?.username || 'Builder' : 'Guest'} back={id?{href:backPath,label:'Back to Gallery'}:null} onLogout={user?()=>logoutUser().then(()=>window.location.assign('/')):null}/><div className="cl-workspace"><StudioSidebar active="gallery" isAdmin={admin}/><section className="cl-content cl-wide gallery-content">{content}</section></div></main>
}
