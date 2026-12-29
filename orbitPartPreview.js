import {AmbientLight,Box3,DirectionalLight,Mesh,MeshStandardMaterial,PerspectiveCamera,Scene,Vector3,WebGLRenderer} from 'three'
import {STLLoader} from 'three/addons/loaders/STLLoader.js'
import {normalizePartGeometry} from './Builder3D'
import {partAppearance} from './partAppearance'

// All thumbnail interactions share one offscreen context, not one per catalog card.
let renderer
const geometries=new Map(),pending=new Map()
async function geometryFor(part){
 const key=`${part.model}:${part.name}`
 if(geometries.has(key)){const g=geometries.get(key);geometries.delete(key);geometries.set(key,g);return g}
 if(!pending.has(key))pending.set(key,new STLLoader().loadAsync(part.model).then(raw=>{
  const geometry=normalizePartGeometry(raw,part.name,part.model)
  if(raw!==geometry)raw.dispose()
  geometry.computeBoundingBox();geometries.set(key,geometry)
  while(geometries.size>4){const oldest=geometries.keys().next().value;geometries.get(oldest).dispose();geometries.delete(oldest)}
  return geometry
 }).finally(()=>pending.delete(key)))
 return pending.get(key)
}
export async function preparePartPreview(part){
 const geometry=await geometryFor(part)
 return (canvas,{yaw,polar})=>{
  renderer ||= new WebGLRenderer({antialias:true,alpha:true})
  renderer.setSize(256,256,false);renderer.setClearColor(0,0)
  const scene=new Scene(),material=new MeshStandardMaterial(partAppearance(part)),mesh=new Mesh(geometry,material)
  scene.add(mesh)
  const box=new Box3().setFromObject(mesh),center=box.getCenter(new Vector3()),radius=Math.max(.01,box.getSize(new Vector3()).length()/2)
  const camera=new PerspectiveCamera(35,1,Math.max(.00001,radius/1000),radius*100)
  const distance=radius/Math.sin(35*Math.PI/360)*1.12
  camera.position.copy(center).add(new Vector3(Math.sin(polar)*Math.sin(yaw),Math.cos(polar),Math.sin(polar)*Math.cos(yaw)).multiplyScalar(distance));camera.lookAt(center)
  scene.add(new AmbientLight(0xffffff,1.8))
  const key=new DirectionalLight(0xffffff,2.5);key.position.copy(camera.position);key.target.position.copy(center);scene.add(key,key.target)
  try{
   renderer.render(scene,camera)
   const context=canvas.getContext('2d');if(!context)throw new Error('Preview canvas unavailable')
   if(canvas.width!==256||canvas.height!==256){canvas.width=256;canvas.height=256}
   context.clearRect(0,0,256,256);context.drawImage(renderer.domElement,0,0)
  }finally{material.dispose();renderer.renderLists.dispose()}
 }
}
