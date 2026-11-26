import { useEffect, useState } from 'react'
import { MOTOR_LABELS, motorTargets, validatePorts } from './simulatorDevices'
import { stopProgram } from './simulatorProgram'
import './SimulatorControls.css'

export default function SimulatorControls({ model, attachments=[], config, onChange, control, saveStatus }) {
  const [error,setError]=useState(''),[angles,setAngles]=useState({}),[mechanismStatus,setMechanismStatus]=useState([])
  useEffect(()=>{const timer=setInterval(()=>{setAngles(Object.fromEntries(control.current.motorAngles));setMechanismStatus(control.current.mechanismStatus||[])},250);return()=>clearInterval(timer)},[control])
  const stop=()=>{stopProgram(control.current.program);control.current.keys.clear();control.current.commands.clear();control.current.manualMotors?.clear()}
  const patch=value=>{stop();setError('');onChange({...config,...value})}
  const devicePatch=(id,value)=>patch({devices:{...config.devices,[id]:{...config.devices?.[id],...value}}})
  return <section className="sim-devices">
    <h2>Drive & devices</h2>
    <p>W/S follows the wheel direction. A/D turns. Hold a motor’s key to spin forward; hold Shift with it to reverse. Release to coast. Escape stops the program and motors.</p>
    <label>Forward follows<select value={config.forwardWheelId||''} onChange={e=>patch({forwardWheelId:e.target.value})}><option value="">Ground wheels (automatic)</option>{model.wheels.map(w=><option value={w.id} key={w.id}>{w.name} · {w.id.slice(0,8)}</option>)}</select></label>
    <label className="sim-check"><input type="checkbox" checked={!!config.flipForward} onChange={e=>patch({flipForward:e.target.checked})}/>Flip robot forward</label>
    {!model.wheels.length&&<p>No wheels found. Add wheels to establish a driving direction.</p>}
    {!model.motors.length&&<p>No Smart Motors found in this build.</p>}
    {model.devices.map(device=>{
      const setting=config.devices?.[device.id]||{},motorIndex=model.motors.findIndex(m=>m.id===device.id),targets=motorIndex>=0?motorTargets(device,model,setting):[]
      return <details key={device.id}><summary>{motorIndex>=0?`Motor ${motorIndex+1} · key ${MOTOR_LABELS[motorIndex]||'—'}`:device.name}<small>{setting.port?`Port ${setting.port}`:'Not connected'}{motorIndex>=0?` · ${Math.round((angles[device.id]||0)*180/Math.PI)}°`:''}</small></summary>
        <small>{device.name} · {device.id.slice(0,12)}</small>
        <label>Brain<select value={setting.brainId||''} onChange={e=>devicePatch(device.id,{brainId:e.target.value,port:0})}><option value="">Not connected</option>{model.brains.map((b,i)=><option value={b.id} key={b.id}>Brain {i+1} · {b.id.slice(0,8)}</option>)}</select></label>
        <label>Port<select disabled={!setting.brainId} value={setting.port||0} onChange={e=>devicePatch(device.id,{port:Number(e.target.value)})}><option value={0}>Unassigned</option>{Array.from({length:12},(_,i)=><option key={i+1} value={i+1} disabled={model.devices.some(d=>d.id!==device.id&&config.devices?.[d.id]?.brainId===setting.brainId&&config.devices?.[d.id]?.port===i+1)}>Port {i+1}</option>)}</select></label>
        {motorIndex>=0&&<><label className="sim-check"><input type="checkbox" checked={!!setting.reversed} onChange={e=>devicePatch(device.id,{reversed:e.target.checked})}/>Reverse motor direction</label><strong>Driven wheels / shafts / gears</strong><p>Aligned outputs are detected automatically. Only coaxial outputs connect directly. Gears, chains, and pinned structures propagate movement through their connections.</p>{model.rotating.map(part=><label className="sim-check" key={part.id}><input type="checkbox" checked={targets.some(t=>t.id===part.id)} onChange={e=>devicePatch(device.id,{targets:e.target.checked?[...targets.map(t=>t.id),part.id]:targets.filter(t=>t.id!==part.id).map(t=>t.id)})}/>{part.name} · {part.id.slice(0,8)}</label>)}<button onClick={()=>{const next={...setting};delete next.targets;patch({devices:{...config.devices,[device.id]:next}})}}>Detect aligned outputs again</button>{!targets.length&&<p>This motor spins freely until an output is selected.</p>}</>}
      </details>
    })}
    {mechanismStatus.map((text,i)=><p role="status" key={i}>{text}</p>)}
    {attachments.some(a=>a.type==='rubber')&&<><h2>Rubber bands</h2><p>Stretched bands pull their anchors together; slack bands do not push. Defaults approximate an elastic band. Anchor offsets are in millimetres from each part’s center, along its local axes.</p>{attachments.filter(a=>a.type==='rubber').map((a,i)=>{const value=config.elastic?.[a.id]||{},update=v=>patch({elastic:{...config.elastic,[a.id]:{...value,...v}}});return <details key={a.id}><summary>Band {i+1}</summary><label>Relaxed length (mm; blank = 70% of initial span)<input type="number" min="1" value={value.restLength?value.restLength*1000:''} onChange={e=>update({restLength:e.target.value?Number(e.target.value)/1000:null})}/></label><label>Stiffness (N/m)<input type="number" min="0.1" max="1000" value={value.stiffness??40} onChange={e=>update({stiffness:Number(e.target.value)})}/></label>{['firstAnchor','secondAnchor'].map((anchor,n)=><fieldset key={anchor}><legend>{n?'Second':'First'} anchor</legend>{['X','Y','Z'].map((axis,j)=><label key={axis}>{axis}<input type="number" value={value[anchor]?.[j]||0} onChange={e=>{const v=[...(value[anchor]||[0,0,0])];v[j]=Number(e.target.value);update({[anchor]:v})}}/></label>)}</fieldset>)}</details>})}</>}
    {!model.brains.length&&<p>Add a Robot Brain to your build to assign ports and run code.</p>}
    {error&&<output role="alert">{error}</output>}<small>{saveStatus||'Changes save with this build.'}</small>
  </section>
}
