import {Loader,Vector3} from 'three'
import {ConvexHull} from 'three/examples/jsm/math/ConvexHull.js'
import catalog from './partsCatalog.js'
const ids=new Map(catalog.map(part=>[part.model,part.id]))
export const partCollisionURL=model=>ids.has(model)?`/physics/parts/${ids.get(model)}.json`:`physics:missing:${model}`

// Precomputed convex pieces preserve openings without dynamic triangle meshes.
// Imported models still participate, with the existing convex fallback reported.
export class PartCollisionLoader extends Loader {
 load(url,onLoad,_progress,_onError){
  if(!url.startsWith('/physics/parts/')){queueMicrotask(()=>onLoad(null));return}
  this.manager.itemStart(url)
  fetch(url).then(response=>{
   if(!response.ok)throw new Error('Collision asset unavailable')
   return response.json()
  }).then(data=>{
   if(!Array.isArray(data.hulls)||!data.hulls.length)throw new Error('Invalid collision asset')
   return data
  }).then(data=>onLoad(data),()=>onLoad(null)).finally(()=>this.manager.itemEnd(url))
 }
}
const cache=new WeakMap()
export function partColliders(R,part,simplified=false){
 const scaleKey=`${part.scale}:${simplified}`
 let byGeometry=cache.get(R);if(!byGeometry){byGeometry=new WeakMap();cache.set(R,byGeometry)}
 const key=part.collision||part.hull
 let scales=byGeometry.get(key);if(!scales){scales=new Map();byGeometry.set(key,scales)}
 if(!scales.has(scaleKey))scales.set(scaleKey,buildPartColliders(R,part,simplified).map(d=>({shape:d.shape,center:d.localCenter,massFraction:d.massFraction})))
 return scales.get(scaleKey).map(p=>{const desc=new R.ColliderDesc(p.shape);desc.localCenter=p.center;desc.massFraction=p.massFraction;if(p.center)desc.setTranslation(p.center.x,p.center.y,p.center.z);return desc})
}
function buildPartColliders(R,part,simplified){
 const hulls=(simplified?part.collision?.proxyHulls:null)||part.collision?.hulls||[Array.from(part.hull,n=>n/part.scale)]
 const weights=simplified&&part.collision?.proxyHulls?part.collision.proxyVolumes:part.collision?.hullVolumes
 const pieces=[]
 for(let i=0;i<hulls.length;i++){
  const vertices=hulls[i],center={x:0,y:0,z:0},count=vertices.length/3
  for(let k=0;k<vertices.length;k+=3){center.x+=vertices[k]/count;center.y+=vertices[k+1]/count;center.z+=vertices[k+2]/count}
  const shifted=Float32Array.from(vertices,(value,k)=>(value-[center.x,center.y,center.z][k%3])*part.scale)
  const hull=new ConvexHull().setFromPoints(Array.from({length:count},(_,k)=>new Vector3(shifted[k*3],shifted[k*3+1],shifted[k*3+2])))
  const indices=[],positions=[],seen=new Map()
  for(const face of hull.faces){let edge=face.edge;do{const point=edge.head().point;if(!seen.has(point)){seen.set(point,positions.length/3);positions.push(point.x,point.y,point.z)}indices.push(seen.get(point));edge=edge.next}while(edge!==face.edge)}
  const desc=positions.length>=12?R.ColliderDesc.convexMesh(Float32Array.from(positions),Uint32Array.from(indices)):null
  if(!desc)continue
  center.x*=part.scale;center.y*=part.scale;center.z*=part.scale
  desc.localCenter=center;desc.setTranslation(center.x,center.y,center.z);desc.massFraction=weights?.[i]||1;pieces.push(desc)
 }
 if(R.ColliderDesc.compound&&pieces.length>1)return [R.ColliderDesc.compound(pieces.map(p=>p.shape),pieces.map(p=>p.localCenter),pieces.map(()=>({x:0,y:0,z:0,w:1})))]
 const total=pieces.reduce((sum,p)=>sum+p.massFraction,0)
 for(const piece of pieces)piece.massFraction/=total
 return pieces
}
