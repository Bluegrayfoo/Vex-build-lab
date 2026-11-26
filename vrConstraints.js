import {Vector3} from 'three'
import {receiverPickFrame} from './assemblyMath.js'
export function vrConstraintCandidates(items,tools,getPoints){
 const allowed=new Set(tools.types),only=tools.onlyIds&&new Set(tools.onlyIds),excluded=new Set(tools.excludeIds)
 const candidates=[]
 for(const item of items){
  if(only&&!only.has(item.id)||excluded.has(item.id))continue
  for(const pins of [true,false])for(const point of getPoints(item,pins)){
   const type=point.kind||(pins?'pin':'hole');if(allowed.size&&!allowed.has(type))continue
   const frame=pins?{axis:point.axis,position:point.hitPosition||point.position,markerPosition:point.hitPosition||point.position,alignmentPosition:point.alignmentPosition||point.position,side:1}:receiverPickFrame(point)
   if(tools.axis&&frame.axis.dot(new Vector3(...tools.axis).normalize())<.995)continue
   candidates.push({itemId:item.id,local:point.local.toArray(),type,span:point.span,side:frame.side,position:frame.position.toArray(),markerPosition:frame.markerPosition.toArray(),alignmentPosition:frame.alignmentPosition.toArray(),axis:frame.axis.toArray()})
  }
 }
 return candidates
}
export function nearestVRConstraint(candidates,worldTip,benchMatrix,radius=.025){
 let best=null,distance=radius
 for(const candidate of candidates){const d=new Vector3(...candidate.markerPosition).applyMatrix4(benchMatrix).distanceTo(worldTip);if(d<distance){distance=d;best=candidate}}
 return best
}
