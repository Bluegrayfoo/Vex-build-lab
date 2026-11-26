import {Box3,Euler,Matrix4,Quaternion,Vector3} from 'three'
import {isMotor,isWheel,isRotating,motorTargets} from './simulatorDevices.js'
import {WORKSPACE_TO_METERS,measureWheel} from './simulatorGeometry.js'
import catalog from './partsCatalog.js'
const names=new Map(catalog.map(p=>[p.model,p.name]))
const name=p=>names.get(p.model)||p.name
const key=(a,b)=>[a,b].sort().join('|')
const toothCount=p=>Number(name(p).match(/(\d+)\s*Tooth/i)?.[1]||0)
const vector=v=>new Vector3(v.x,v.y,v.z)
const quat=q=>new Quaternion(q.x,q.y,q.z,q.w)
const IDENTITY={x:0,y:0,z:0,w:1}
export function buildMechanism(model,shape,attachments,config,getPoints) {
 const parent=new Map(model.parts.map(p=>[p.id,p.id])),byId=new Map(model.parts.map(p=>[p.id,p])),shapes=new Map(shape.parts.map(p=>[p.id,p]))
 const find=id=>{let root=id;while(parent.get(root)!==root)root=parent.get(root);while(id!==root){const next=parent.get(id);parent.set(id,root);id=next}return root}
 const union=(a,b)=>{const x=find(a),y=find(b);if(x!==y)parent.set(y,x)}
 const receivers=[],males=[],bearings=[],ignored=new Set(),warnings=[]
 const points=p=>getPoints(p,false).map(s=>({...s,position:s.position.clone().multiplyScalar(WORKSPACE_TO_METERS).sub(shape.center)}))
 for(const part of model.parts){
  const geometry=shapes.get(part.id)
  if(!geometry)continue
  const r=new Quaternion().setFromEuler(new Euler(...geometry.rotation)),bounds=new Box3().copy(geometry.geometry.boundingBox),corners=[]
  for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z])corners.push(new Vector3(x,y,z).multiplyScalar(geometry.scale).applyQuaternion(r).add(geometry.position))
  for(const p of points(part))receivers.push({...p,id:part.id})
  for(const p of getPoints(part,true)){
   if(!['pin','shaft'].includes(p.kind))continue
   const position=p.position.clone().multiplyScalar(WORKSPACE_TO_METERS).sub(shape.center)
   const projections=corners.map(v=>v.clone().sub(position).dot(p.axis))
   let min=Math.min(...projections),max=Math.max(...projections)
   if(p.kind==='pin'&&p.alignmentPosition){const shoulder=p.alignmentPosition.clone().multiplyScalar(WORKSPACE_TO_METERS).sub(shape.center).sub(position).dot(p.axis);if(Math.abs(shoulder)>.0001){min=Math.min(0,shoulder);max=Math.max(0,shoulder)}}
   males.push({...p,id:part.id,position,min,max})
  }
 }
 for(const male of males)for(const hole of receivers){
  if(male.id===hole.id||!['hole','shaftHole'].includes(hole.kind)||Math.abs(male.axis.dot(hole.axis))<.97)continue
  const delta=hole.position.clone().sub(male.position),along=delta.dot(male.axis)
  if(delta.clone().cross(male.axis).length()>.0012||along<male.min-.001||along>male.max+.001)continue
  ignored.add(key(male.id,hole.id))
  if(male.kind==='pin'||(hole.kind==='shaftHole'&&!isMotor(byId.get(hole.id))))union(male.id,hole.id)
  else bearings.push({a:hole.id,b:male.id,pivot:hole.position,axis:male.axis.clone(),motorId:isMotor(byId.get(hole.id))?hole.id:null})
 }
 // Separate tire/hub catalog pieces seat on the same axle and rotate together.
 const hubs=model.rotating.filter(p=>/hub/i.test(name(p)))
 for(const wheel of model.wheels)for(const hub of hubs){
  const delta=wheel.origin.clone().sub(hub.origin)
  if(Math.abs(wheel.axis.dot(hub.axis))>.98&&delta.clone().cross(wheel.axis).length()<.001&&Math.abs(delta.dot(wheel.axis))<.025)union(wheel.id,hub.id)
 }
 // An explicit connection is authoritative when present in newer/saved builds.
 for(const attachment of attachments)if(['fixed','pin','standoff'].includes(attachment.type)&&parent.has(attachment.firstId)&&parent.has(attachment.secondId))union(attachment.firstId,attachment.secondId)
 // Direct motor output is a bearing, never a command to teleport a chosen part.
 for(const motor of model.motors){
  const candidates=motorTargets(motor,model,config.devices?.[motor.id])
  const direct=candidates.filter(p=>{
   if(Math.abs(p.axis.dot(motor.axis))<.98||p.origin.clone().sub(motor.origin).cross(motor.axis).length()>.0012)return false
   const socket=motor.origin.clone().sub(shape.center)
   return males.some(m=>m.id===p.id&&m.kind==='shaft'&&socket.clone().sub(m.position).dot(m.axis)>=m.min-.004&&socket.clone().sub(m.position).dot(m.axis)<=m.max+.004)
  })
  if(direct.length){for(const output of direct.slice(1))union(direct[0].id,output.id);bearings.push({a:motor.id,b:direct[0].id,pivot:motor.origin.clone().sub(shape.center),axis:motor.axis.clone(),motorId:motor.id});for(const p of direct)ignored.add(key(motor.id,p.id))}
 }
 const groups=new Map()
 for(const p of shape.parts){const id=find(p.id);if(!groups.has(id))groups.set(id,{id,parts:[],center:new Vector3()});groups.get(id).parts.push(p)}
 for(const group of groups.values()){const box=new Box3();for(const p of group.parts){const b=p.geometry.boundingBox.clone().applyMatrix4(new Matrix4().compose(p.position,new Quaternion().setFromEuler(new Euler(...p.rotation)),new Vector3(p.scale,p.scale,p.scale)));box.union(b)}group.center=box.getCenter(new Vector3())}
 const componentOf=new Map(model.parts.map(p=>[p.id,find(p.id)]))
 const hinges=[],seen=new Map(),motorHinges=new Map(),lockedMotors=new Set()
 for(const bearing of bearings){
  const a=find(bearing.a),b=find(bearing.b)
  if(a===b){if(bearing.motorId)lockedMotors.add(bearing.motorId);if(bearing.motorId)warnings.push(`${byId.get(bearing.motorId).name}: output is fixed to its housing; motor is mechanically locked.`);continue}
  const id=key(a,b),existing=seen.get(id)
  if(existing){if(Math.abs(existing.axis.dot(bearing.axis))<.98||bearing.pivot.clone().sub(existing.pivot).cross(existing.axis).length()>.002){existing.locked=true;warnings.push('Two incompatible bearing axes connect the same assemblies; they are locked.')}if(bearing.motorId)motorHinges.set(bearing.motorId,existing);continue}
  const h={...bearing,a,b,id};seen.set(id,h);hinges.push(h);if(bearing.motorId)motorHinges.set(bearing.motorId,h)
 }
 const gears=model.rotating.filter(p=>/gear/i.test(name(p))&&toothCount(p)),couplings=[]
 const centerOf=p=>{const part=shapes.get(p.id),point=p.origin.clone().sub(shape.center);return point.addScaledVector(p.axis,part.position.clone().sub(point).dot(p.axis))}
 for(let i=0;i<gears.length;i++)for(let j=i+1;j<gears.length;j++){
  const a=gears[i],b=gears[j],rA=toothCount(a)*.0127/24,rB=toothCount(b)*.0127/24,d=centerOf(b).sub(centerOf(a)),alignment=a.axis.dot(b.axis)
  if(find(a.id)===find(b.id)||Math.abs(alignment)<.98||Math.abs(d.dot(a.axis))>.004||Math.abs(d.clone().projectOnPlane(a.axis).length()-(rA+rB))>.0015)continue
  couplings.push({a:find(a.id),b:find(b.id),axisA:a.axis,axisB:b.axis,rA,rB,sign:Math.sign(alignment),kind:'gear',anchorA:centerOf(a),anchorB:centerOf(b),length:rA+rB});ignored.add(key(a.id,b.id))
 }
 const bands=[]
 for(const attachment of attachments){
  const a=shapes.get(attachment.firstId),b=shapes.get(attachment.secondId)
  if(!a||!b)continue
  const settings=config.elastic?.[attachment.id]||{},aa=settings.firstAnchor||attachment.firstAnchor||[0,0,0],bb=settings.secondAnchor||attachment.secondAnchor||[0,0,0]
  const anchorA=new Vector3(...aa).multiplyScalar(.001).applyEuler(new Euler(...a.rotation)).add(a.position)
  const anchorB=new Vector3(...bb).multiplyScalar(.001).applyEuler(new Euler(...b.rotation)).add(b.position)
  const distance=anchorA.distanceTo(anchorB)
  if(attachment.type==='rubber')bands.push({id:attachment.id,a:find(a.id),b:find(b.id),anchorA,anchorB,rest:Math.max(.001,Number(settings.restLength)||Number(attachment.restLength)||distance*.7),stiffness:Math.max(.1,Math.min(1000,Number(settings.stiffness)||40)),damping:.3})
  if(attachment.type==='chain'){
   const pa=byId.get(a.id),pb=byId.get(b.id),ta=toothCount(pa),tb=toothCount(pb)
   if(ta&&tb&&Math.abs(pa.axis.dot(pb.axis))>.98&&find(a.id)!==find(b.id))couplings.push({a:find(a.id),b:find(b.id),axisA:pa.axis,axisB:pb.axis,rA:ta*.00635/(2*Math.PI),rB:tb*.00635/(2*Math.PI),sign:-Math.sign(pa.axis.dot(pb.axis)),kind:'chain',anchorA,anchorB,length:distance})
  }
 }
 const roots=[...groups.values()].sort((a,b)=>b.parts.filter(p=>!isRotating(byId.get(p.id))).length-a.parts.filter(p=>!isRotating(byId.get(p.id))).length||b.parts.length-a.parts.length)
 const root=roots[0]?.id
 return {groups:[...groups.values()],componentOf,hinges,motorHinges,lockedMotors,couplings,bands,ignored,warnings,root,model,shape}
}

export function rubberImpulse(a,b,anchorA,anchorB,rest,stiffness,damping,dt) {
 const delta=anchorB.clone().sub(anchorA),length=delta.length()
 if(length<=rest||length<1e-8)return {impulse:new Vector3(),tension:0}
 const direction=delta.divideScalar(length),va=a.velocityAtPoint(anchorA),vb=b.velocityAtPoint(anchorB)
 const speed=vector(vb).sub(vector(va)).dot(direction)
 const inverseAt=(body,anchor)=>{const linear=body.effectiveInvMass(),lever=anchor.clone().sub(vector(body.worldCom())).cross(direction);return linear.x*direction.x*direction.x+linear.y*direction.y*direction.y+linear.z*direction.z*direction.z+inverseInertia(body,lever)}
 const invMass=inverseAt(a,anchorA)+inverseAt(b,anchorB)
 const impulse=Math.max(0,(stiffness*(length-rest)+damping*speed)*dt/(1+damping*dt*invMass+stiffness*dt*dt*invMass))
 return {impulse:direction.multiplyScalar(Math.min(impulse,20*dt)),tension:Math.min(impulse,20*dt)/dt}
}
function inverseInertia(body,axis){
 const m=body.effectiveWorldInvInertia()
 return axis.x*(m.m11*axis.x+m.m12*axis.y+m.m13*axis.z)+axis.y*(m.m12*axis.x+m.m22*axis.y+m.m23*axis.z)+axis.z*(m.m13*axis.x+m.m23*axis.y+m.m33*axis.z)
}
export function createMechanism(world,R,plan,initial) {
 // Keep the owning set, not just the React Rapier world proxy: that proxy can
 // point at a replacement world after reset, with reused numeric body handles.
 const ownerBodies=world.bodies
 let disposed=false
 const isAlive=()=>!disposed&&!!ownerBodies.raw&&world.bodies===ownerBodies
 const bodies=new Map(),colliderParts=new Map(),motors=new Map(),hingeJoints=new Map(),joints=[],wheelData=[],couplings=[],bands=[],angles=new Map(),status=[...plan.warnings]
 const groups=new Map(plan.groups.map(g=>[g.id,g]))
 const bodyPoint=(body,local)=>local.clone().applyQuaternion(quat(body.rotation())).add(vector(body.translation()))
 const localAnchor=(id,p)=>p.clone().sub(groups.get(id).center)
 const models=new Map(plan.model.parts.map(p=>[p.id,p]))
 for(const group of plan.groups){
  const pos=group.center.clone().add(initial)
  const body=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(pos.x,pos.y,pos.z).setCcdEnabled(true).setLinearDamping(.08).setAngularDamping(.15).setAdditionalSolverIterations(8))
  bodies.set(group.id,body)
  for(const part of group.parts){
   const model=models.get(part.id),rotation=new Quaternion().setFromEuler(new Euler(...part.rotation)),position=part.position.clone().sub(group.center)
   let desc
   if(isWheel(model)){
    const pivot=model.origin.clone().sub(plan.shape.center).sub(part.position).applyQuaternion(rotation.clone().invert()).divideScalar(part.scale)
    const wheel=measureWheel(part.geometry,model.localAxis,pivot,part.scale),center=wheel.center.clone().applyQuaternion(rotation).add(position)
    const q=new Quaternion().setFromUnitVectors(new Vector3(0,1,0),model.axis)
    desc=R.ColliderDesc.roundCylinder(wheel.halfWidth-wheel.rounding,wheel.radius-wheel.rounding,wheel.rounding).setTranslation(center.x,center.y,center.z).setRotation(q).setFriction(.8)
    wheelData.push({id:part.id,bodyId:group.id,center,axis:model.axis.clone(),radius:wheel.radius,restCenter:wheel.center.clone().applyQuaternion(rotation).add(part.position)})
   }else desc=R.ColliderDesc.convexHull(part.hull)?.setTranslation(position.x,position.y,position.z).setRotation(rotation).setFriction(.35)
   if(!desc)continue
   const collider=world.createCollider(desc.setDensity(650).setRestitution(0).setFrictionCombineRule(R.CoefficientCombineRule.Min).setActiveHooks(R.ActiveHooks.FILTER_CONTACT_PAIRS),body)
   colliderParts.set(collider.handle,part.id)
  }
 }
 for(const hinge of plan.hinges){
  const a=bodies.get(hinge.a),b=bodies.get(hinge.b),aa=localAnchor(hinge.a,hinge.pivot),bb=localAnchor(hinge.b,hinge.pivot)
  const data=hinge.locked?R.JointData.fixed(aa,IDENTITY,bb,IDENTITY):R.JointData.revolute(aa,bb,hinge.axis)
  const joint=world.createImpulseJoint(data,a,b,true)
  // Convex chassis/lock-beam hulls fill the axle holes and wheel recesses.
  // A seated wheel bearing constrains these two assemblies already: solving
  // their artificial hull contacts as well can stall the axle or tear the
  // numerical joint apart. Contacts with every other body remain enabled.
  const wheelBearing=[hinge.a,hinge.b].some(id=>groups.get(id).parts.some(part=>isWheel(models.get(part.id))))
  if(wheelBearing){a.setAdditionalSolverIterations(24);b.setAdditionalSolverIterations(24)}
  joint.setContactsEnabled(!wheelBearing);joints.push(joint);hingeJoints.set(hinge.id,joint)
 }
 for(const motor of plan.model.motors){
  const inputId=plan.componentOf.get(motor.id),input=bodies.get(inputId),h=plan.motorHinges.get(motor.id)
  if(!input)continue
  let output,outputId,joint,sign=1,locked=false
  if(h){outputId=h.a===inputId?h.b:h.a;output=bodies.get(outputId);locked=!!h.locked;joint=hingeJoints.get(h.id);sign=Math.sign(motor.axis.dot(h.axis))*(h.a===inputId?1:-1)}
  else {
   if(plan.lockedMotors.has(motor.id)){locked=true;output=input;outputId=inputId}
   else {
    const p=motor.origin.clone().sub(plan.shape.center).add(initial)
    output=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(p.x,p.y,p.z).setAdditionalMassProperties(.005,{x:0,y:0,z:0},{x:1e-6,y:1e-6,z:1e-6},IDENTITY))
    outputId=`rotor:${motor.id}`;bodies.set(outputId,output)
    joint=world.createImpulseJoint(R.JointData.revolute(motor.origin.clone().sub(plan.shape.center).sub(groups.get(inputId).center),{x:0,y:0,z:0},motor.axis),input,output,true);joints.push(joint)
   }
  }
  if(!locked)joint.configureMotorModel(R.MotorModel.ForceBased)
  motors.set(motor.id,{input,output,inputId,outputId,joint,sign,axis:motor.axis.clone(),locked,angle:0,previousRotation:new Quaternion(),hold:null});angles.set(motor.id,0)
 }
 for(const coupling of plan.couplings){
  const c={...coupling,bodyA:bodies.get(coupling.a),bodyB:bodies.get(coupling.b)}
  const supports=id=>plan.hinges.filter(h=>h.a===id||h.b===id).map(h=>h.a===id?h.b:h.a)
  const shared=supports(c.a).find(id=>supports(c.b).includes(id))
  c.carrier=bodies.get(shared)

  c.localA=localAnchor(c.a,c.anchorA);c.localB=localAnchor(c.b,c.anchorB)
  if(c.kind==='chain'){
   const j=world.createImpulseJoint(R.JointData.rope(c.length,c.localA,c.localB),c.bodyA,c.bodyB,true);j.setContactsEnabled(true);joints.push(j)
  }
  couplings.push(c)
 }
 for(const band of plan.bands)bands.push({...band,bodyA:bodies.get(band.a),bodyB:bodies.get(band.b),localA:localAnchor(band.a,band.anchorA),localB:localAnchor(band.b,band.anchorB),tension:0})
 const motorWheels=new Map()
 for(const [id,motor]of motors){
  const reached=new Map([[motor.outputId,1]]),queue=[motor.outputId]
  while(queue.length){const current=queue.shift();for(const c of couplings){let next,gain;if(c.a===current){next=c.b;gain=(c.kind==='chain'?1:-1)*c.rA/c.rB}else if(c.b===current){next=c.a;gain=(c.kind==='chain'?1:-1)*c.rB/c.rA}else continue;if(!reached.has(next)){reached.set(next,reached.get(current)*gain);queue.push(next)}}}
  motorWheels.set(id,wheelData.filter(w=>reached.has(w.bodyId)).map(w=>({...w,gain:reached.get(w.bodyId)*Math.sign(motor.axis.dot(w.axis)||1)})))
 }
 const root=bodies.get(plan.root)
 const connected=new Set(plan.root?[plan.root]:[])
 let added=true;while(added){added=false;for(const h of [...plan.hinges,...plan.couplings.filter(c=>c.kind==='chain')])if(connected.has(h.a)!==connected.has(h.b)){connected.add(h.a);connected.add(h.b);added=true}}
 const loose=plan.groups.filter(g=>!connected.has(g.id))
 if(loose.length)status.push(`${loose.length} assembly/assemblies are not fixed to the chassis; they can fall or move independently.`)
 return {bodies,get root(){return isAlive()?root:undefined},groups,motors,angles,bands,couplings,wheels:wheelData,motorWheels,status,
  filter:(a,b)=>plan.ignored.has(key(colliderParts.get(a),colliderParts.get(b)))?0:R.SolverFlags.COMPUTE_IMPULSE,
  point:bodyPoint,
  rootWheels:()=>isAlive()&&root?wheelData.filter(w=>connected.has(w.bodyId)).map(w=>({id:w.id,radius:w.radius,center:bodyPoint(bodies.get(w.bodyId),w.center).sub(vector(root.translation())).applyQuaternion(quat(root.rotation()).invert()),axis:w.axis})):[],
  step(commands,dt,stops=new Map(),torques=new Map()){
   if(!isAlive())return
   const drives=new Map()
   for(const [id,motor]of motors){
    if(motor.locked)continue
    // Read the actual relative pose, not solver velocity (contact correction
    // can leave a nonzero velocity while the constrained pose is stationary).
    const relative=quat(motor.input.rotation()).invert().multiply(quat(motor.output.rotation()))
    const delta=relative.clone().multiply(motor.previousRotation.clone().invert())
    let change=2*Math.atan2(new Vector3(delta.x,delta.y,delta.z).dot(motor.axis),delta.w)
    if(change>Math.PI)change-=2*Math.PI;if(change< -Math.PI)change+=2*Math.PI
    motor.angle+=change;motor.previousRotation.copy(relative);angles.set(id,motor.angle)
    const command=commands.get(id),stop=stops.get(id)
    if(command===undefined&&!stop){motor.hold=null;continue}
    if(stop==='COAST')continue
    let desired=(command||0)*Math.PI*4
    if(stop==='HOLD'){motor.hold??=motor.angle;desired=(motor.hold-motor.angle)*8}else motor.hold=null
    // Let Rapier solve motor torque together with bearing and ground contact
    // constraints. A free-rotor impulse alone misses the inertia of the robot
    // translated by a rolling wheel and incorrectly stalls against traction.
    motor.input.wakeUp();motor.output.wakeUp()
    const damping=(stop==='BRAKE'?.04:.2)/(Math.PI*4)*(torques?.get(id)??1)
    const drive=drives.get(motor.joint)||{weighted:0,damping:0}
    drive.weighted+=Math.max(-Math.PI*4,Math.min(Math.PI*4,desired))*motor.sign*damping;drive.damping+=damping;drives.set(motor.joint,drive)
   }
   for(const motor of motors.values())if(!motor.locked){const drive=drives.get(motor.joint);motor.joint.configureMotorVelocity(drive?drive.weighted/drive.damping:0,drive?.damping||0)}
   for(const c of couplings){
    if(c.kind==='chain'&&bodyPoint(c.bodyA,c.localA).distanceTo(bodyPoint(c.bodyB,c.localB))<c.length-.003)continue
    const a=c.axisA.clone().applyQuaternion(quat(c.bodyA.rotation())).normalize(),b=c.axisB.clone().applyQuaternion(quat(c.bodyB.rotation())).normalize()
    const separation=bodyPoint(c.bodyB,c.localB).sub(bodyPoint(c.bodyA,c.localA))
    if(c.kind==='gear'&&(Math.abs(a.dot(b))<.95||Math.abs(separation.dot(a))>.006||Math.abs(separation.projectOnPlane(a).length()-c.length)>.002))continue
    const carrierVelocity=c.carrier?vector(c.carrier.angvel()):new Vector3()
    const error=c.rA*vector(c.bodyA.angvel()).sub(carrierVelocity).dot(a)+c.sign*c.rB*vector(c.bodyB.angvel()).sub(carrierVelocity).dot(b)
    const reaction=a.clone().multiplyScalar(c.rA).addScaledVector(b,c.sign*c.rB)
    const inv=c.rA*c.rA*inverseInertia(c.bodyA,a)+c.rB*c.rB*inverseInertia(c.bodyB,b)+(c.carrier?inverseInertia(c.carrier,reaction):0)
    if(inv<1e-9)continue
    const impulse=Math.max(-20*dt,Math.min(20*dt,-error/inv*.8))
    c.bodyA.applyTorqueImpulse(a.multiplyScalar(c.rA*impulse),Math.abs(impulse)>1e-7)
    c.bodyB.applyTorqueImpulse(b.multiplyScalar(c.sign*c.rB*impulse),Math.abs(impulse)>1e-7)
    c.carrier?.applyTorqueImpulse(reaction.multiplyScalar(-impulse),Math.abs(impulse)>1e-7)
   }
   for(const band of bands){
    if(band.a===band.b)continue
    const a=bodyPoint(band.bodyA,band.localA),b=bodyPoint(band.bodyB,band.localB),result=rubberImpulse(band.bodyA,band.bodyB,a,b,band.rest,band.stiffness,band.damping,dt)
    band.tension=result.tension
    if(result.impulse.lengthSq()<1e-12)continue
    band.bodyA.applyImpulseAtPoint(result.impulse,a,true);band.bodyB.applyImpulseAtPoint(result.impulse.clone().negate(),b,true)
   }
  },
  dispose(){
   if(disposed)return
   // isValid() itself calls WASM and is unsafe after the owning world is freed.
   // A missing raw set means the parent already released all of these bodies.
   if(isAlive())for(const body of bodies.values())if(body.isValid())world.removeRigidBody(body)
   disposed=true
   bodies.clear();motors.clear();hingeJoints.clear();colliderParts.clear();motorWheels.clear();angles.clear()
   joints.length=0;bands.length=0;couplings.length=0
  }
 }
}

// React Rapier's useFilterContactPair registers in a passive effect. Our bodies
// are created in layout, so register their filter in that same synchronous
// lifetime: Rapier must never step a FILTER_CONTACT_PAIRS collider without it.
export function attachMechanism(world,R,plan,initial,filterContactPairHooks) {
 const mechanism=createMechanism(world,R,plan,initial)
 const hook={current:mechanism.filter}
 filterContactPairHooks.add(hook)
 const dispose=mechanism.dispose
 mechanism.dispose=()=>{
  dispose()
  filterContactPairHooks.delete(hook)
 }
 return mechanism
}
