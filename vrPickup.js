import {Box3} from 'three'
export function nearestGripPart(roots,tip,radius=.055){
 let best=null,distance=radius
 for(const root of roots){if(!root.userData.partId&&!root.userData.catalogPart)continue
  root.traverse(mesh=>{if(!mesh.isMesh||mesh.userData.action||mesh.material?.map?.isCanvasTexture)return
   const d=new Box3().setFromObject(mesh).distanceToPoint(tip)
   if(d<distance){distance=d;best=root}
  })
 }
 return best
}
