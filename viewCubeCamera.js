import {Spherical,Vector3} from 'three'

export function rotateCubeView(camera,target,dx,dy){
 const orbit=new Spherical().setFromVector3(camera.position.clone().sub(target))
 orbit.theta-=dx*.01
 orbit.phi=Math.max(.0001,Math.min(Math.PI-.0001,orbit.phi-dy*.01))
 camera.up.set(0,1,0)
 camera.position.copy(new Vector3().setFromSpherical(orbit).add(target))
 camera.lookAt(target)
}
export function snapCubeView(camera,target,direction){
 const radius=camera.position.distanceTo(target)
 camera.up.set(0,1,0)
 camera.position.copy(direction.clone().normalize().multiplyScalar(radius).add(target))
 camera.lookAt(target)
}
