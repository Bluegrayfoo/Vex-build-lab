import {useRef,useState} from 'react'
import {useFrame,useThree} from '@react-three/fiber'
import {Html} from '@react-three/drei'
import {Box3} from 'three'
import {alignmentUnits,alignmentMoves} from './alignment.js'
import './AlignmentOverlay.css'

function Outline({unit,delta=[0,0,0],color}){
 return <mesh position={unit.min.map((v,i)=>(v+unit.max[i])/2+delta[i])} renderOrder={1000} raycast={()=>null}>
  <boxGeometry args={unit.min.map((v,i)=>Math.max(.005,unit.max[i]-v))}/>
  <meshBasicMaterial color={color} wireframe depthTest={false} transparent opacity={.65}/>
 </mesh>
}
export default function AlignmentOverlay({items,groups,selectedIds,referenceId,onAlign}){
 const {scene}=useThree(),last=useRef(''),inputs=useRef(null),[units,setUnits]=useState([]),[hover,setHover]=useState(null)
 useFrame(()=>{
  if(inputs.current?.items===items&&inputs.current?.groups===groups&&inputs.current?.selectedIds===selectedIds)return
  const bounds={};scene.updateMatrixWorld(true)
  scene.traverse(object=>{if(!object.userData.geometryPartId)return;const box=new Box3().setFromObject(object,true);if(!box.isEmpty())bounds[object.userData.geometryPartId]={min:box.min.toArray(),max:box.max.toArray()}})
  const next=alignmentUnits(items,groups,selectedIds,bounds),key=JSON.stringify(next)
  if(next.length)inputs.current={items,groups,selectedIds}
  if(key!==last.current){last.current=key;setUnits(next)}
 })
 if(units.length<2)return null
 const reference=units.find(u=>u.ids.includes(referenceId))
 const min=reference?.min??[0,1,2].map(i=>Math.min(...units.map(u=>u.min[i]))),max=reference?.max??[0,1,2].map(i=>Math.max(...units.map(u=>u.max[i])))
 const margin=Math.max(.3,Math.min(1,Math.hypot(...min.map((v,i)=>max[i]-v))*.08))
 const preview=hover?alignmentMoves(units,hover.axis,hover.fraction,referenceId):[]
 return <group>
  {units.map(u=><Outline key={u.ids.join('|')} unit={u} color={u.ids.includes(referenceId)?'#f3b23b':'#899096'}/>)}
  {preview.map(({unit,delta})=><Outline key={'preview'+unit.ids.join('|')} unit={unit} delta={delta} color="#ef402d"/>)}
  {[0,1,2].flatMap(axis=>[0,.5,1].map(fraction=>{
   const position=min.map((v,i)=>i===axis?v+(max[i]-v)*fraction:v-margin)
   const label=`Align ${['X','Y','Z'][axis]} ${fraction===0?'minimum':fraction===1?'maximum':'center'}`
   return <Html key={`${axis}-${fraction}`} position={position} center zIndexRange={[40,30]}>
    <button className="alignment-handle" aria-label={label} title={label} onPointerDown={e=>e.stopPropagation()} onPointerEnter={()=>setHover({axis,fraction})} onPointerLeave={()=>setHover(null)} onFocus={()=>setHover({axis,fraction})} onBlur={()=>setHover(null)} onClick={e=>{e.stopPropagation();onAlign(units,axis,fraction)}}><span/>{fraction===.5&&<small>{['X','Y','Z'][axis]}</small>}</button>
   </Html>
  }))}
 </group>
}
