import { AmbientLight, Box3, Color, DirectionalLight, Mesh, MeshStandardMaterial, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three'
import { STLLoader } from 'three/addons/loaders/STLLoader.js'
import { normalizePartGeometry } from './Builder3D'
import { partAppearance } from './partAppearance'

let renderer, queue = Promise.resolve()
// One reusable renderer and a queue avoid exhausting browser WebGL contexts
// when a gallery page contains many different builds.
export function renderGalleryPreview(items) {
  const job=queue.then(async()=>{
    const scene=new Scene(),geometries=new Map(),materials=new Map()
    scene.background=new Color('#e8e6df')
    try {
      renderer ||= new WebGLRenderer({antialias:true,alpha:false})
      renderer.setSize(480,320,false)
      const loader=new STLLoader()
      for(const item of items){
        const key=`${item.model}:${item.name}`
        if(!geometries.has(key)){
          const raw=await loader.loadAsync(item.model)
          const geometry=normalizePartGeometry(raw,item.name,item.model)
          if(raw!==geometry)raw.dispose()
          geometries.set(key,geometry)
        }
        const appearance=partAppearance(item),color=JSON.stringify(appearance)
        if(!materials.has(color))materials.set(color,new MeshStandardMaterial(appearance))
        const mesh=new Mesh(geometries.get(key),materials.get(color))
        mesh.position.fromArray(item.position);mesh.rotation.set(...item.rotation);mesh.scale.setScalar(item.scale)
        scene.add(mesh)
      }
      const box=new Box3().setFromObject(scene),center=box.getCenter(new Vector3()),radius=Math.max(.1,box.getSize(new Vector3()).length()/2)
      const camera=new PerspectiveCamera(40,1.5,Math.max(.001,radius/1000),radius*100)
      camera.position.copy(center).addScaledVector(new Vector3(1,.7,1).normalize(),radius/Math.sin(Math.PI/9)*1.15);camera.lookAt(center)
      scene.add(new AmbientLight(0xffffff,1.8))
      const light=new DirectionalLight(0xffffff,2.5);light.position.copy(center).add(new Vector3(radius,2*radius,radius));scene.add(light);scene.add(light.target);light.target.position.copy(center)
      renderer.render(scene,camera)
      return renderer.domElement.toDataURL('image/jpeg',.8)
    } finally {geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());renderer?.renderLists.dispose()}
  })
  queue=job.catch(()=>{})
  return job
}
