import {Suspense,useEffect,useMemo,useRef,useState} from 'react'
import {useVR} from './vrState'
import {World} from './ProjectSimulator'
import {SpatialStage,SimulatorViewer} from './SpatialStage'
import {Sign} from './SpatialWorkshop'
import {describeDevices,validatePorts} from './simulatorDevices'
import {connectionPoints} from './Builder3D'
import {startPython} from './pythonRuntime'
import {stopProgram} from './simulatorProgram'
import {simulationSource} from './codeProjectModel'
import {nextVRDevicePort} from './vrSimulatorControls'
const noop=()=>{}
export default function SpatialSimulator(props){
 const {workspace:w}=useVR(),[field,setField]=useState('plain'),[reset,setReset]=useState(0),[paused,setPaused]=useState(false),[program,setProgram]=useState(0),[error,setError]=useState(''),[hidden,setHidden]=useState(false)
 const rig=useRef(),[tab,setTab]=useState('Drive'),[speed,setSpeed]=useState(.5),[deviceIndex,setDeviceIndex]=useState(0),[brainIndex,setBrainIndex]=useState(0),[manual,setManual]=useState({}),[debug,setDebug]=useState(false),[runtime,setRuntime]=useState({status:'Ready',lines:[]})
 const model=useMemo(()=>describeDevices(w.items,connectionPoints),[w.items]),control=useRef({keys:new Set(),shift:false,manualMotors:new Map(),commands:new Map(),motorAngles:new Map(),outputAngles:new Map(),program:null,xrDrive:{forward:0,turn:0}})
 const device=model.devices[deviceIndex%Math.max(1,model.devices.length)],brain=model.brains[brainIndex%Math.max(1,model.brains.length)],config=w.config||{},setting=config.devices?.[device?.id]||{}
 const stop=()=>{stopProgram(control.current.program);control.current.keys.clear();control.current.commands.clear();control.current.manualMotors.clear();setManual({});control.current.xrDrive={forward:0,turn:0}}
 useEffect(()=>()=>stopProgram(control.current.program),[])
 useEffect(()=>{const change=()=>{setHidden(document.hidden);if(document.hidden)stop()};document.addEventListener('visibilitychange',change);return()=>document.removeEventListener('visibilitychange',change)},[])
 useEffect(()=>{const timer=setInterval(()=>{const run=control.current.program;setRuntime({status:run?.error||run?.status||'Ready',lines:run?.output?.slice(-3)||[]})},350);return()=>clearInterval(timer)},[])
 const save=next=>{if(!(w.canEdit??w.editable)||!w.setConfig){setError('This project is read-only.');return}stop();w.setConfig(next);setError('')}
 const motor=direction=>{if(!device||device.kind!=='Motor')return;stopProgram(control.current.program);const value=direction*speed;control.current.manualMotors.set(device.id,value);setManual(v=>({...v,[device.id]:value}));setPaused(false)}
 const switchTab=name=>{stop();setTab(name);setError('')}
 const run=()=>{try{stop();const selected=w.programs?.[program];if(!selected)throw new Error('This project has no saved program.');control.current.program=startPython(simulationSource(selected),validatePorts(model,config,brain?.id));setError('');setPaused(false)}catch(e){setError(e.message)}}
 return <>
  <Suspense fallback={null}><World key={field+'-'+reset} immersive passthrough={props.environment==='surroundings'} paused={paused||hidden} fieldType={field} items={w.items} attachments={w.attachments} onPose={noop} debug={debug} shadows={false} onFrameRate={noop} model={model} config={w.config||{}} control={control}/></Suspense>
  <group ref={rig} userData={{vrTrackingSpace:true}}><SimulatorViewer rig={rig}/>
  <SpatialStage {...props} trackingSpace={rig} environment="surroundings" title={`${w.name} · Simulator`} onFrame={controllers=>{
   let forward=0,turn=0
   for(const c of controllers){const axes=c.source?.gamepad?.axes||[];if(c.source?.handedness==='left'){forward=-(axes[3]||0)}else turn=-(axes[2]||0)}
   control.current.xrDrive=paused||hidden||tab!=='Drive'?{forward:0,turn:0}:{forward:Math.abs(forward)>.15?forward*speed:0,turn:Math.abs(turn)>.15?turn*speed:0}
  }}>
   {['Drive','Devices','Program','View'].map((name,i)=><Sign key={name} text={(tab===name?'● ':'')+name} position={[(i-1.5)*.24,1.7,-.72]} width={.22} action={()=>switchTab(name)}/>)}
   <Sign text={paused?'Resume':'Pause'} position={[-.36,.86,-.72]} width={.22} action={()=>{stop();setPaused(v=>!v)}}/>
   <Sign text="Reset" position={[-.12,.86,-.72]} width={.22} action={()=>{stop();control.current.motorAngles.clear();control.current.outputAngles.clear();delete control.current.pythonHeading;setReset(v=>v+1)}}/>
   <Sign text="Stop all" position={[.12,.86,-.72]} width={.22} action={stop}/>
   <Sign text="Build" position={[.36,.86,-.72]} width={.22} action={()=>{stop();w.changeMode('build')}}/>
   {tab==='Drive'&&<>
    <Sign text="Left stick: drive · Right stick: steer" position={[0,1.55,-.8]} width={.9}/>
    <Sign text={'Speed: '+Math.round(speed*100)+'%'} position={[0,1.42,-.72]} width={.4}/>
    <Sign text="− Speed" position={[-.28,1.32,-.72]} width={.24} action={()=>{stop();setSpeed(v=>Math.max(.1,+(v-.1).toFixed(1)))}}/>
    <Sign text="+ Speed" position={[.28,1.32,-.72]} width={.24} action={()=>{stop();setSpeed(v=>Math.min(1,+(v+.1).toFixed(1)))}}/>
    <Sign text={'Forward direction: '+(config.flipForward?'flipped':'normal')} position={[0,1.18,-.72]} width={.65} action={()=>save({...config,flipForward:!config.flipForward})}/>
    <Sign text="Select Devices to test individual motors" position={[0,1.05,-.8]} width={.85}/>
   </>}
   {tab==='Devices'&&<>
    <Sign text={device?((deviceIndex%model.devices.length+1)+' / '+model.devices.length+' · '+device.name+' · '+device.kind):'No motors or sensors in this build'} position={[0,1.55,-.78]} width={.95}/>
    <Sign text="Previous device" position={[-.27,1.45,-.72]} width={.32} action={()=>{stop();setDeviceIndex(i=>(i-1+model.devices.length)%Math.max(1,model.devices.length))}}/>
    <Sign text="Next device" position={[.27,1.45,-.72]} width={.32} action={()=>{stop();setDeviceIndex(i=>(i+1)%Math.max(1,model.devices.length))}}/>
    {device&&<>
     <Sign text={brain?('Brain '+(brainIndex+1)+' · '+brain.name):'No Robot Brain — motor testing still available'} position={[0,1.35,-.78]} width={.9} action={()=>{stop();setBrainIndex(i=>(i+1)%Math.max(1,model.brains.length))}}/>
     <Sign text={'Port: '+(setting.brainId===brain?.id&&setting.port?setting.port:'unassigned')+' · choose next free'} position={[0,1.25,-.72]} width={.65} action={()=>{if(!brain){setError('Add a Robot Brain to assign ports.');return}save(nextVRDevicePort(config,device.id,brain.id))}}/>
     {device.kind==='Motor'?<>
      <Sign text={'Direction: '+(setting.reversed?'reversed':'normal')} position={[0,1.15,-.72]} width={.55} action={()=>save({...config,devices:{...config.devices,[device.id]:{...setting,reversed:!setting.reversed}}})}/>
      <Sign text="Reverse" position={[-.28,1.04,-.72]} width={.25} action={()=>motor(-1)}/><Sign text="Motor stop" position={[0,1.04,-.72]} width={.25} action={()=>motor(0)}/><Sign text="Forward" position={[.28,1.04,-.72]} width={.25} action={()=>motor(1)}/>
      <Sign text={manual[device.id]?('Motor running at '+Math.round(manual[device.id]*100)+'% — select Motor stop to stop'):'Motor stopped'} position={[0,.95,-.8]} width={.9}/>
     </>:<Sign text="Port assignment is saved with this project" position={[0,1.1,-.8]} width={.8}/>}
    </>}
   </>}
   {tab==='Program'&&<>
    <Sign text={w.programs?.[program]?.name||'No saved program'} position={[0,1.55,-.72]} width={.8} action={()=>{stop();setProgram(i=>(i+1)%Math.max(1,w.programs?.length||0))}}/>
    <Sign text={brain?('Run on brain '+(brainIndex+1)+' · '+brain.name):'Add a Robot Brain to run code'} position={[0,1.45,-.78]} width={.85} action={()=>{stop();setBrainIndex(i=>(i+1)%Math.max(1,model.brains.length))}}/>
    <Sign text="Run program" position={[-.24,1.34,-.72]} width={.4} action={run}/><Sign text="Edit code" position={[.24,1.34,-.72]} width={.4} action={()=>{stop();w.changeMode('code')}}/>
    <Sign text={runtime.status} position={[0,1.23,-.8]} width={.9}/>
    {runtime.lines.map((line,i)=><Sign key={i} text={String(line)} position={[0,1.15-i*.07,-.8]} width={.95}/>)}
   </>}
   {tab==='View'&&<>
    <Sign text={field==='plain'?'Plain field':'Level Up'} position={[0,1.52,-.72]} width={.5} action={()=>{stop();setField(v=>v==='plain'?'level-up':'plain')}}/>
    <Sign text={'Collision shapes: '+(debug?'shown':'hidden')} position={[0,1.4,-.72]} width={.6} action={()=>setDebug(v=>!v)}/>
    <Sign text="Recenter brings the controls back in front of you" position={[0,1.1,-.8]} width={.95}/>
   </>}
   {error&&<Sign text={error} position={[0,.77,-.8]} width={1}/>}

  </SpatialStage></group>
 </>
}
