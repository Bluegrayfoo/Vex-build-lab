import {Euler,Quaternion,Vector3} from 'three'
import {alignmentUnits} from './alignment.js'
const rotation = item => new Quaternion().setFromEuler(new Euler(...(item.rotation || [0,0,0]),'XYZ'))
export function holeAnchor(item, point){
 return {itemId:item.id,local:new Vector3(...point).sub(new Vector3(...item.position)).applyQuaternion(rotation(item).invert()).toArray()}
}
export function holeAlignmentUnits(items,groups,anchors){
 const bounds=Object.fromEntries(items.map(item=>[item.id,{min:item.position,max:item.position}]))
 return alignmentUnits(items,groups,anchors.map(a=>a.itemId),bounds).flatMap(unit=>{
  const anchor=anchors.find(a=>unit.ids.includes(a.itemId)),item=items.find(p=>p.id===anchor?.itemId)
  if(!item)return []
  const point=new Vector3(...anchor.local).applyQuaternion(rotation(item)).add(new Vector3(...item.position)).toArray()
  return [{...unit,point,anchorId:item.id}]
 })
}
export function holeAlignmentMoves(units,axis,referenceId){
 if(units.length<2||![0,1,2,'all'].includes(axis))return []
 const reference=units.find(u=>u.ids.includes(referenceId))||units[0]
 return units.map(unit=>({unit,delta:unit.point.map((v,i)=>(axis==='all'||axis===i)?reference.point[i]-v:0)}))
}
export function alignHoleParts(items,units,axis,referenceId){
 const deltas=new Map(holeAlignmentMoves(units,axis,referenceId).flatMap(({unit,delta})=>unit.ids.map(id=>[id,delta])))
 return items.map(item=>deltas.has(item.id)?{...item,position:item.position.map((v,i)=>v+deltas.get(item.id)[i])}:item)
}
