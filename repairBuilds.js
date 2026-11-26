import {buildChallenges} from "./buildChallenges"
import {Vector3,Quaternion,Euler} from 'three'
import basebot from './elements/basebot.json'
import claw from './elements/claw.json'
import wheel from './elements/wheel-with-lock.json'
import parts from './partsCatalog'
import {elementParts} from './buildElements'

export const repairBuilds=[
 {id:'basebot-repair-3d-v1',title:'Basebot: wheel and axle rescue',document:basebot,anchor:0,brief:'This Basebot was reassembled badly: a drive wheel is off its axle, its retaining collar has slipped away, and a rear axle is skewed. Restore the assembly without dismantling the chassis.',faults:[{index:22,shift:[0,12.7,12.7],label:'Drive-wheel alignment',twistFree:true},{index:23,shift:[0,0,12.7],label:'Drive-wheel retaining collar',twistFree:true},{index:29,turn:[0,0,20],label:'Rear axle alignment'}],hints:['Orbit around the wheels and compare the two sides.','Snap the wheel to its shaft, then use Level to seat it at the same depth as the opposite wheel.','The collar should retain the wheel. The rear shaft should run straight through its supports.']},
 {id:'claw-repair-3d-v1',title:'Claw: restore the gear plane',document:claw,anchor:0,brief:'One geared claw arm was fitted above its mate, a spacer was left out of the stack, and the motor has shifted off its mounting pins. Restore the original mounting and gear alignment while preserving both fingers.',faults:[{index:22,shift:[0,12.7,0],label:'Geared arm plane and alignment'},{index:13,shift:[19.05,0,0],label:'Shaft spacer seating',twistFree:true},{index:5,shift:[0,0,12.7],label:'Motor mounting alignment'}],hints:['Look edge-on across both geared arms. Their teeth need to share a plane.','Use the shaft and the opposite arm as references for the displaced gear and spacer.','Check all motor mounting holes against the pins; do not just overlap the motor housing.']},
 {id:'wheel-lock-repair-3d-v1',title:'Wheel: repair the locking plate',document:wheel,anchor:0,brief:'The round locking beam has been knocked sideways and tilted. Two attachment pins have also pulled out. Seat the locking beam and both pins again without moving the other fasteners relative to the wheel.',faults:[{index:5,shift:[0,12.7,0],turn:[0,0,30],label:'Locking beam fit'},{index:1,shift:[12.7,0,0],label:'First pin seating'},{index:3,shift:[-12.7,0,0],label:'Second pin seating'}],hints:['Orbit the wheel to inspect the locking beam and all four pins.','Use two matching holes to align the locking beam, then check the attachment side.','Check that the displaced pins seat at the same depth as the undisturbed pair.']},
]
export const repairBuildById=id=>[...buildChallenges,...repairBuilds].find(p=>p.id===id)
const q=part=>new Quaternion().setFromEuler(new Euler(...part.rotation))
export function repairReference(id){
 const p=repairBuildById(id);if(!p)throw new Error('Unknown 3D repair puzzle.')
 const placed=elementParts(p.document,parts).map((part,i)=>({...part,id:`repair-part-${i}`,stepId:'repair-build',ghost:false}))
 const center=placed.reduce((v,p)=>v.add(new Vector3(...p.position)),new Vector3()).divideScalar(placed.length)
 placed.forEach(p=>{p.position[0]-=center.x;p.position[2]-=center.z})
 return placed
}
export function createRepairBuild(id,context={}){
 const p=repairBuildById(id)
 if(p?.buildUp)return {placed:[],attachments:[],groups:[],steps:[{id:"repair-build",name:"Build your mechanism"}],activeStep:0,repairPuzzle:{...context,id}}
 const placed=repairReference(id)
 for(const fault of p.faults){const part=placed[fault.index];part.position=part.position.map((v,i)=>v+(fault.shift?.[i]||0)*.025);if(fault.turn)part.rotation=new Euler().setFromQuaternion(q(part).premultiply(new Quaternion().setFromEuler(new Euler(...fault.turn.map(a=>a*Math.PI/180))))).toArray().slice(0,3)}
 return {placed,attachments:[],groups:[],steps:[{id:'repair-build',name:'Repair assembly'}],activeStep:0,repairPuzzle:{id,...context}}
}
function relative(part,anchor){const inverse=q(anchor).invert();return {position:new Vector3(...part.position).sub(new Vector3(...anchor.position)).applyQuaternion(inverse),rotation:inverse.multiply(q(part))}}
export function checkRepairBuild(id,placed){
 const p=repairBuildById(id),reference=repairReference(id),anchor=placed.find(item=>item.id===reference[p.anchor].id),checks=[]
 if(!anchor)return {passed:false,checks:[{label:'Reference assembly',pass:false,detail:'The reference part is missing. Undo its deletion or reset the puzzle.'}]}
 const faults=new Set(p.faults.map(f=>f.index))
 const evaluate=(index,twistFree=false)=>{
  const expected=reference[index],actual=placed.find(item=>item.id===expected.id)
  if(!actual||actual.model!==expected.model||actual.ghost)return {pass:false,detail:'The original required part is missing or has been replaced.'}
  const target=relative(expected,reference[p.anchor]),current=relative(actual,anchor)
  const mm=target.position.distanceTo(current.position)/.025
  const angle=(twistFree?new Vector3(0,1,0).applyQuaternion(target.rotation).angleTo(new Vector3(0,1,0).applyQuaternion(current.rotation)):target.rotation.angleTo(current.rotation))*180/Math.PI
  const pass=mm<=1&&angle<=3&&Math.abs(actual.scale-expected.scale)<1e-6
  return {pass,detail:pass?'Seated and aligned within 1 mm and 3°.':`${mm>1?'Position is not seated. ':''}${angle>3?'Axis/orientation is misaligned. ':''}Compare the mating parts; use Snap and Level.`}
 }
 checks.push({label:'Preserve the rest of the assembly',pass:reference.every((_,i)=>faults.has(i)||evaluate(i).pass),detail:'Required parts must remain in their original relative positions; moving the whole assembly is allowed.'})
 for(const fault of p.faults)checks.push({label:fault.label,...evaluate(fault.index,fault.twistFree)})
 return {passed:checks.every(c=>c.pass),checks}
}
