import {useState} from 'react'
import {Html,Line} from '@react-three/drei'
import {holeAlignmentUnits,holeAlignmentMoves} from './holeAlignment'
import './AlignmentOverlay.css'
export default function HoleAlignmentOverlay({items,groups,anchors,referenceId,onReference,onAlign}){
 const [hover,setHover]=useState(null),units=holeAlignmentUnits(items,groups,anchors)
 if(units.length<2)return null
 const reference=units.find(u=>u.ids.includes(referenceId))||units[0]
 const preview=hover!==null?holeAlignmentMoves(units,hover,reference.anchorId):[]
 return <group>
  {units.map(unit=><Html key={unit.anchorId} position={unit.point} center zIndexRange={[40,30]}><button className={`hole-align-point${unit===reference?' fixed':''}`} title={unit===reference?'Fixed hole':'Keep this hole fixed'} aria-label={unit===reference?'Fixed hole':'Use this hole as reference'} onPointerDown={e=>e.stopPropagation()} onClick={e=>{e.stopPropagation();onReference(unit.anchorId)}}/></Html>)}
  {preview.filter(({delta})=>delta.some(v=>Math.abs(v)>1e-7)).map(({unit,delta})=><Line key={unit.anchorId} points={[unit.point,unit.point.map((v,i)=>v+delta[i])]} color="#ef402d" dashed dashSize={.08} gapSize={.05} lineWidth={2} depthTest={false}/>)}
  <Html position={reference.point} zIndexRange={[45,40]}><div className="hole-align-axes" onPointerDown={e=>e.stopPropagation()}>{[0,1,2,'all'].map(axis=><button key={axis} title={axis==='all'?'Coincide hole centers on all axes':'Align hole centers on '+['X','Y','Z'][axis]} aria-label={axis==='all'?'Align holes on all axes':'Align holes on '+['X','Y','Z'][axis]} onPointerEnter={()=>setHover(axis)} onPointerLeave={()=>setHover(null)} onFocus={()=>setHover(axis)} onBlur={()=>setHover(null)} onClick={()=>onAlign(units,axis)}>{axis==='all'?'XYZ':['X','Y','Z'][axis]}</button>)}</div></Html>
 </group>
}
