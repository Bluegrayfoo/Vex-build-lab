import {Matrix4,Quaternion,Vector3} from 'three'
export function headsetAnchor(position,direction){
 const forward=direction.clone().setY(0)
 if(forward.lengthSq()<.001)forward.set(0,0,-1)
 forward.normalize()
 return {position:[position.x,position.y-1.6,position.z],yaw:Math.atan2(-forward.x,-forward.z)}
}
// Apply this transform to the entire tracking space, never just the camera.
export function simulatorTrackingTransform(position,direction){
 const {yaw}=headsetAnchor(position,direction)
 const rotation=new Quaternion().setFromAxisAngle(new Vector3(0,1,0),-yaw)
 const translated=position.clone().applyQuaternion(rotation)
 return new Matrix4().compose(new Vector3(-translated.x,0,2.6-translated.z),rotation,new Vector3(1,1,1))
}
export function twoHandTransform(initial,leftStart,rightStart,left,right){
 const before=rightStart.clone().sub(leftStart),after=right.clone().sub(left)
 if(before.length()<.08||after.length()<.08)return initial.clone()
 const scale=Math.max(.25,Math.min(4,after.length()/before.length()))
 const rotation=new Quaternion().setFromUnitVectors(before.normalize(),after.normalize())
 const origin=leftStart.clone().add(rightStart).multiplyScalar(.5),center=left.clone().add(right).multiplyScalar(.5)
 const delta=new Matrix4().compose(new Vector3(),rotation,new Vector3(scale,scale,scale))
 delta.setPosition(center.sub(origin.applyMatrix4(delta)))
 return delta.multiply(initial)
}
