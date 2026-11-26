import {useEffect,useRef} from 'react'
import {peerColor} from './projectCollaborationModel'
import {viewportPoint,viewportCursor} from './collaborationPointers'
export default function CollaborativePointers({peers,onPointer,mode}){
 const overlay=useRef(null)
 useEffect(()=>{
  let last=0,inside=false
  const leave=()=>{if(inside){inside=false;onPointer(null)}}
  const move=e=>{
   const root=overlay.current?.parentElement
   if(!root||e.target?.tagName!=='CANVAS'||!root.contains(e.target)){leave();return}
   const point=viewportPoint(e.clientX,e.clientY,overlay.current.getBoundingClientRect())
   if(!point){leave();return}
   if(inside&&Date.now()-last<100)return
   inside=true;last=Date.now();onPointer(point)
  }
  const out=e=>{if(!e.relatedTarget||!overlay.current?.parentElement?.contains(e.relatedTarget))leave()}
  window.addEventListener('pointermove',move,true);window.addEventListener('pointerout',out,true);window.addEventListener('blur',leave)
  return()=>{window.removeEventListener('pointermove',move,true);window.removeEventListener('pointerout',out,true);window.removeEventListener('blur',leave);onPointer(null)}
 },[onPointer,mode])
 return <div ref={overlay} style={{position:'absolute',inset:0,pointerEvents:'none',overflow:'hidden',zIndex:45}} aria-hidden="true">{peers.filter(p=>viewportCursor(p,mode)).map(p=><div key={p.uid} className="collaboration-pointer" style={{position:'absolute',left:`${p.point[0]*100}%`,top:`${p.point[1]*100}%`,color:peerColor(p.uid)}}><svg width="20" height="25" viewBox="0 0 20 25"><path d="M1 1v20l5-6 5 9 4-2-5-9h8Z" fill="currentColor" stroke="white"/></svg><span>{p.name}</span></div>)}</div>
}
