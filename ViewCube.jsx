import {useEffect,useRef} from 'react'
import {useThree} from '@react-three/fiber'
import {GizmoHelper,GizmoViewcube} from '@react-three/drei'
import {inViewCube} from './viewPreferences'
import {rotateCubeView,snapCubeView} from './viewCubeCamera'

export default function ViewCube(){
 const {camera,gl,invalidate,controls}=useThree()
 const dragging=useRef(null)
 useEffect(()=>{
  const canvas=gl.domElement
  let suppressClickUntil=0
  const down=e=>{
   const bounds=canvas.getBoundingClientRect()
   if(dragging.current||e.target!==canvas||e.button!==0||e.isPrimary===false||!inViewCube(e.clientX-bounds.left,e.clientY-bounds.top))return
   dragging.current={id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,moved:false}
   canvas.setPointerCapture(e.pointerId)
  }
  const move=e=>{
   const drag=dragging.current
   if(!drag||drag.id!==e.pointerId)return
   if(!drag.moved&&Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)<4)return
   drag.moved=true
   e.preventDefault();e.stopImmediatePropagation()
   if(controls){rotateCubeView(camera,controls.target,e.clientX-drag.x,e.clientY-drag.y);controls.update();invalidate()}
   drag.x=e.clientX;drag.y=e.clientY
  }
  const finish=e=>{
   const drag=dragging.current
   if(!drag||(e.pointerId!==undefined&&e.pointerId!==drag.id))return
   dragging.current=null
   if(canvas.hasPointerCapture(drag.id))canvas.releasePointerCapture(drag.id)
   if(drag.moved)suppressClickUntil=Date.now()+500
  }
  const click=e=>{if(e.target===canvas&&Date.now()<suppressClickUntil){e.preventDefault();e.stopImmediatePropagation();suppressClickUntil=0}}
  window.addEventListener('pointerdown',down,true);window.addEventListener('pointermove',move,true)
  window.addEventListener('pointerup',finish,true);window.addEventListener('pointercancel',finish,true)
  window.addEventListener('blur',finish);window.addEventListener('click',click,true)
  return()=>{
   if(dragging.current&&canvas.hasPointerCapture(dragging.current.id))canvas.releasePointerCapture(dragging.current.id)
   dragging.current=null
   window.removeEventListener('pointerdown',down,true);window.removeEventListener('pointermove',move,true)
   window.removeEventListener('pointerup',finish,true);window.removeEventListener('pointercancel',finish,true)
   window.removeEventListener('blur',finish);window.removeEventListener('click',click,true)
  }
 },[camera,gl,controls,invalidate])
 const snap=e=>{
  e.stopPropagation()
  if(!controls)return
  const direction=e.object.position.lengthSq()>0?e.object.position:e.face.normal
  snapCubeView(camera,controls.target,direction);controls.update();invalidate()
 }
 return <GizmoHelper alignment="top-left" margin={[70,70]}><group onPointerDown={e=>e.stopPropagation()}><GizmoViewcube onClick={snap} color="#3b4453" textColor="#ffffff" strokeColor="#aeb8c8" hoverColor="#ef402d"/></group></GizmoHelper>
}
