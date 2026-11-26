import {useEffect,useRef,useState} from 'react'
import {useFrame,useThree} from '@react-three/fiber'
import {Box3,Matrix4,Vector3} from 'three'
import {Clippers,Sign} from './SpatialWorkshop'
import {headsetAnchor,simulatorTrackingTransform} from './vrPlacement'
import {pointedControl,controlPointer} from './vrControls'
import {useVR} from './vrState'
export function SpatialStage({children,ready,environment,title,onFrame,onError,error,trackingSpace}){
 const {gl,scene}=useThree(),{active,incoming}=useVR(),root=useRef(),anchored=useRef(false),frames=useRef(0),[controllers,setControllers]=useState([]),latest=useRef(onFrame)
 latest.current=onFrame
 useEffect(()=>{gl.xr.enabled=true;gl.xr.setReferenceSpaceType('local-floor');ready(gl);return()=>ready(null)},[gl,ready])
 useEffect(()=>{
  if(!active)return
  anchored.current=false;frames.current=0
  const entries=[0,1].map(i=>{
   const ray=gl.xr.getController(i),grip=gl.xr.getControllerGrip(i),entry={ray,grip,pointer:controlPointer(scene),source:gl.xr.getSession()?.inputSources[i],index:i}
   const connect=e=>{entry.source=e.data}
   const restore=()=>{const held=entry.held;if(!held)return;held.target.position.copy(held.position);held.target.quaternion.copy(held.quaternion);held.target.scale.copy(held.scale);entry.held=null}
   const grab=()=>{
    if(!root.current?.visible||entries.some(c=>c?.held))return
    root.current.updateWorldMatrix(true,true)
    const tip=grip.localToWorld(new Vector3(0,0,-.07));let target=null,distance=.055
    root.current?.traverse(o=>{if(!o.userData.dragToken)return;const d=new Box3().setFromObject(o).distanceToPoint(tip);if(d<distance){distance=d;target=o}})
    if(target)entry.held={target,position:target.position.clone(),quaternion:target.quaternion.clone(),scale:target.scale.clone(),matrix:target.matrixWorld.clone(),gripInverse:grip.matrixWorld.clone().invert()}
   }
   const drop=()=>{const held=entry.held;if(!held)return;const point=held.target.getWorldPosition(new Vector3()),action=held.target.userData.drop;restore();try{action?.(point,root.current)}catch(e){onError?.(e.message)}}
   const select=()=>{
    if(entry.held)return
    const hit=pointedControl(root.current,ray,grip)
    if(hit)try{Promise.resolve(hit.target.userData.action()).catch(e=>onError?.(e.message))}catch(e){onError?.(e.message)}

   }
   ray.addEventListener('select',select);ray.addEventListener('connected',connect);ray.addEventListener('squeezestart',grab);ray.addEventListener('squeezeend',drop);ray.addEventListener('disconnected',restore);(trackingSpace?.current||scene).add(ray,grip)
   return Object.assign(entry,{select,connect,grab,drop,restore})
  })
  setControllers(entries)
  const session=gl.xr.getSession(),visibility=()=>{if(session?.visibilityState==='hidden')entries.forEach(c=>c.restore())};session?.addEventListener('visibilitychange',visibility)
  return()=>{session?.removeEventListener('visibilitychange',visibility);cleanup()}
  function cleanup(){for(const c of entries){c.restore();c.ray.removeEventListener('squeezestart',c.grab);c.ray.removeEventListener('squeezeend',c.drop);c.ray.removeEventListener('disconnected',c.restore);c.ray.removeEventListener('select',c.select);c.ray.removeEventListener('connected',c.connect);c.pointer.dispose();c.ray.removeFromParent();c.grip.removeFromParent()}setControllers([])}
 },[active,gl,scene,onError,trackingSpace])
 useFrame((state,delta)=>{
  if(!active)return
  if(frames.current++<3)return
  if(!anchored.current){
   const camera=gl.xr.isPresenting?gl.xr.getCamera():state.camera;if(gl.xr.isPresenting&&!camera.cameras?.length)return
   const position=camera.getWorldPosition(new Vector3()),direction=camera.getWorldDirection(new Vector3()),parent=root.current.parent
   // The menu lives in the same reference space as the camera and grips.
   parent.updateWorldMatrix(true,false);const inverse=parent.matrixWorld.clone().invert()
   position.applyMatrix4(inverse);direction.transformDirection(inverse)
   const a=headsetAnchor(position,direction);root.current.position.fromArray(a.position);root.current.rotation.y=a.yaw;root.current.visible=true;anchored.current=true
  }
  for(const c of controllers){
   if(c.held){const h=c.held;if(!h.target.parent)c.restore();else new Matrix4().copy(h.target.parent.matrixWorld).invert().multiply(c.grip.matrixWorld).multiply(h.gripInverse).multiply(h.matrix).decompose(h.target.position,h.target.quaternion,h.target.scale)}
   const menuPressed=Boolean(c.source?.gamepad?.buttons[4]?.pressed)
   if(menuPressed&&!c.menuPressed)anchored.current=false
   c.menuPressed=menuPressed
   c.pointer.update(pointedControl(root.current,c.ray,c.grip),c.ray)
  }
  latest.current?.(controllers,delta)
 })
 return <><ambientLight intensity={1.6}/><directionalLight position={[2,5,3]} intensity={2}/>{environment==='room'&&<><color attach="background" args={['#242b31']}/><gridHelper args={[20,40,'#4f5b62','#354149']}/></>}
 <group ref={root} visible={false} userData={{vrStage:true}}><Sign text={title} position={[0,1.79,-.8]} width={.85}/><group position={[0,.26,.05]} scale={.8}>{children}</group>{error&&<Sign text={error} position={[0,.45,-.8]} width={1.2}/>}<Sign text="Recenter" position={[0,.75,-.6]} width={.2} action={()=>{anchored.current=false;frames.current=0}}/><Sign text="Point + trigger · A / X brings menu here" position={[0,.68,-.6]} width={.6}/><Sign text="Exit VR" position={[.25,.75,-.6]} width={.2} action={()=>gl.xr.getSession()?.end()}/>{incoming&&<><Sign text={`${incoming.name} is calling`} position={[0,1.95,-.8]} width={.7}/><Sign text="Answer" position={[-.18,1.87,-.8]} action={()=>incoming.respond('accepted')}/><Sign text="Decline" position={[.18,1.87,-.8]} action={()=>incoming.respond('declined')}/></>}</group>
 {controllers.map(c=><primitive key={c.index} object={c.grip}><Clippers/></primitive>)}</>
}

// Moves the viewer, never the physics world. World units remain meters.
export function SimulatorViewer({rig}){
 const {camera,gl}=useThree(),{active}=useVR(),positioned=useRef(false)
 useEffect(()=>{const parent=camera.parent,holder=rig.current;holder.add(camera);return()=>{holder.remove(camera);parent?.add(camera);camera.position.set(0,0,0);camera.quaternion.identity();camera.updateMatrixWorld(true)}},[camera])
 useEffect(()=>{positioned.current=false},[active])
 useFrame(()=>{if(positioned.current||!rig.current)return;const view=gl.xr.isPresenting?gl.xr.getCamera():camera;if(gl.xr.isPresenting&&!view.cameras?.length)return
  // XR camera position/quaternion are the local headset pose supplied by WebXR.
  simulatorTrackingTransform(view.position,new Vector3(0,0,-1).applyQuaternion(view.quaternion)).decompose(rig.current.position,rig.current.quaternion,rig.current.scale)
  rig.current.updateWorldMatrix(true,true);positioned.current=true
 },-2)
 return null
}
