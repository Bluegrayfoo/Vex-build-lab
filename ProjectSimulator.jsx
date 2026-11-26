import WorkspaceModeToggle from './WorkspaceModeToggle'
import { Suspense, memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useLoader } from '@react-three/fiber'
import { Html, Line, OrbitControls, useGLTF, useProgress } from '@react-three/drei'
import { Physics, RigidBody, ConvexHullCollider, CuboidCollider, TrimeshCollider, useBeforePhysicsStep, useRapier } from '@react-three/rapier'
import { Box3, Euler, FileLoader, Matrix4, Quaternion, Vector3 } from 'three'
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js'
import { connectionPoints, normalizePartGeometry } from './Builder3D'
import { BEANBAG_CONTACT, driveRigidBody } from './simulatorPhysics'
import { beanbagHull, robotPartHull, FIELD_BASE_Y, WORKSPACE_TO_METERS } from './simulatorGeometry'


import { buildMechanism, attachMechanism } from './simulatorMechanism'
import SimulatorCoding from './SimulatorCoding'
import './CodeStudio.css'
import { describeDevices, wheelForward, motorKeyValue, MOTOR_KEYS } from './simulatorDevices'
import { tickProgram, stopProgram } from './simulatorProgram'
import { assemblyBatches, boundedPhysicsDelta, SIMULATION_STEP } from './simulatorPerformance'
import { fieldCollisionSurface } from './simulatorField'
import { partAppearance } from './partAppearance'
import SimulatorGame from './SimulatorGame.jsx'
import {loadZone,loadArc,outsideBag} from './simulatorGameModel.js'
import {useSimulatorMatch,MatchPanel} from './simulatorMatches'

const FIELD_MODEL = '/models/simulator/level-up/field_display.glb'
const COLLIDERS = '/models/simulator/level-up/colliders.json'
const ROOM_MODEL = '/models/simulator/environment/big-room-6.glb'
const FIELDS = { 'level-up': 'Level Up', plain: 'Plain field' }
const START = { x: 0, y: .25, z: .65, heading: 0 }
const EMPTY = []
const EMPTY_CONFIG = {}
function Brand() { return <div className="brand"><span className="brand-mark">V</span><span>BUILD LAB</span></div> }
function Dropdown({ value, options, onChange, label, disabled }) { return <select className="simulator-select" aria-label={label} disabled={disabled} value={value} onChange={e => onChange(e.target.value)}>{options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select> }

function Room() {
  const { scene } = useGLTF(ROOM_MODEL)
  const object = useMemo(() => {
    const copy = scene.clone(true), bounds = new Box3().setFromObject(copy), center = bounds.getCenter(new Vector3())
    // Room source units are mm. Put the bottom at zero, so the 2mm floor's
    // TOP is at 0.002m, not 0.004m. Field, room and robot all use meters.
    copy.position.set(-center.x * .001, -bounds.min.y * .001, -center.z * .001)
    copy.scale.setScalar(.001)
    copy.traverse(mesh => { if (mesh.isMesh) { mesh.castShadow = true; mesh.receiveShadow = true } })
    return copy
  }, [scene])
  return <RigidBody type="fixed" colliders="trimesh" friction={.85}><primitive object={object} /></RigidBody>
}
function Field({ data, fieldType, highDetail=false }) {
  const { scene } = useGLTF(fieldType==='plain'?'/models/simulator/plain/field.glb':highDetail?FIELD_MODEL:'/models/simulator/level-up/field_performance.glb')
  const copy = useMemo(() => { const object = scene.clone(true); object.traverse(mesh => { if (mesh.isMesh) { mesh.castShadow = true; mesh.receiveShadow = true } }); return object }, [scene])
  const surface = useMemo(() => fieldCollisionSurface(data), [data])
  return <><primitive object={copy} /><RigidBody type="fixed" colliders={false}><CuboidCollider args={surface.floorHalfSize} position={surface.floorPosition} friction={.85} restitution={.02}/><TrimeshCollider args={[surface.vertices, surface.indices]} friction={.85} restitution={.02} /></RigidBody></>
}
function Beanbag({ bag,network }) {
  const body=useRef(),flight=useRef(null),used=useRef(false),[loaded,setLoaded]=useState(!outsideBag(bag)),[bodyType,setBodyType]=useState(outsideBag(bag)?'fixed':'dynamic')
  const {world,rapier}=useRapier()
  const launch=()=>{
    if(used.current||loaded||!body.current)return
    if(network?.guest){network.requestLoad=bag.id;return}
    if(network&&(!network.match||network.match.status!=='running'||Date.now()<network.match.startedAt||Date.now()>=network.match.endsAt))return
    const target=loadZone(bag.color==='yellow'?(bag.position[2]<0?'blue':'red'):bag.color)
    let blocked=false
    world.forEachRigidBody(b=>{if(b.userData?.bagId&&b.handle!==body.current.handle){const p=b.translation();if(Math.abs(p.x-target[0])<.12&&Math.abs(p.z-target[2])<.12)blocked=true}})
    if(blocked)return
    used.current=true;flight.current={from:bag.position,to:target,t:0}
    body.current.setBodyType(rapier.RigidBodyType.KinematicPositionBased,true);setBodyType('kinematicPosition');setLoaded(true)
  }
  useFrame((_,dt)=>{
    if(network?.guest&&network.snapshot?.epoch===network.match?.startedAt&&network.snapshot?.loaded?.includes(bag.id)&&!loaded)setLoaded(true)
    if(network?.loadRequests?.has(bag.id)){network.loadRequests.delete(bag.id);launch()}
    if(!flight.current||network?.guest)return
    const f=flight.current;f.t=Math.min(1,f.t+Math.min(dt,.05)/.8)
    const p=loadArc(f.from,f.to,f.t);body.current?.setNextKinematicTranslation({x:p[0],y:p[1],z:p[2]})
    if(f.t===1){body.current?.setTranslation({x:f.to[0],y:f.to[1],z:f.to[2]},true);body.current?.setBodyType(rapier.RigidBodyType.Dynamic,true);body.current?.setLinvel({x:0,y:-.1,z:0},true);flight.current=null;setBodyType('dynamic')}
  })
  const { scene } = useGLTF(`/models/simulator/level-up/beanbag_${bag.color}.glb`)
  const { object, hull } = useMemo(() => {
    const object = scene.clone(true)
    object.traverse(mesh => {
      if (!mesh.isMesh) return
      mesh.castShadow = true; mesh.receiveShadow = true
    })
    return { object, hull: beanbagHull(scene) }
  }, [scene])
  return <><RigidBody ref={body} userData={{bagId:bag.id,netId:'bag:'+bag.id}} type={bodyType} colliders={false} position={bag.position} rotation={bag.rotation} ccd linearDamping={BEANBAG_CONTACT.linearDamping} angularDamping={BEANBAG_CONTACT.angularDamping} canSleep additionalSolverIterations={4}>
    <ConvexHullCollider args={[hull]} mass={BEANBAG_CONTACT.mass} friction={BEANBAG_CONTACT.friction} restitution={BEANBAG_CONTACT.restitution} frictionCombineRule={1} />
    <primitive object={object} scale={.001} />
  </RigidBody>{outsideBag(bag)&&!loaded&&(!network?.snapshot?.loaded?.includes(bag.id))&&<Html position={[bag.position[0],bag.position[1]+.12,bag.position[2]]} center><button className="sim-load-button" data-bag={bag.id} aria-label={'Load '+bag.color+' beanbag '+bag.id} title="Load into matching zone (zone must be empty)" onPointerDown={e=>e.stopPropagation()} onClick={e=>{e.stopPropagation();launch()}}>Load</button></Html>}</>
}
function useRobotShape(items) {
  const originals = useLoader(STLLoader, items.map(item => item.model))
  const shape = useMemo(() => {
    if (!items.length) return { parts: [], center: new Vector3(), halfSize: new Vector3(.15,.095,.18) }
    const bounds = new Box3(), geometries = new Map()
    const parts = items.map((item,index) => {
      const key = `${item.model}:${item.name}`
      if (!geometries.has(key)) {
        const geometry = normalizePartGeometry(originals[index], item.name, item.model)
        geometry.computeBoundingBox()
        geometries.set(key, geometry)
      }
      const geometry = geometries.get(key)
      const position = new Vector3(...item.position).multiplyScalar(WORKSPACE_TO_METERS)
      const rotation = item.rotation || [0,0,0], scale = (item.scale ?? .025) * WORKSPACE_TO_METERS
      const matrix = new Matrix4().compose(position,new Quaternion().setFromEuler(new Euler(...rotation,'XYZ')),new Vector3(scale,scale,scale))
      bounds.union(geometry.boundingBox.clone().applyMatrix4(matrix))
      return { id: item.id, model: item.model, name: item.name, geometry, hull: robotPartHull(geometry, scale), position, rotation, scale, color: item.color, opacity: item.opacity, category:item.category, material:item.material, colorOverride:item.colorOverride }
    })
    const center = bounds.getCenter(new Vector3())
    parts.forEach(part => part.position.sub(center))
    return { parts, center, halfSize: bounds.getSize(new Vector3()).multiplyScalar(.5) }
  }, [items, originals])
  useEffect(() => () => new Set(shape.parts.map(part => part.geometry)).forEach(geometry => geometry.dispose()), [shape])
  return shape
}
function RobotMeshes({ shape, ghost = false }) {
  if (!shape.parts.length) return <mesh castShadow><boxGeometry args={[.30,.19,.36]} /><meshStandardMaterial color={ghost?'#6b8fe3':'#df493d'} transparent={ghost} opacity={ghost ? .45 : 1} /></mesh>
  return shape.parts.map(part => <mesh key={part.id} geometry={part.geometry} position={part.position} rotation={part.rotation} scale={part.scale} castShadow receiveShadow><meshStandardMaterial {...partAppearance({...part,opacity:ghost?.45:part.opacity})} /></mesh>)
}
function useDriveKeys(control,enabled=true) {
  useEffect(() => {
    if(!enabled)return
    const clear = () => { control.current.keys.clear(); control.current.commands.clear(); control.current.manualMotors?.clear(); control.current.shift=false; stopProgram(control.current.program) }
    const down = e => {
      if(e.code==='Escape'){clear();return}
      if(e.target.closest?.('input,textarea,select') || e.target.isContentEditable || e.metaKey || e.ctrlKey || e.altKey) return
      control.current.shift=e.shiftKey
      if(/^(KeyW|KeyA|KeyS|KeyD|ArrowUp|ArrowDown|ArrowLeft|ArrowRight)$/.test(e.code) || MOTOR_KEYS.includes(e.code)) {
        e.preventDefault();control.current.keys.add(e.code)
        if(!MOTOR_KEYS.includes(e.code))stopProgram(control.current.program)
      }
    }
    const up = e => { control.current.keys.delete(e.code);control.current.shift=e.shiftKey }
    window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',clear);document.addEventListener('visibilitychange',clear)
    return()=>{clear();window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',clear);document.removeEventListener('visibilitychange',clear)}
  },[control,enabled])
}
function AssemblyInstances({ batch }) {
  const ref = useRef()
  useLayoutEffect(() => {
    batch.matrices.forEach((matrix, index) => ref.current.setMatrixAt(index, matrix))
    ref.current.instanceMatrix.needsUpdate = true
    ref.current.computeBoundingSphere()
  }, [batch])
  return <instancedMesh ref={ref} args={[batch.geometry, undefined, batch.matrices.length]} castShadow receiveShadow><meshStandardMaterial {...batch.material}/></instancedMesh>
}
function MovingAssembly({ assembly, engine }) {
  const ref=useRef()
  const batches=useMemo(()=>assemblyBatches(assembly),[assembly])
  useFrame(()=>{const body=engine.current?.bodies.get(assembly.id);if(!body||!ref.current)return;ref.current.position.copy(body.translation());ref.current.quaternion.copy(body.rotation())})
  return <group ref={ref}>{batches.map(batch=><AssemblyInstances key={batch.key} batch={batch}/>)}</group>
}
function PhysicsClock({paused=false}) {
  const { step } = useRapier()
  useFrame((_, delta) => {if(!paused)step(boundedPhysicsDelta(delta))}, -1)
  return null
}
function ElasticBand({ id, engine }) {
  const ref=useRef()
  useFrame(()=>{const e=engine.current,b=e?.bands.find(b=>b.id===id);if(!b||!ref.current)return
    const a=e.point(b.bodyA,b.localA),c=e.point(b.bodyB,b.localB),mid=a.clone().lerp(c,.5)
    mid.y-=Math.sqrt(Math.max(0,b.rest*b.rest-a.distanceToSquared(c)))*.5
    ref.current.geometry.setPositions([...a.toArray(),...mid.toArray(),...c.toArray()])
  })
  return <Line ref={ref} points={[[0,0,0],[0,0,0],[0,0,0]]} color="#ba8245" lineWidth={3}/>
}
function ChainLoop({ a, b, engine }) {
  const ref=useRef()
  useFrame(()=>{const e=engine.current,c=e?.couplings.find(c=>c.kind==='chain'&&c.a===a&&c.b===b);if(!c||!ref.current)return
    const first=e.point(c.bodyA,c.localA),second=e.point(c.bodyB,c.localB),direction=second.clone().sub(first).normalize(),axis=c.axisA.clone().applyQuaternion(c.bodyA.rotation()),side=new Vector3().crossVectors(axis,direction).normalize(),points=[]
    for(let i=0;i<=12;i++){const angle=Math.PI/2+i*Math.PI/12;points.push(...first.clone().addScaledVector(direction,Math.cos(angle)*c.rA).addScaledVector(side,Math.sin(angle)*c.rA).toArray())}
    for(let i=0;i<=12;i++){const angle=-Math.PI/2+i*Math.PI/12;points.push(...second.clone().addScaledVector(direction,Math.cos(angle)*c.rB).addScaledVector(side,Math.sin(angle)*c.rB).toArray())}
    points.push(...points.slice(0,3));ref.current.geometry.setPositions(points)
  })
  return <Line ref={ref} points={[[0,0,0],[0,0,0]]} color="#444a50" lineWidth={4}/>
}
function Robot({ items, attachments, onPose, model, config, control,network,uid='local',keyboard=true,spawnX=0 }) {
  const shape=useRobotShape(items),engine=useRef(),lastUI=useRef(0)
  useDriveKeys(control,keyboard)
  const {world,rapier,filterContactPairHooks}=useRapier()
  const devices=config.devices,elastic=config.elastic
  const plan=useMemo(()=>buildMechanism(model,shape,attachments,{devices,elastic},connectionPoints),[model,shape,attachments,devices,elastic])
  const forward=useMemo(()=>wheelForward(config.forwardWheelId?model.wheels.filter(w=>w.id===config.forwardWheelId):model.wheels).multiplyScalar(config.flipForward?-1:1),[model,config.forwardWheelId,config.flipForward])
  // Remove imperative bodies before Physics frees its world in passive cleanup.
  useLayoutEffect(()=>{
    const e=attachMechanism(world,rapier,plan,new Vector3(spawnX,FIELD_BASE_Y+shape.halfSize.y+.13,START.z),filterContactPairHooks);engine.current=e
    for(const [id,b]of e.bodies)b.userData={robot:true,netId:uid+':'+id}
    control.current.motorAngles=e.angles;control.current.mechanismStatus=e.status
    return()=>{engine.current=null;e.dispose()}
  },[world,rapier,plan,shape,control,filterContactPairHooks,uid,spawnX])
  useBeforePhysicsStep(()=>{
    const e=engine.current;if(!e?.root)return
    if(network&&(network.match?.status!=='running'||Date.now()<network.match.startedAt||Date.now()>=network.match.endsAt)){e.step(new Map(),world.timestep,new Map(model.motors.map(m=>[m.id,"BRAKE"])));return}
    if(network&&!keyboard){const input=network.inputs[uid];control.current.keys=new Set(input&&Date.now()-input.receivedAt<700?input.keys:[]);control.current.shift=!!input?.shift;control.current.manualMotors=new Map(input&&Date.now()-input.receivedAt<700?Object.entries(input.manual||{}).filter(p=>Array.isArray(p)&&typeof p[0]==='string'&&Number.isFinite(p[1])).map(([id,v])=>[id,Math.max(-1,Math.min(1,v))]):[])}
    const state=control.current,keys=state.keys,dt=world.timestep
    const bodyPose=e.root.translation(),bodyQ=e.root.rotation(),bodyForward=forward.clone().applyQuaternion(new Quaternion(bodyQ.x,bodyQ.y,bodyQ.z,bodyQ.w))
    const rawHeading=Math.atan2(bodyForward.x,bodyForward.z),previous=state.pythonHeading
    const heading=previous===undefined?rawHeading:previous+Math.atan2(Math.sin(rawHeading-previous),Math.cos(rawHeading-previous))
    state.pythonHeading=heading
    const velocity=e.root.linvel(),angular=e.root.angvel()
    tickProgram(state.program,dt,e.angles,{x:bodyPose.x,z:bodyPose.z,heading,vx:velocity.x,vz:velocity.z,angularVelocity:angular.y})
    const drive=(state.xrDrive?.forward||0)+(state.program?.drive?.drive||0)+(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0)
    const turn=(state.xrDrive?.turn||0)+(state.program?.drive?.turn||0)+(keys.has('KeyA')||keys.has('ArrowLeft')?1:0)-(keys.has('KeyD')||keys.has('ArrowRight')?1:0)
    const commands=new Map(state.program?.commands),stops=new Map(state.program?.stops),right=new Vector3().crossVectors(new Vector3(0,1,0),forward)
    let powered=false
    model.motors.forEach((motor,i)=>{
      const wheels=e.motorWheels.get(motor.id)||[]
      if(wheels.length){if(state.program?.driveStopped)stops.set(motor.id,state.program.driveStopped);powered=true;if(drive||turn){const wheel=wheels[0],rolling=new Vector3().crossVectors(wheel.axis,new Vector3(0,1,0)),side=Math.sign(wheel.restCenter.dot(right));commands.set(motor.id,Math.max(-1,Math.min(1,(drive+turn*side)*Math.sign(rolling.dot(forward)||1)/wheel.gain)));stops.delete(motor.id)}}
      const manual=state.manualMotors?.get(motor.id)||motorKeyValue(keys,i,state.shift)
      if(manual){commands.set(motor.id,manual*(config.devices?.[motor.id]?.reversed?-1:1));stops.delete(motor.id)}
    })
    if(!powered&&(drive||turn)){const wheels=e.rootWheels();if(wheels.length)driveRigidBody(e.root,world,rapier,shape.halfSize,drive,turn,forward,wheels)}
    if(state.program)state.program.driveStopped=null
    state.commands=commands;e.step(commands,dt,stops,state.program?.torques)
  })
  useFrame(()=>{
    const robot=engine.current?.root;if(!robot)return
    const now=performance.now()
    const updateUI=now-lastUI.current>250
    if(!updateUI)return
    const p=robot.translation(),q=robot.rotation(),direction=forward.clone().applyQuaternion(new Quaternion(q.x,q.y,q.z,q.w))
    const pose={x:p.x,y:p.y,z:p.z,heading:Math.atan2(direction.x,direction.z),quaternion:[q.x,q.y,q.z,q.w]}
    if(updateUI){lastUI.current=now;onPose(pose)}
  })
  return <>{plan.groups.map(g=><MovingAssembly key={g.id} assembly={g} engine={engine}/>)}{plan.bands.map(b=><ElasticBand key={b.id} id={b.id} engine={engine}/>)}{plan.couplings.filter(c=>c.kind==='chain').map((c,i)=><ChainLoop key={i} a={c.a} b={c.b} engine={engine}/>)}</>
}
function FrameRate({ onFrameRate }) {
  const sample = useRef({ elapsed: 0, frames: 0 })
  useFrame((_, delta) => {
    if (delta > .5) { sample.current = { elapsed: 0, frames: 0 }; return }
    sample.current.elapsed += delta; sample.current.frames++
    if (sample.current.elapsed >= 1) {
      onFrameRate(Math.round(sample.current.frames / sample.current.elapsed))
      sample.current = { elapsed: 0, frames: 0 }
    }
  })
  return null
}
function MatchRobot({player,index,userId,control,network}){
 const remote=useRef({keys:new Set(),manualMotors:new Map(),commands:new Map(),motorAngles:new Map(),outputAngles:new Map()})
 const items=player.data?.placed||EMPTY,model=useMemo(()=>describeDevices(items,connectionPoints),[items])
 return <Robot items={items} attachments={player.data?.attachments||EMPTY} model={model} config={player.data?.simulator||EMPTY_CONFIG} control={player.uid===userId?control:remote} keyboard={player.uid===userId} network={network} uid={player.uid} spawnX={index===0?-.28:.28} onPose={()=>{}}/>
}
function SharedField({network}){
 const {world,rigidBodyStates}=useRapier(),elapsed=useRef(0)
 useFrame((_,dt)=>{
  if(!network)return
  if(network.guest){
   const state=network.snapshot?.epoch===network.match?.startedAt?network.snapshot.bodies:null;if(!state)return
   world.forEachRigidBody(b=>{const p=state[b.userData?.netId];if(!Array.isArray(p)||p.length!==7||!p.every(Number.isFinite))return;const old=b.translation(),q=b.rotation(),alpha=1-Math.exp(-dt*24);b.setTranslation({x:old.x+(p[0]-old.x)*alpha,y:old.y+(p[1]-old.y)*alpha,z:old.z+(p[2]-old.z)*alpha},false);const next=new Quaternion(q.x,q.y,q.z,q.w).slerp(new Quaternion(...p.slice(3,7)),alpha);b.setRotation(next,false);const render=rigidBodyStates.get(b.handle);if(render){const matrix=new Matrix4().compose(new Vector3().copy(b.translation()),next,render.scale).premultiply(render.invertedWorldMatrix);matrix.decompose(render.object.position,render.object.quaternion,render.object.scale)}})
   return
  }
  elapsed.current+=dt;if(elapsed.current<.1)return;elapsed.current=0
  const bodies={},loaded=[]
  world.forEachRigidBody(b=>{const id=b.userData?.netId;if(!id)return;const p=b.translation(),q=b.rotation();bodies[id]=[p.x,p.y,p.z,q.x,q.y,q.z,q.w];if(b.userData.bagId&&!b.isFixed())loaded.push(b.userData.bagId)})
  network.publish?.({epoch:network.match?.startedAt||0,bodies,loaded,score:network.score||{total:0,events:[]}})
 },-.5)
 return null
}
export const World = memo(function World({ fieldType, items, attachments, onPose, debug, shadows, onFrameRate, model, config, control,immersive=false,passthrough=false,paused=false,onScore,network,players=[],userId }) {
  const raw = useLoader(FileLoader,fieldType==='plain'?'/models/simulator/plain/colliders.json':COLLIDERS)
  const data = useMemo(()=>JSON.parse(raw),[raw])
  return <><FrameRate onFrameRate={onFrameRate}/>{!passthrough&&<color attach="background" args={['#e9e6dc']} />}<ambientLight intensity={.9} /><directionalLight castShadow={shadows} position={[3,6,4]} intensity={1.6} shadow-mapSize={[1024,1024]} shadow-camera-left={-4} shadow-camera-right={4} shadow-camera-top={4} shadow-camera-bottom={-4} /><Physics gravity={[0,-9.81,0]} paused timeStep={SIMULATION_STEP} lengthUnit={.1} contactNaturalFrequency={120} numInternalPgsIterations={4} interpolate colliders={false} numSolverIterations={8} debug={debug}>
    <PhysicsClock paused={paused||!!network?.guest}/><SharedField network={network}/>{!passthrough&&<Room />}<Field data={data} fieldType={fieldType} highDetail={config.resolution==='high'}/>
    {fieldType==='level-up'&&data.beanbags.map(bag=><Beanbag key={bag.id} bag={bag} network={network}/>)}
    {fieldType==='level-up'&&<SimulatorGame bags={data.beanbags} onScore={onScore} network={network} enabled={!network||network.match?.status==='running'}/>}
    {network?players.map((p,i)=><MatchRobot key={p.uid} player={p} index={i} userId={userId} control={control} network={network}/>):<Robot items={items} attachments={attachments} onPose={onPose} model={model} config={config} control={control}/>}
  </Physics>{!immersive&&<OrbitControls makeDefault target={[0,.15,0]} minDistance={.25} maxDistance={7} maxPolarAngle={Math.PI/2.02}/>}</>
})
function Loading() {
  const {progress,loaded,total,item}=useProgress()
  return <Html center><div className="simulator-loading"><b>Loading simulator assets</b><div className="simulator-loading-bar"><i style={{width:`${Math.round(progress)}%`}}/></div><span>{loaded} / {total||1} files · {Math.round(progress)}%</span><small>{item?.split('/').pop()}</small></div></Html>
}
export default function ProjectSimulator({project,user,organizations,organizationIds,username,onBack,onConfigChange,onProgramsChange,saveStatus,onModeChange}) {
  const [fieldType,setFieldType]=useState('level-up'),[pose,setPose]=useState(START),[reset,setReset]=useState(0),[debug,setDebug]=useState(false),[shadows,setShadows]=useState(false),[fps,setFps]=useState(null),[autoDpr,setAutoDpr]=useState(1.5),[codingOpen,setCodingOpen]=useState(false)
  const items=project.data?.placed??EMPTY
  const config=project.data?.simulator||EMPTY_CONFIG,attachments=project.data?.attachments??EMPTY
  const quality=config.resolution||'auto'
  const qualitySample=useRef({slow:0,fast:0})
  useEffect(()=>{setAutoDpr(1.5);qualitySample.current={slow:0,fast:0}},[quality])
  const reportFrameRate=useCallback(value=>{
    setFps(value)
    if(quality!=='auto')return
    const sample=qualitySample.current
    sample.slow=value<40?sample.slow+1:0;sample.fast=value>=58?sample.fast+1:0
    if(sample.slow>=1){setAutoDpr(d=>Math.max(1,d-.25));sample.slow=0;sample.fast=0}
    if(sample.fast>=12){setAutoDpr(d=>Math.min(2,d+.25));sample.fast=0}
  },[quality])
  const resolution=quality==='auto'?autoDpr:quality==='high'?2:quality==='balanced'?1.5:1
  const model=useMemo(()=>describeDevices(items,connectionPoints),[items])
  const control=useRef({keys:new Set(),shift:false,manualMotors:new Map(),commands:new Map(),motorAngles:new Map(),outputAngles:new Map(),program:null})
  const [points,setPoints]=useState(0)
  const session=useSimulatorMatch(user,project,username,control)
  const reportScore=useCallback(total=>setPoints(total),[])
  useEffect(()=>{if(!session.network)return;const n=session.network;const t=setInterval(()=>{if(n.guest)setPoints(n.snapshot?.score?.total||0)},150);return()=>clearInterval(t)},[session.network])
  useEffect(()=>{if(session.match){setFieldType('level-up');setPoints(0);session.network.score={total:0,events:[]};session.network.snapshot=null;session.network.loadRequests.clear()}},[session.match?.startedAt,session.id])
  const resetField=()=>{if(session.match)return;setPoints(0);stopProgram(control.current.program);control.current.keys.clear();control.current.commands.clear();control.current.manualMotors.clear();control.current.motorAngles.clear();control.current.outputAngles.clear();delete control.current.pythonHeading;setReset(n=>n+1);setPose(START)}

  return <main className="simulator-page"><header className="simulator-header"><button className="back" onClick={onBack}>← <span>Project</span></button><Brand/><strong>SIMULATOR</strong><span>{project.name}</span><WorkspaceModeToggle mode="simulator" onChange={onModeChange||onBack}/><button className="header-square-button sim-code-toggle" aria-expanded={codingOpen} aria-controls="sim-coding-panel" onClick={()=>setCodingOpen(open=>!open)}><svg viewBox="0 0 32 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="2" y="2" width="28" height="20" rx="4"/><path d="m12 7-5 5 5 5m8-10 5 5-5 5m-3-12-2 10"/></svg>{codingOpen?'Scene view':'Code & Devices'}</button></header>
    <section className={`simulator-shell sim-clean-shell ${codingOpen?'sim-coding-view':''}`}><aside className="simulator-panel sim-view-panel" aria-label="View options"><span className="eyebrow">VIEW</span><h1>Scene settings</h1>
      <label>Field<Dropdown disabled={Boolean(session.match)} label="Simulator field" value={fieldType} options={Object.entries(FIELDS).map(([value,label])=>({value,label}))} onChange={value=>{setFieldType(value);resetField()}}/></label>
      <label><input type="checkbox" checked={debug} onChange={e=>setDebug(e.target.checked)}/>Show colliders</label>
      <label>Resolution<Dropdown label="Rendering resolution" value={quality} onChange={value=>onConfigChange({...config,resolution:value})} options={[{value:'auto',label:'Auto'},{value:'high',label:'High · 2×'},{value:'balanced',label:'Balanced · 1.5×'},{value:'performance',label:'Performance · 1×'}]}/></label>
      <label><input type="checkbox" checked={shadows} onChange={e=>setShadows(e.target.checked)}/>Detailed shadows</label>
      <p>Drag to orbit. Scroll or pinch to zoom.</p><small>{fps!==null?fps+' FPS':''}</small>
      <MatchPanel session={session} user={user} organizations={organizations} organizationIds={organizationIds} points={points}/>
    </aside><section className="simulator-stage"><Canvas shadows={shadows} dpr={resolution} gl={{powerPreference:'high-performance',antialias:true}} camera={{position:[2.7,2.4,3.2],fov:52}}><Suspense fallback={<Loading/>}><World key={fieldType+'-'+reset+'-'+session.id+'-'+(session.match?.startedAt||0)} onScore={reportScore} network={session.network} players={session.players} userId={user?.uid} fieldType={fieldType} items={items} attachments={attachments} onPose={setPose} debug={debug} shadows={shadows} onFrameRate={reportFrameRate} model={model} config={config} control={control}/></Suspense></Canvas>
      <div className="sim-scene-actions"><button disabled={Boolean(session.match)} onClick={resetField}>↺ Reset</button><span>X {pose.x.toFixed(2)} · Z {pose.z.toFixed(2)}</span></div>

    </section>
      <section id="sim-coding-panel" className="sim-coding-panel" hidden={!codingOpen} aria-label="Code and devices"><SimulatorCoding visible={codingOpen} model={model} attachments={attachments} config={config} onChange={onConfigChange} control={control} saveStatus={saveStatus} username={username} programs={project.data?.coding||EMPTY} onProgramsChange={onProgramsChange}/></section>
    </section>
  </main>
}
