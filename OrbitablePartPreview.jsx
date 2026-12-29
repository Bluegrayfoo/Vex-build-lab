import {useEffect,useRef,useState} from 'react'
import {partPreviewUrl} from './partPreview'
import './OrbitablePartPreview.css'

export default function OrbitablePartPreview({part}){
 const canvas=useRef(),gesture=useRef(),dragged=useRef(false),rotation=useRef({yaw:Math.PI/4,polar:1}),draw=useRef(),preparing=useRef(),frame=useRef(),generation=useRef(0)
 const [ready,setReady]=useState(false),[loading,setLoading]=useState(false),[failed,setFailed]=useState(false)
 useEffect(()=>{generation.current++;draw.current=null;preparing.current=null;gesture.current=null;rotation.current={yaw:Math.PI/4,polar:1};setReady(false);setLoading(false);setFailed(false);return()=>{generation.current++;cancelAnimationFrame(frame.current)}},[part.model,part.name,part.color])
 const render=()=>{
  cancelAnimationFrame(frame.current)
  frame.current=requestAnimationFrame(()=>{if(!canvas.current||!draw.current)return;try{draw.current(canvas.current,rotation.current);setReady(true)}catch{setFailed(true);setReady(false)}})
 }
 const prepare=()=>{
  if(draw.current){render();return}
  if(preparing.current)return
  const token=generation.current;setLoading(true);setFailed(false)
  preparing.current=import('./orbitPartPreview.js').then(module=>module.preparePartPreview(part)).then(paint=>{if(token===generation.current){draw.current=paint;render()}}).catch(()=>{if(token===generation.current)setFailed(true)}).finally(()=>{if(token===generation.current){preparing.current=null;setLoading(false)}})
 }
 const end=event=>{if(gesture.current?.id!==event.pointerId)return;gesture.current=null;if(event.currentTarget.hasPointerCapture(event.pointerId))event.currentTarget.releasePointerCapture(event.pointerId)}
 return <span className="orbit-part-preview" title={failed?'Preview unavailable; click to select the part':'Drag to rotate · click to select'} onPointerDown={event=>{
  if(event.button!==0||!event.isPrimary)return
  dragged.current=false;gesture.current={id:event.pointerId,x:event.clientX,y:event.clientY,...rotation.current};event.currentTarget.setPointerCapture(event.pointerId);event.stopPropagation()
 }} onPointerMove={event=>{
  const start=gesture.current;if(!start||start.id!==event.pointerId)return
  const dx=event.clientX-start.x,dy=event.clientY-start.y
  if(!dragged.current&&Math.hypot(dx,dy)<5)return
  dragged.current=true;event.preventDefault();event.stopPropagation()
  rotation.current={yaw:start.yaw-dx*.02,polar:Math.max(.05,Math.min(Math.PI-.05,start.polar-dy*.02))};prepare()
 }} onPointerUp={end} onPointerCancel={event=>{dragged.current=true;end(event)}} onLostPointerCapture={()=>{gesture.current=null}} onClickCapture={event=>{if(dragged.current&&event.detail!==0){event.preventDefault();event.stopPropagation()}dragged.current=false}} onDragStart={event=>event.preventDefault()}>
  <img className="real-part-preview" src={partPreviewUrl(part.preview)} alt="" draggable={false} style={{visibility:ready?'hidden':undefined}}/>
  <canvas ref={canvas} aria-hidden="true" style={{visibility:ready?'visible':'hidden'}}/>
  {loading&&<small role="status">Loading 3D…</small>}{failed&&<small>3D unavailable</small>}
 </span>
}
