import {useRef,useState} from 'react'
import './ClassPostComposer.css'
export function PostActionIcon({type}){
 const paths={project:<><path d="m12 3 9 5v8l-9 5-9-5V8Z"/><path d="m3 8 9 5 9-5M12 13v8M7.5 5.5l9 5"/></>,attach:<path d="m8 13 7-7a3 3 0 0 1 4 4L9 20a5 5 0 0 1-7-7L13 2m-8 14 9-9"/>,reply:<><path d="M20 15V4H4v13h4v4l5-4h7v-2Z"/><path d="M8 8h8M8 12h5"/></>,delete:<><path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 10v7M14 10v7"/></>}
 return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[type]}</svg>
}
const projectKey=p=>`${p.ownerUid||''}:${p.id}`
export default function ClassPostComposer({projects,busy,onPost}){
 const [text,setText]=useState(''),[selected,setSelected]=useState(''),[files,setFiles]=useState([]),[choosing,setChoosing]=useState(false)
 const fileInput=useRef(),projectButton=useRef(),submitting=useRef(false)
 const project=projects.find(p=>projectKey(p)===selected)
 const closePicker=()=>{setChoosing(false);projectButton.current?.focus()}
 return <form className="cl-card cl-post-composer" onSubmit={async event=>{event.preventDefault();if(busy||submitting.current)return;submitting.current=true;try{if(await onPost({text:text.trim(),files,project})){setText('');setSelected('');setFiles([]);setChoosing(false)}}finally{submitting.current=false}}}>
  <div className="cl-compose-heading"><label htmlFor="class-post-text">Post to your class</label><div className="cl-compose-tools">
   <button ref={projectButton} type="button" className="cl-icon-action" aria-label="Attach saved project" title="Attach saved project" aria-expanded={choosing} aria-controls="class-project-picker" disabled={busy} onClick={()=>setChoosing(v=>!v)}><PostActionIcon type="project"/></button>
   <button type="button" className="cl-icon-action" aria-label="Attach files" title="Attach images, video, audio, or files" disabled={busy} onClick={()=>fileInput.current?.click()}><PostActionIcon type="attach"/></button>
   <input ref={fileInput} type="file" multiple hidden disabled={busy} onChange={event=>{const chosen=Array.from(event.target.files);setFiles(current=>[...current,...chosen]);event.target.value=''}}/>
  </div></div>
  {choosing&&<div id="class-project-picker" className="cl-project-picker" role="group" aria-label="Choose a saved project" onKeyDown={event=>{if(event.key==='Escape'){event.preventDefault();closePicker()}}}><strong>Attach a saved project</strong>{projects.map(p=><button key={projectKey(p)} type="button" disabled={busy} onClick={()=>{setSelected(projectKey(p));closePicker()}}>{p.name}</button>)}{!projects.length&&<p>No saved projects yet.</p>}<button type="button" onClick={closePicker}>Cancel</button></div>}
  <textarea id="class-post-text" aria-label="Post to your class" value={text} disabled={busy} onChange={event=>setText(event.target.value)} maxLength={6000} rows={3} placeholder="Share an update, a build, or a question…"/>
  {(project||files.length>0)&&<ul className="cl-compose-attachments" aria-label="Attachments">{project&&<li><PostActionIcon type="project"/><span>{project.name}</span><button type="button" disabled={busy} aria-label={`Remove project ${project.name}`} onClick={()=>setSelected('')}>×</button></li>}{files.map((file,i)=><li key={i}><PostActionIcon type="attach"/><span>{file.name}</span><button type="button" disabled={busy} aria-label={`Remove file ${file.name}`} onClick={()=>setFiles(current=>current.filter((_,index)=>index!==i))}>×</button></li>)}</ul>}
  <div className="cl-compose-footer"><small>Up to four files, 10 MB each. Projects are shared as saved snapshots.</small><button disabled={busy}>{busy?'Uploading…':'Post to chat'}</button></div>
 </form>
}
