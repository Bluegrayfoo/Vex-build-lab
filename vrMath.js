import {Euler,Matrix4,Quaternion,Vector3} from 'three'
import {snapTypesMatch} from './snapCompatibility.js'
const v=p=>p?.isVector3?p.clone():new Vector3(...p)
const q=p=>new Quaternion().setFromEuler(new Euler(...(p.rotation||[0,0,0])))
export function groupIds(id,groups){
 const ids=new Set([id]);let changed=true
 while(changed){changed=false;for(const group of groups){const members=Array.isArray(group)?group:group.ids||[];if(members.some(id=>ids.has(id)))for(const id of members)if(!ids.has(id)){ids.add(id);changed=true}}}
 return [...ids]
}
export function transformAssembly(items,matrix){return items.map(p=>{
 const pose=new Matrix4().compose(v(p.position),q(p),new Vector3(1,1,1)).premultiply(matrix)
 const position=new Vector3(),rotation=new Quaternion();pose.decompose(position,rotation,new Vector3())
 return {...p,position:position.toArray(),rotation:new Euler().setFromQuaternion(rotation).toArray().slice(0,3)}
})}
// Use actual attachment positions and shoulders, preserving the approached side.
export function snapIndex(fixed,points,radius=.32){
 const cells=new Map(),key=(x,y,z)=>`${x},${y},${z}`
 for(const target of fixed)for(const point of [...points(target,false),...points(target,true)]){
  const xyz=point.position.toArray().map(n=>Math.floor(n/radius)),k=key(...xyz)
  if(!cells.has(k))cells.set(k,[]);cells.get(k).push({target,point})
 }
 return position=>{const [x,y,z]=position.toArray().map(n=>Math.floor(n/radius)),matches=[];for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)for(let dz=-1;dz<=1;dz++)matches.push(...(cells.get(key(x+dx,y+dy,z+dz))||[]));return matches}
}
export function dragSnap(moving,fixed,points,radius=.32,index=snapIndex(fixed,points,radius)){
 let best=null
 for(const part of moving)for(const a of [...points(part,false),...points(part,true)])for(const {target,point:b} of index(a.position)){
  if(!snapTypesMatch(a.kind,b.kind))continue
  const male=['pin','shaft'].includes(a.kind),receiver=male?b:a,peg=male?a:b
  const distance=a.position.distanceTo(b.position)
  if(distance>radius||best&&distance>=best.distance)continue
  const side=Math.sign(v(peg.alignmentPosition??peg.position).sub(receiver.position).dot(receiver.axis))||1
  const outward=v(receiver.axis).multiplyScalar(side)
  const desired=male?outward.clone().negate():v(b.axis).multiplyScalar(-side)
  const rotation=new Quaternion().setFromUnitVectors(v(a.axis),desired)
  if(a.up&&b.up){
   const from=v(a.up).applyQuaternion(rotation).projectOnPlane(desired).normalize(),to=v(b.up).projectOnPlane(desired).normalize()
   const angle=Math.atan2(desired.dot(from.clone().cross(to)),from.dot(to))
   rotation.premultiply(new Quaternion().setFromAxisAngle(desired,angle))
  }
  const anchor=male?v(a.alignmentPosition??a.position):v(a.position)
  const destination=male?v(b.position).addScaledVector(outward,(b.span??.15875)/2):v(b.alignmentPosition??b.position).addScaledVector(b.axis,(a.span??.15875)/2)
  const matrix=new Matrix4().makeRotationFromQuaternion(rotation)
  matrix.setPosition(destination.clone().sub(anchor.applyQuaternion(rotation)))
  best={distance,poses:transformAssembly(moving,matrix),point:destination,targetId:target.id}
 }
 return best
}
