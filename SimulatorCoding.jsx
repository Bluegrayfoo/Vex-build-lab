import {useEffect,useState} from 'react'
import CodeStudio from './CodeStudio'
import SimulatorControls from './SimulatorControls'
import {validatePorts,MOTOR_LABELS} from './simulatorDevices'
import {stopProgram} from './simulatorProgram'
import {startPython} from './pythonRuntime'
import PythonRuntimePanel from './PythonRuntimePanel'
import {newProgram} from './codeProjectModel'

function HoldButton({children,onHold}) {
  useEffect(()=>()=>onHold(false),[])
  return <button onPointerDown={e=>{e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);onHold(true)}} onPointerUp={()=>onHold(false)} onPointerCancel={()=>onHold(false)} onLostPointerCapture={()=>onHold(false)} onKeyDown={e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();onHold(true)}}} onKeyUp={()=>onHold(false)} onBlur={()=>onHold(false)}>{children}</button>
}
export default function SimulatorCoding({model,attachments,config,onChange,control,saveStatus,username,programs,onProgramsChange,visible=true}) {
  const [brainId,setBrainId]=useState(model.brains[0]?.id||''),[status,setStatus]=useState('')
  useEffect(()=>{const timer=setInterval(()=>{setStatus(control.current.program?.status||'Ready')},250);return()=>clearInterval(timer)},[control])
  useEffect(()=>{if(!visible){control.current.keys.clear();control.current.manualMotors.clear()}},[visible,control])
  function stop(){stopProgram(control.current.program);control.current.keys.clear();control.current.commands.clear();control.current.manualMotors.clear()}
  function run(source){const previous=control.current.program;stop();control.current.program=startPython(source,validatePorts(model,config,brainId),{inputs:previous?.inputs,sensorValues:previous?.sensorValues})}
  useEffect(()=>()=>stopProgram(control.current.program),[control])
  function holdDrive(key,held){if(held){stopProgram(control.current.program);control.current.keys.add(key)}else control.current.keys.delete(key)}
  function holdMotor(id,direction,held){if(held){stopProgram(control.current.program);control.current.manualMotors.set(id,direction)}else control.current.manualMotors.delete(id)}
  const devices=model.devices.filter(d=>config.devices?.[d.id]?.brainId===brainId&&config.devices[d.id].port).map((d,i)=>({id:`physical-${brainId}-${d.id}`,physicalId:d.id,name:`${d.kind}${config.devices[d.id].port}`,type:({Touchled:'TouchLED',ColorSensor:'Color'}[d.kind]||d.kind),ports:[config.devices[d.id].port],reversed:[!!config.devices[d.id].reversed]}))
  const initial=programs.length?programs:Object.values(config.programs||{}).filter(Boolean).map((python,i)=>({...newProgram(`Brain program ${i+1}`),python,pythonMode:true}))
  const controller=<section className="sim-controller"><h2>Drive</h2><p>Hold a button to drive. Release to coast.</p><div className="sim-dpad">{[['KeyW','↑ Forward'],['KeyA','↶ Left'],['KeyS','↓ Back'],['KeyD','Right ↷']].map(([key,label])=><HoldButton key={key} onHold={held=>holdDrive(key,held)}>{label}</HoldButton>)}</div><h3>Motors</h3>{model.motors.map((motor,i)=><div className="sim-motor-row" key={motor.id}><span>Motor {i+1} · {MOTOR_LABELS[i]}</span>{[-1,1].map(direction=><HoldButton key={direction} onHold={held=>holdMotor(motor.id,direction,held)}>{direction===1?'Forward':'Reverse'}</HoldButton>)}</div>)}<button onClick={stop}>■ Stop all</button></section>
  const devicePanel=<><label>Program brain<select value={brainId} onChange={e=>{stop();setBrainId(e.target.value)}}><option value="">Choose brain</option>{model.brains.map((b,i)=><option key={b.id} value={b.id}>Brain {i+1}</option>)}</select></label><SimulatorControls {...{model,attachments,config,onChange,control,saveStatus}}/></>
  return <><CodeStudio visible={visible} embedded username={username} initialPrograms={initial} onProgramsChange={onProgramsChange} onRun={run} onStop={stop} connectedDevices={devices} devicePanel={devicePanel} controllerPanel={controller} runStatus={status}/><PythonRuntimePanel getRun={()=>control.current.program}/></>
}
