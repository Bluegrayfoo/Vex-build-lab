import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import { useThree } from '@react-three/fiber'
import { Html, Line } from '@react-three/drei'
import { Box3, Quaternion, Vector3, Vector2, Raycaster } from 'three'
import {inViewCube} from './viewPreferences'

export default function MeasureTools({ mode, onSelection, items, getSnaps, viewCube = false, automatic = false, onSelect }) {
  const { camera, scene, gl } = useThree()
  const [points, setPoints] = useState([])
  const drag = useRef(null)
  const snaps = useMemo(() => mode === "measure" ? items.filter(item => !item.ghost).flatMap(item => [false,true].flatMap(male => getSnaps(item,male).map((point,index) => ({...point,key:`${item.id}-${male}-${index}`})))) : [], [mode,items,getSnaps])
  const readSnaps = useEffectEvent(() => snaps)
  const selectParts = useEffectEvent((ids, additive) => onSelection(ids, additive))
  const selectPart = useEffectEvent((id, additive) => onSelect?.(id, additive))
  useEffect(() => {
    if (!mode) return
    const canvas = gl.domElement
    const coordinates = event => {
      const r = canvas.getBoundingClientRect()
      return [event.clientX-r.left,event.clientY-r.top]
    }
    const overlay = document.createElement("div")
    Object.assign(overlay.style,{position:"fixed",display:"none",pointerEvents:"none",zIndex:"10000",boxSizing:"border-box",border:"1px solid #48baff",background:"#48baff22"})
    document.body.appendChild(overlay)
    const down = event => {
      if (event.target!==canvas) return
      const start=coordinates(event)
      if (viewCube && inViewCube(...start)) return
      if (automatic) {
        const bounds=canvas.getBoundingClientRect(),ray=new Raycaster()
        scene.updateMatrixWorld(true);camera.updateMatrixWorld(true)
        ray.setFromCamera(new Vector2(start[0]/bounds.width*2-1,1-start[1]/bounds.height*2),camera)
        // Only claim empty-space gestures. Parts, their selection frames and
        // transform handles must retain the normal select/move event path.
        for (const hit of ray.intersectObjects(scene.children,true)) {
          let object=hit.object
          while(object){if(object.userData.transformHandle||object.userData.geometryPartId||object.userData.selectablePartId||object.userData.attachmentId)return;object=object.parent}
        }
      }
      if (drag.current) { drag.current.moved = true; return }
      if(event.button!==0) return
      if (mode === "drag-select") { event.preventDefault(); event.stopImmediatePropagation() }
      drag.current={start,end:start,id:event.pointerId,additive:event.shiftKey, clientStart:[event.clientX,event.clientY]}
      if (mode === "drag-select") canvas.setPointerCapture(event.pointerId)
    }
    const move = event => {
      if(!drag.current || drag.current.id!==event.pointerId) return
      if (mode === "drag-select") { event.preventDefault(); event.stopImmediatePropagation() }
      drag.current.end=coordinates(event)
      if (Math.hypot(...drag.current.end.map((value,index)=>value-drag.current.start[index])) >= 7) drag.current.moved = true
      if(mode === "drag-select") {
        const start=drag.current.clientStart
        Object.assign(overlay.style,{display:"block",left:`${Math.min(start[0],event.clientX)}px`,top:`${Math.min(start[1],event.clientY)}px`,width:`${Math.abs(event.clientX-start[0])}px`,height:`${Math.abs(event.clientY-start[1])}px`})
      }
    }
    const finish = event => {
      if(!drag.current || (event.pointerId!==undefined && drag.current.id!==event.pointerId)) return
      const gesture=drag.current; drag.current=null; overlay.style.display='none'
      if(mode === "drag-select" && canvas.hasPointerCapture(gesture.id)) canvas.releasePointerCapture(gesture.id)
      if (mode === "drag-select") event.stopImmediatePropagation()
      if(event.type!=='pointerup') return
      const end=coordinates(event), r=canvas.getBoundingClientRect()
      scene.updateMatrixWorld(true); camera.updateMatrixWorld(true)
      if(mode==='drag-select') {
        if (automatic && !gesture.moved) {
          const ray=new Raycaster()
          ray.setFromCamera(new Vector2(end[0]/r.width*2-1,1-end[1]/r.height*2),camera)
          const targets=[]
          scene.traverse(object=>{if(object.userData.geometryPartId)targets.push(object)})
          const hit=ray.intersectObjects(targets,true)[0]
          let object=hit?.object
          while(object&&!object.userData.geometryPartId)object=object.parent
          selectPart(object?.userData.geometryPartId??null,gesture.additive)
          return
        }
        const lo=[Math.min(gesture.start[0],end[0]),Math.min(gesture.start[1],end[1])]
        const hi=[Math.max(gesture.start[0],end[0]),Math.max(gesture.start[1],end[1])]
        const selected=[]
        scene.traverse(object => {
          if(!object.userData.geometryPartId) return
          const box=new Box3().setFromObject(object,true)
          if(box.isEmpty()) return
          const corners=[]
          for(const x of [box.min.x,box.max.x]) for(const y of [box.min.y,box.max.y]) for(const z of [box.min.z,box.max.z]) corners.push(new Vector3(x,y,z).project(camera))
          if(corners.some(p=>p.z < -1 || p.z > 1)) return
          const xs=corners.map(p=>(p.x+1)*r.width/2),ys=corners.map(p=>(1-p.y)*r.height/2)
          if(Math.min(...xs)>=lo[0] && Math.max(...xs)<=hi[0] && Math.min(...ys)>=lo[1] && Math.max(...ys)<=hi[1]) selected.push(object.userData.geometryPartId)
        })
        selectParts(selected,gesture.additive)
      } else if(!gesture.moved && Math.hypot(end[0]-gesture.start[0],end[1]-gesture.start[1])<7) {
        const candidates=readSnaps().map(snap => {
          const projected=snap.position.clone().project(camera)
          return {snap,depth:projected.z,distance:Math.hypot((projected.x+1)*r.width/2-end[0],(1-projected.y)*r.height/2-end[1])}
        }).filter(hit=>hit.depth>=-1 && hit.depth<=1 && hit.distance<=16).sort((a,b)=>a.distance-b.distance || a.depth-b.depth)
        const point=candidates[0]?.snap.position
        if(point) setPoints(current=>current.length===1?[current[0],point.clone()]:[point.clone()])
      }
    }
    window.addEventListener('pointerdown',down,true)
    window.addEventListener('pointermove',move,true)
    window.addEventListener('pointerup',finish,true)
    window.addEventListener('pointercancel',finish,true)
    window.addEventListener('blur',finish,true)
    return () => {
      if(mode === "drag-select" && drag.current && canvas.hasPointerCapture(drag.current.id)) canvas.releasePointerCapture(drag.current.id)
      drag.current=null
      overlay.remove()
      window.removeEventListener('pointerdown',down,true)
      window.removeEventListener('pointermove',move,true)
      window.removeEventListener('pointerup',finish,true)
      window.removeEventListener('pointercancel',finish,true)
      window.removeEventListener('blur',finish,true)
    }
  // Presence updates and fresh item arrays must not tear down an active drag.
  }, [mode,camera,scene,gl,viewCube,automatic])
  if(!mode) return null
  return <>
    {snaps.map(point=><mesh key={point.key} position={point.position} quaternion={new Quaternion().setFromUnitVectors(new Vector3(0,1,0),point.axis)} renderOrder={1199}><cylinderGeometry args={[.055,.055,.035,16]}/><meshBasicMaterial color="#56c8ff" transparent opacity={.65} depthTest={false} depthWrite={false}/></mesh>)}
    {points.map((point,index)=><mesh key={index} position={point} renderOrder={1200}><sphereGeometry args={[.045,12,12]}/><meshBasicMaterial color="#168bd0" depthTest={false}/></mesh>)}
    {points.length===2 && <><Line points={points} color="#168bd0" lineWidth={2} depthTest={false}/><Html position={points[0].clone().add(points[1]).multiplyScalar(.5)} center style={{pointerEvents:'none'}}><output style={{background:'#202b39',color:'white',padding:'6px 10px',whiteSpace:'nowrap',fontSize:13}}>{(points[0].distanceTo(points[1])/.3175 + 1).toFixed(2)} holes (inclusive) · {(points[0].distanceTo(points[1])*40).toFixed(2)} mm center-to-center</output></Html></>}
  </>
}
