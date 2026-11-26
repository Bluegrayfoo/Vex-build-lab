import {Suspense,useEffect,useMemo,useRef,useState} from 'react'
import {useFrame,useThree} from '@react-three/fiber'
import {Box3,Box3Helper,CanvasTexture,Matrix4,Vector3} from 'three'
import {PartModel,AttachmentLoop,connectionPoints} from './Builder3D'
import {dragSnap,groupIds,snapIndex,transformAssembly} from './vrMath'
import {useVR,vrPath} from './vrState'
import {nearestGripPart} from './vrPickup'
import {headsetAnchor,twoHandTransform} from './vrPlacement'
import {useSpatialAnalysis} from './useSpatialAnalysis'
import {AnalysisOverlay} from './AnalysisWorkspace'
import {SpatialBuildTools,SpatialConstraintPoints} from './SpatialBuildTools'
import SpatialElectronics from './SpatialElectronics'
import {pointedControl,controlPointer} from './vrControls'
import {CABLE_LENGTHS,electronicPorts} from './electronicsModel'

export function Sign({text,position,width=.35,action,color}){
 const height=action ? .052 : .04
 const tint=color||(/delete|stop|cancel|exit|decline/i.test(text)?'#a9443f':/motor|drive|shaft|wheel|gear|sprocket/i.test(text)?'#247e91':/code|program|stack|block/i.test(text)?'#7056aa':/pin|snap|connector|beam|parts/i.test(text)?'#b75c36':/view|recenter|help|home/i.test(text)?'#357f78':'#526d82')
 const texture=useMemo(()=>{const c=document.createElement('canvas');c.width=Math.ceil(width*1800);c.height=Math.ceil(height*1800);const x=c.getContext('2d');
 const rgb=parseInt(tint.slice(1),16),light=((rgb>>16)*.2126+((rgb>>8)&255)*.7152+(rgb&255)*.0722)/255;x.fillStyle=action&&light>.58?'#17262d':'#fff8eb';x.font='500 '+Math.round(c.height*.43)+'px sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(text,c.width/2,c.height/2,c.width-24);return new CanvasTexture(c)},[text,width,height,tint,Boolean(action)])
 useEffect(()=>()=>texture.dispose(),[texture])
 return <group name={text} position={position} userData={{action}}>
  {action&&<mesh rotation={[0,0,Math.PI/2]} scale={[1,1,.42]}><capsuleGeometry args={[height/2,Math.max(0,width-height),4,12]}/><meshStandardMaterial color={tint} roughness={.4} metalness={.15}/></mesh>}
  <mesh position={[0,0,action?.014:0]}><planeGeometry args={[width,height]}/><meshBasicMaterial map={texture} transparent toneMapped={false} depthWrite={false}/></mesh>
 </group>
}
export function Clippers({closed=false}){return <group><mesh position={[0,0,.02]}><boxGeometry args={[.045,.035,.075]}/><meshStandardMaterial color="#ef402d"/></mesh>{[-1,1].map(side=><group key={side} position={[side*.018,0,-.015]} rotation={[0,side*(closed?.02:.22),0]}><mesh position={[0,0,-.03]}><boxGeometry args={[.012,.025,.065]}/><meshStandardMaterial color="#d3d7d9" metalness={.5} roughness={.4}/></mesh></group>)}</group>}
const pulse=source=>{try{source?.gamepad?.hapticActuators?.[0]?.pulse(.3,40)?.catch(()=>{})}catch{}}
export default function SpatialWorkshop({ready,snap,toggleSnap,environment,onError,error}){
 const {gl,scene,camera}=useThree(),{workspace:w,active,incoming,alerts}=useVR(),latest=useRef(),bench=useRef(),parts=useRef(),shelf=useRef(),actions=useRef(),held=useRef(),controllers=useRef([]),grab=useRef(null),fitted=useRef(null),anchor=useRef(),anchored=useRef(false),viewGrab=useRef(null)
 const [drawer,setDrawer]=useState(false),[menu,setMenu]=useState(false),[help,setHelp]=useState(true),[category,setCategory]=useState('Structure'),[page,setPage]=useState(0),[preview,setPreview]=useState([]),[holding,setHolding]=useState(-1),[installed,setInstalled]=useState([]),[status,setStatus]=useState('Point at a control + trigger. Grip a part to pick it up.')
 const categories=[...new Set((w.catalog||[]).map(p=>p.category))]
 const constraintPicker=useRef(),[multiSelect,setMultiSelect]=useState(false)
 const portPicker=useRef(),[cableIndex,setCableIndex]=useState(1)
 const poseFrames=useRef(0)
 const analysis=useSpatialAnalysis(w)
 const catalog=(w.catalog||[]).filter(p=>p.category===category),shown=w.placing&&w.selected?[w.selected]:catalog.slice(page*6,page*6+6)
 useEffect(()=>{if(w.placing){setDrawer(true);setHelp(false);setMenu(false)}},[w.placing])
 latest.current={w,snap,drawer,multiSelect}
 const resize=factor=>{if(grab.current)return;bench.current.scale.multiplyScalar(factor);bench.current.scale.clampScalar(.035,.3)}
 useEffect(()=>{gl.xr.enabled=true;gl.xr.setReferenceSpaceType('local-floor');ready(gl);return()=>ready(null)},[gl,ready])
 useEffect(()=>{
  if(!active)return
  anchored.current=false;fitted.current=null;viewGrab.current=null;poseFrames.current=0;if(anchor.current)anchor.current.visible=false
  const entries=[]
  const reset=()=>{grab.current=null;setHolding(-1);setPreview([]);for(const root of parts.current?.children||[]){const p=latest.current.w.items.find(p=>p.id===root.userData.partId);if(p){root.position.fromArray(p.position);root.rotation.set(...p.rotation)}}}
  const finish=(cancel=false)=>{
   const g=grab.current;if(!g)return
   const current=latest.current.w
   if(!cancel&&g.key===current.key&&current.editable){
    const moved=g.poses||g.original
    const match=latest.current.snap?dragSnap(moved,current.items.filter(p=>!g.ids.includes(p.id)),connectionPoints):null
    const poses=match?.poses||moved
    const changed=!g.isNew&&g.original.some(p=>JSON.stringify(current.items.find(x=>x.id===p.id))!==JSON.stringify(p))
    if(changed){onError('This assembly changed while you held it. Pick it up again.');setStatus('Assembly changed. Pick it up again.')}
    else {if(g.isNew)current.insert?.(poses[0]);else current.commit(poses);setStatus(g.match?'Connected.':'Placed. Squeeze to pick it up again.')}
   }else setStatus('Move cancelled.')
   reset()
  }
  for(let i=0;i<2;i++){
   const ray=gl.xr.getController(i),grip=gl.xr.getControllerGrip(i),outline=new Box3Helper(new Box3(),'#ffd65a')
   outline.visible=false;scene.add(ray,grip,outline)
   const entry={ray,grip,outline,pointer:controlPointer(scene),source:gl.xr.getSession()?.inputSources[i]||null,buttons:[],hover:null,index:i,finish}
   const connect=e=>{entry.source=e.data},disconnect=()=>{entry.squeezing=false;viewGrab.current=null;if(grab.current?.index===i)finish(true);entry.source=null}
   const start=()=>{
    entry.squeezing=true
    if(entries.filter(c=>c.squeezing).length===2){
     finish(true);bench.current.updateWorldMatrix(true,true)
     viewGrab.current={matrix:bench.current.matrixWorld.clone(),left:entries[0].grip.getWorldPosition(new Vector3()),right:entries[1].grip.getWorldPosition(new Vector3())}
     setStatus('Turn both hands to rotate the robot. Spread to enlarge. Move together to reposition.');return
    }
    if(grab.current||!latest.current.w.editable||latest.current.w.tools?.mode||latest.current.w.tools?.preview)return
    bench.current.updateWorldMatrix(true,true);shelf.current?.updateWorldMatrix(true,true)
    const tip=grip.localToWorld(new Vector3(0,0,-.07)),target=nearestGripPart([...(parts.current?.children||[]),...(latest.current.drawer?shelf.current?.children||[]:[])],tip,.055)
    if(!target){setStatus('Bring the clipper tips to a part, then squeeze.');return}
    const current=latest.current.w,isNew=Boolean(target.userData.catalogPart),ids=isNew?[]:groupIds(target.userData.partId,current.groups)
    let original
    if(isNew){const p=target.userData.catalogPart,at=bench.current.worldToLocal(tip.clone());original=[{...p,id:'vr-pending',position:at.toArray(),rotation:[0,0,0]}];setPreview(original)}
    else original=current.items.filter(p=>ids.includes(p.id))
    const local=new Matrix4().copy(bench.current.matrixWorld).invert().multiply(grip.matrixWorld)
    grab.current={key:current.key,index:i,ids,original,isNew,start:local.invert(),indexFor:null,poses:original}
    setHolding(i);setStatus('Release to place. B / Y cancels.');pulse(entry.source)
   }
   const end=()=>{entry.squeezing=false;if(viewGrab.current){viewGrab.current=null;setStatus('View positioned. Part locations are unchanged.');return}if(grab.current?.index===i)finish()}
   const select=()=>{
    const tip=grip.localToWorld(new Vector3(0,0,-.07))
    if(latest.current.w.mode==='electronics'&&portPicker.current?.(tip))return
    if(latest.current.w.tools?.mode){if(constraintPicker.current?.(tip))return}
    const hit=pointedControl(actions.current,ray,grip)
    if(hit){try{Promise.resolve(hit.target.userData.action()).catch(e=>onError(e.message))}catch(e){onError(e.message)};return}
    if(latest.current.w.tools?.mode)return
    const target=nearestGripPart(parts.current?.children||[],tip,.055)
    if(target)latest.current.w.select?.(target.userData.partId,latest.current.multiSelect)


   }
   ray.addEventListener('connected',connect);ray.addEventListener('disconnected',disconnect);ray.addEventListener('squeezestart',start);ray.addEventListener('squeezeend',end);ray.addEventListener('select',select)
   entries.push(Object.assign(entry,{start,end,select,connect,disconnect}))
  }
  controllers.current=entries;setInstalled(entries)
  const visibility=()=>{if(gl.xr.getSession()?.visibilityState==='hidden')finish(true)}
  const session=gl.xr.getSession();session?.addEventListener('visibilitychange',visibility)
  return()=>{finish(true);session?.removeEventListener('visibilitychange',visibility);for(const c of entries){c.ray.removeEventListener('connected',c.connect);c.ray.removeEventListener('disconnected',c.disconnect);c.ray.removeEventListener('squeezestart',c.start);c.ray.removeEventListener('squeezeend',c.end);c.ray.removeEventListener('select',c.select);scene.remove(c.ray,c.grip,c.outline);c.pointer.dispose();c.outline.geometry.dispose();c.outline.material.dispose()}controllers.current=[];setInstalled([])}
 },[active,gl,scene,onError])
 useFrame(()=>{
  if(!active||!bench.current)return
  if(poseFrames.current++<3)return
  if(!anchored.current){
   const view=gl.xr.isPresenting?gl.xr.getCamera():camera
   if(gl.xr.isPresenting&&!view.cameras?.length)return
   const placement=headsetAnchor(view.getWorldPosition(new Vector3()),view.getWorldDirection(new Vector3()))
   anchor.current.position.fromArray(placement.position);anchor.current.rotation.y=placement.yaw;anchor.current.visible=true;anchor.current.updateWorldMatrix(true,true);anchored.current=true
  }
  const current=latest.current.w,g=grab.current
  if(viewGrab.current){const v=viewGrab.current,left=controllers.current[0].grip.getWorldPosition(new Vector3()),right=controllers.current[1].grip.getWorldPosition(new Vector3());const matrix=twoHandTransform(v.matrix,v.left,v.right,left,right).premultiply(anchor.current.matrixWorld.clone().invert());matrix.decompose(bench.current.position,bench.current.quaternion,bench.current.scale);return}
  if(fitted.current!==current.key&&current.items.length&&!g){
   let loaded=0;for(const root of parts.current.children){let mesh=false;root.traverse(o=>{if(o.isMesh)mesh=true});if(mesh)loaded++}
   if(loaded===current.items.length){
    bench.current.scale.setScalar(.12);bench.current.updateWorldMatrix(true,true)
    let bounds=new Box3().setFromObject(parts.current),size=bounds.getSize(new Vector3())
    bench.current.scale.multiplyScalar(Math.min(1,.55/size.x,.38/size.z,.36/size.y));bench.current.updateWorldMatrix(true,true)
    bounds=new Box3().setFromObject(parts.current);const center=bounds.getCenter(new Vector3())
    const target=anchor.current.localToWorld(new Vector3(0,1.12,-.55)),delta=target.sub(new Vector3(center.x,bounds.min.y,center.z));delta.applyQuaternion(anchor.current.getWorldQuaternion(bench.current.quaternion.clone()).invert());bench.current.position.add(delta);bench.current.updateWorldMatrix(true,true);fitted.current=current.key
   }
  }
  for(const c of controllers.current){
   c.pointer.update(g?null:pointedControl(actions.current,c.ray,c.grip),c.ray)
   const tip=c.grip.localToWorld(new Vector3(0,0,-.07)),buttons=c.source?.gamepad?.buttons||[]
   if(buttons[4]?.pressed&&!c.buttons[4]){setDrawer(v=>!v);setMenu(false);setHelp(false)}
   if(buttons[5]?.pressed&&!c.buttons[5]){c.buttons=buttons.map(b=>b.pressed);if(grab.current)c.finish(true);else current.undo?.();return}
   c.buttons=buttons.map(b=>b.pressed);c.outline.visible=false
   if(!g){const target=nearestGripPart([...(parts.current?.children||[]),...(latest.current.drawer?shelf.current?.children||[]:[])],tip,.055);if(target){c.outline.box.setFromObject(target);c.outline.visible=true;if(c.hover!==target)pulse(c.source)}c.hover=target}
   if(g?.index!==c.index)continue
   const matrix=new Matrix4().copy(bench.current.matrixWorld).invert().multiply(c.grip.matrixWorld).multiply(g.start)
   g.poses=transformAssembly(g.original,matrix)
   const roots=g.isNew?held.current?.children:parts.current?.children
   for(const p of g.poses){const root=[...(roots||[])].find(o=>o.userData.partId===p.id);if(root){root.position.fromArray(p.position);root.rotation.set(...p.rotation)}}
   if(performance.now()-(g.lastSnap||0)>90){
    g.lastSnap=performance.now();if(g.indexFor!==current.items){g.indexFor=current.items;g.snapIndex=snapIndex(current.items.filter(p=>!g.ids.includes(p.id)),connectionPoints)}
    const match=latest.current.snap?dragSnap(g.poses,[],connectionPoints,.32,g.snapIndex):null
    if(match&&!g.match)pulse(c.source);g.match=match
    if(!g.isNew)setPreview(match?.poses||[])
   }
  }
 })
 return <>
  <ambientLight intensity={1.7}/><directionalLight position={[2,5,3]} intensity={2}/>
  {environment==='room'&&<><color attach="background" args={['#242b31']}/><mesh rotation={[-Math.PI/2,0,0]}><planeGeometry args={[12,12]}/><meshStandardMaterial color="#424b51"/></mesh><gridHelper args={[12,24,'#626d71','#4b555b']}/></>}
  <group ref={anchor} visible={false} userData={{vrAnchor:true}}>
  <mesh position={[0,1.105,-.55]}><cylinderGeometry args={[.38,.38,.006,64]}/><meshStandardMaterial color="#aab8bb" transparent opacity={.16} metalness={.3} roughness={.35}/></mesh>
  <group ref={bench} position={[0,1.12,-.55]} scale={.12} userData={{vrRobotView:true}}>
   <group ref={parts}>{(w.tools?.sceneItems||w.items).map(p=><group key={p.id} position={p.position} rotation={p.rotation} userData={{partId:p.id,geometryPartId:p.id}}><Suspense fallback={null}><PartModel {...p} color={w.mode==='electronics'&&!electronicPorts(p).length?'#92969b':p.color} interactive opacity={p.ghost?.35:1}/></Suspense></group>)}</group>
   {w.tools?.mode&&<SpatialConstraintPoints workspace={w} bench={bench} picker={constraintPicker}/>}
   {(w.attachments||[]).map(a=><AttachmentLoop key={a.id} attachment={a} items={w.items} selected={false}/>)}
   {w.mode==='analysis'&&<AnalysisOverlay result={analysis.result} tool={analysis.tool} range={100}/>}
   {w.mode==='electronics'&&<SpatialElectronics workspace={w} bench={bench} models={parts} picker={portPicker} length={CABLE_LENGTHS[cableIndex]} onStatus={setStatus}/>}
   <group ref={held}>{preview.map(p=><group key={p.id} position={p.position} rotation={p.rotation} userData={{partId:p.id,geometryPartId:p.id}}><Suspense fallback={null}><PartModel {...p} interactive={false} opacity={grab.current?.isNew?1:.35}/></Suspense></group>)}</group>
  </group>
  <group ref={actions}>
   {w.tools&&<SpatialBuildTools workspace={w} bench={bench} multiSelect={multiSelect} onMultiSelect={()=>setMultiSelect(v=>!v)}/>}
   {incoming&&<><Sign text={`${incoming.name} is calling`} position={[.25,1.9,-.7]} width={.7}/><Sign text="Answer" position={[0,1.8,-.7]} width={.2} action={()=>incoming.respond('accepted')}/><Sign text="Decline" position={[.4,1.8,-.7]} width={.2} action={()=>incoming.respond('declined')}/></>}
   {!incoming&&alerts?.length>0&&<Sign text={`${alerts.length} notification${alerts.length===1?'':'s'} · ${alerts[0].title||alerts[0].message||'New message'}`} position={[.25,1.85,-.7]} width={.8}/>}
   {w.mode==='electronics'&&<Sign text={`Cable: ${CABLE_LENGTHS[cableIndex]} mm · Touch ports, press trigger`} position={[.25,1.7,-.7]} width={.9} action={()=>setCableIndex(v=>(v+1)%CABLE_LENGTHS.length)}/>}
   {w.mode==='analysis'&&<><Sign text={analysis.error||analysis.status||(analysis.tool==='density'&&analysis.result?`Density: ${analysis.result.density.toFixed(1)}%`:'Analysis')} position={[.25,1.7,-.7]} width={.8}/>{['density','com','motion','natural'].map((tool,i)=><Sign key={tool} text={tool==='com'?'Center of mass':tool} position={[-.55,1.6-i*.09,-.7]} width={.25} action={()=>analysis.setTool(tool)}/>)}</>}
   <Sign text={drawer?'Close parts':'Parts'} position={[-.24,1.04,-.72]} width={.15} action={()=>{setDrawer(v=>!v);setMenu(false);setHelp(false)}}/>
   <Sign text={menu?'Close menu':'Menu'} position={[-.08,1.04,-.72]} width={.15} action={()=>{setMenu(v=>!v);setDrawer(false);setHelp(false)}}/>
   <Sign text="Recenter" position={[.08,1.04,-.72]} width={.15} action={()=>{if(grab.current||viewGrab.current)return;anchored.current=false;fitted.current=null;bench.current.rotation.set(0,0,0)}}/>
   <Sign text="Help" position={[.24,1.04,-.72]} width={.15} action={()=>setHelp(v=>!v)}/>
   <Sign text={error||w.notice||status} position={[0,.98,-.75]} width={.75}/>
   {help&&<group position={[0,1.65,-.65]}>
    <Sign text="Point + trigger to choose a control" position={[0,0,0]} width={.65}/>
    <Sign text="Touch a part + hold grip to move it" position={[0,-.055,0]} width={.65}/>
    <Sign text="Both grips: turn, move, or resize the robot" position={[0,-.11,0]} width={.7}/>
    <Sign text="A / X: parts · B / Y: cancel or undo" position={[0,-.165,0]} width={.65}/>
   </group>}
   {menu&&<group position={[0,1.55,-.6]}>
    {[['Build',()=>w.changeMode?.('build')],['Electronics',()=>w.changeMode?.('electronics')],['Analysis',()=>w.changeMode?.('analysis')],['Simulator',()=>w.changeMode?.('simulator')],['Code',()=>w.changeMode?.('code')],['Home',()=>{window.history.pushState(null,'',vrPath('/'));window.dispatchEvent(new PopStateEvent('popstate'))}],['Smaller',()=>resize(.8)],['Larger',()=>resize(1.25)],['Exit VR',()=>gl.xr.getSession()?.end()]].map(([label,action],i)=><Sign key={label} text={label} position={[(i%3-1)*.22,-Math.floor(i/3)*.075,0]} width={.2} action={()=>{action();setMenu(false)}}/>)}
   </group>}
   {drawer&&<group position={[0,1.28,-.6]}>
    <Sign text={`${category} · ${page+1}/${Math.max(1,Math.ceil(catalog.length/6))}`} position={[0,.42,0]} width={.6}/>
    <Sign text="Category" position={[-.2,.35,0]} width={.18} action={()=>{setCategory(categories[(categories.indexOf(category)+1)%categories.length]||'Structure');setPage(0)}}/>
    <Sign text="Previous" position={[0,.35,0]} width={.18} action={()=>setPage(p=>Math.max(0,p-1))}/>
    <Sign text="Next" position={[.2,.35,0]} width={.18} action={()=>setPage(p=>Math.min(Math.max(0,Math.ceil(catalog.length/6)-1),p+1))}/>
    <Sign text={`Snap ${snap?'on':'off'}`} position={[-.2,-.29,0]} width={.18} action={toggleSnap}/>
    <group ref={shelf}>{shown.map((p,i)=>{const s=.14/Math.max(...(p.dimensions||[100]))/(p.scale||.025);return <group key={p.id} position={[(i%3-1)*.23,.21-Math.floor(i/3)*.23,0]} userData={{catalogPart:p}}><group scale={s}><Suspense fallback={null}><PartModel {...p} color={w.mode==='electronics'&&!electronicPorts(p).length?'#92969b':p.color} interactive opacity={1}/></Suspense></group><Sign text={p.name} position={[0,-.09,.02]} width={.21}/></group>})}</group>
   </group>}
  </group>
  </group>
  {installed.map((c,i)=><primitive key={i} object={c.grip}><Clippers closed={holding===i||c.squeezing}/></primitive>)}
 </>
}
