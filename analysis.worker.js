import {BufferGeometry,Float32BufferAttribute,Box3,Vector3,Matrix4,Quaternion,Euler,Ray,DoubleSide} from 'three'
import {ConvexGeometry} from 'three/examples/jsm/geometries/ConvexGeometry.js'
import {MeshBVH} from 'three-mesh-bvh'
import {meshMassProperties,mechanismMobility} from './robotAnalysis.js'
import {describeDevices} from './simulatorDevices.js'
import {buildMechanism,createMechanism} from './simulatorMechanism.js'
import {robotPartHull} from './simulatorGeometry.js'

const vector=value=>new Vector3(...value)
export async function analyzeRobot({items,meshes,points,attachments=[],config={},referenceId,seconds=1},progress=()=>{}){
  const geometries=[],worldGeometries=[]
  let world,mechanism
  try{
    const bounds=new Box3(),surface=[],parts=[],solid=[],cache=new Map()
    for(const item of items){
      if(!cache.has(item.model)){
        const geometry=new BufferGeometry();geometry.setAttribute('position',new Float32BufferAttribute(meshes[item.model],3));geometry.computeBoundingBox();geometries.push(geometry)
        const vertices=[],positions=geometry.attributes.position
        for(let i=0;i<positions.count;i++)vertices.push(new Vector3().fromBufferAttribute(positions,i))
        const partEnvelope=new ConvexGeometry(vertices);worldGeometries.push(partEnvelope)
        cache.set(item.model,{geometry,shell:partEnvelope.attributes.position,bvh:new MeshBVH(geometry,{indirect:true}),mass:meshMassProperties(geometry),hull:robotPartHull(geometry,1)})
      }
      const {geometry,shell,bvh,mass,hull:localHull}=cache.get(item.model)
      const scale=(item.scale??.025)*.04,position=vector(item.position).multiplyScalar(.04),rotation=item.rotation||[0,0,0]
      const transform=new Matrix4().compose(position,new Quaternion().setFromEuler(new Euler(...rotation)),new Vector3(scale,scale,scale))
      const box=geometry.boundingBox.clone().applyMatrix4(transform);bounds.union(box)
      const hull=localHull.map(v=>v*scale)
      for(let i=0;i<shell.count;i++)surface.push(new Vector3().fromBufferAttribute(shell,i).applyMatrix4(transform))
      solid.push({box,bvh,inverse:transform.clone().invert(),volume:mass.volume*scale**3,center:mass.center.clone().applyMatrix4(transform)})
      parts.push({id:item.id,model:item.model,name:item.name,geometry,hull,position,rotation,scale})
    }
    if(!parts.length)throw new Error('Add parts to analyze your robot.')
    progress('Measuring the surface envelope…')
    const envelope=new ConvexGeometry(surface);worldGeometries.push(envelope)
    const envelopeVolume=meshMassProperties(envelope).volume
    if(envelopeVolume<1e-12)throw new Error('The model has no measurable enclosed volume.')
    const envelopeBVH=new MeshBVH(envelope,{indirect:true}),size=bounds.getSize(new Vector3()),pitch=Math.max(size.x,size.y,size.z)/64
    const count=size.toArray().map(v=>Math.max(1,Math.ceil(v/pitch))),cell=size.clone().divide(vector(count)),point=new Vector3(),ray=new Ray(point,new Vector3(1,.173,.317).normalize())
    const localRay=new Ray()
    const inside=(bvh,testRay=ray)=>{const hits=bvh.raycast(testRay,DoubleSide).map(h=>h.distance).filter(d=>d>1e-10).sort((a,b)=>a-b);let n=0,last=-1;for(const d of hits)if(d-last>1e-8){n++;last=d}return n%2===1}
    let occupied=0,enclosed=0
    // Union occupancy avoids double-counting intersections between CAD parts.
    for(let x=0;x<count[0];x++){
      for(let y=0;y<count[1];y++)for(let z=0;z<count[2];z++){
        point.set(bounds.min.x+(x+.5)*cell.x,bounds.min.y+(y+.5)*cell.y,bounds.min.z+(z+.5)*cell.z)
        if(!inside(envelopeBVH))continue
        enclosed++
        if(solid.some(s=>s.box.containsPoint(point)&&inside(s.bvh,localRay.copy(ray).applyMatrix4(s.inverse))))occupied++
      }
      if(x%8===0)progress(`Sampling material volume… ${Math.round(x/count[0]*100)}%`)
    }
    const totalVolume=solid.reduce((n,s)=>n+s.volume,0),com=new Vector3()
    for(const s of solid)com.addScaledVector(s.center,s.volume/Math.max(totalVolume,1e-12))
    const getPoints=(item,pins)=>(points[item.id]?.[pins?1:0]||[]).map(p=>({...p,position:vector(p.position),axis:vector(p.axis),...(p.alignmentPosition?{alignmentPosition:vector(p.alignmentPosition)}:{})}))
    const center=bounds.getCenter(new Vector3());parts.forEach(p=>p.position.sub(center))
    const shape={parts,center,halfSize:size.clone().multiplyScalar(.5)},model=describeDevices(items,getPoints),plan=buildMechanism(model,shape,attachments,config,getPoints)
    const reference=plan.componentOf.get(referenceId)||plan.root,mobility=mechanismMobility(plan,reference)
    progress('Testing gravity and rubber bands for one second…')
    const {default:R}=await import('@dimforge/rapier3d-compat');await R.init()
    world=new R.World({x:0,y:-9.81,z:0});world.timestep=1/120
    // Keep the design's world height; the workspace plane is the floor.
    world.createCollider(R.ColliderDesc.cuboid(Math.max(10,size.x*2),.01,Math.max(10,size.z*2)).setTranslation(center.x,-.01,center.z).setFriction(.6))
    mechanism=createMechanism(world,R,plan,center)
    const initial=new Map(parts.map(p=>{const id=plan.componentOf.get(p.id),group=mechanism.groups.get(id);return [p.id,p.position.clone().sub(group.center)]}))
    const hooks={filterContactPair:(a,b)=>mechanism.filter(a,b),filterIntersectionPair:()=>true}
    for(let i=0;i<Math.round(seconds*120);i++){mechanism.step(new Map(),1/120);world.step(undefined,hooks)}
    const motion={}
    for(const p of parts){const body=mechanism.bodies.get(plan.componentOf.get(p.id)),end=mechanism.point(body,initial.get(p.id)),start=p.position.clone().add(center);motion[p.id]=end.sub(start).multiplyScalar(1000).toArray()}
    return {density:enclosed?occupied/enclosed*100:0,com:com.divideScalar(.04).toArray(),minY:bounds.min.y/.04,maxY:bounds.max.y/.04,mobility,motion,reference:items.find(p=>plan.componentOf.get(p.id)===reference)?.name||'Chassis',warnings:plan.warnings,voxelMM:pitch*1000,seconds}
  }finally{mechanism?.dispose();world?.free();geometries.forEach(g=>g.dispose());worldGeometries.forEach(g=>g.dispose())}
}
if(typeof self!=='undefined'&&typeof self.postMessage==='function')self.onmessage=async event=>{
  try{const result=await analyzeRobot(event.data,message=>self.postMessage({progress:message}));self.postMessage({result})}
  catch(error){self.postMessage({error:error.message||'Analysis failed.'})}
}
