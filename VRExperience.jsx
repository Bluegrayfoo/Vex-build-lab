import {useEffect,useRef,useState} from 'react'
import {Canvas} from '@react-three/fiber'
import {stripVRPath,updateVR,useVR,vrPath} from './vrState'
import SpatialWorkshop from './SpatialWorkshop'
import SpatialLobby from './SpatialLobby'
import SpatialSimulator from './SpatialSimulator'
import SpatialCode from './SpatialCode'
import './VRExperience.css'
const navigate=path=>{window.history.pushState(null,'',vrPath(path));window.dispatchEvent(new PopStateEvent('popstate'))}
export function Runtime(props){
 const {workspace,tutorial,call}=useVR()
 if(tutorial||call)return <SpatialLobby {...props}/>
 if(workspace?.mode==='simulator')return <SpatialSimulator {...props}/>
 if(workspace?.mode==='code')return <SpatialCode {...props}/>
 if(workspace&&workspace.mode!=='code')return <SpatialWorkshop {...props}/>
 return <SpatialLobby {...props}/>
}
export default function VRExperience({children}){
 const page=useRef(),renderer=useRef(),session=useRef(),[support,setSupport]=useState({}),[environment,setEnvironment]=useState('room'),[snap,setSnap]=useState(()=>{try{return localStorage.getItem('vex-vr-snap')!=='off'}catch{return true}}),[error,setError]=useState(''),[busy,setBusy]=useState(false),state=useVR()
 const ready=useRef(gl=>{renderer.current=gl}).current
 const report=useRef(message=>setError(message)).current
 const toggleSnap=useRef(()=>setSnap(value=>{try{localStorage.setItem('vex-vr-snap',value?'off':'on')}catch{}return !value})).current
 useEffect(()=>{let live=true;Promise.all(['immersive-vr','immersive-ar'].map(async mode=>[mode,await navigator.xr?.isSessionSupported(mode).catch(()=>false)])).then(entries=>live&&setSupport(Object.fromEntries(entries)));return()=>{live=false;session.current?.end().catch(()=>{})}},[])
 useEffect(()=>{
  document.documentElement.classList.add('vr-route')
  const capture=e=>{const a=e.target.closest?.('a[href]');if(!a||a.hasAttribute('download')||e.ctrlKey||e.metaKey||e.shiftKey||e.button!==0||a.target==='_blank')return;const url=new URL(a.href);if(url.origin!==location.origin)return;e.preventDefault();e.stopPropagation();const path=stripVRPath(url.pathname);if(a.dataset.exitVr==='true'){session.current?.end().catch(()=>{});location.assign(path+url.search);return}navigate(path+url.search)}
  document.addEventListener('click',capture,true)
  return()=>{document.documentElement.classList.remove('vr-route');document.removeEventListener('click',capture,true)}
 },[])
 const enter=async()=>{
  setError('');setBusy(true)
  try{
   const mode=environment==='room'?'immersive-vr':'immersive-ar'
   if(!support[mode])throw new Error(environment==='room'?'Open this page in Meta Quest Browser to enter VR.':'Passthrough is not available in this browser or headset.')
   if(!renderer.current)throw new Error('The 3D view is still loading. Try again in a moment.')
   const next=await navigator.xr.requestSession(mode,{requiredFeatures:['local-floor'],optionalFeatures:['bounded-floor']});session.current=next
   next.addEventListener('end',()=>{session.current=null;updateVR({active:false});setBusy(false)},{once:true})
   await renderer.current.xr.setSession(next);updateVR({active:true})
  }catch(e){await session.current?.end().catch(()=>{});session.current=null;setError(e.message);setBusy(false)}
 }
 return <div className={`vr-shell ${state.active?'vr-presenting':''}`}>
  <header className="vr-launch"><strong>BUILD LAB · QUEST</strong><label>Build in<select value={environment} disabled={state.active} onChange={e=>setEnvironment(e.target.value)}><option value="room">VR workshop</option><option value="surroundings">Your surroundings</option></select></label><button role="switch" aria-checked={snap} onClick={toggleSnap}>Drag to snap: {snap?'On':'Off'}</button><button className="primary" disabled={busy||state.active} onClick={enter}>{state.active?'In headset':busy?'Opening…':'Enter VR'}</button><a href={stripVRPath(location.pathname)+location.search} data-exit-vr="true">Exit VR version</a><p>Grip to pick up parts. Hold both grips to rotate, move, and resize the robot. A / X opens Parts.</p>{error&&<p role="alert">{error}</p>}{!navigator.xr&&<p>Browse normally here; immersive building requires Meta Quest Browser.</p>}</header>
  <div id="vr-page" ref={page} hidden={state.active||Boolean(state.shell?.user)}>{state.active&&error&&<p className="vr-inline-error" role="alert">{error}</p>}{children}</div>
  <div className="vr-canvas" aria-hidden="true"><Canvas frameloop={state.active?'always':'demand'} camera={{position:[0,0,0]}} gl={{alpha:true,antialias:true}} dpr={1}><Runtime error={error} page={page} ready={ready} snap={snap} environment={environment} onError={report} toggleSnap={toggleSnap}/></Canvas></div>
 </div>
}
