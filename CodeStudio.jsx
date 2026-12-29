import {useEffect,useRef,useState} from 'react'
import BuildCodeEditor, {DevicesPanel} from './BuildCodeEditor'
import {buildIqPythonTextContent,buildIqPythonJson,parseIqProjectText,downloadTextFile} from './granolaCodeModel'
import {newProgram,migrateProgram,simulationSource,mergeConnectedDevices} from './codeProjectModel'
import './CodeStudio.css'
import {startPython,tickPython,finishPython} from './pythonRuntime'
import PythonRuntimePanel from './PythonRuntimePanel'

export default function CodeStudio({username='guest',onBack,initialPrograms,onProgramsChange,onSimulate,onRun,onStop,connectedDevices,devicePanel,controllerPanel,embedded=false,runStatus='',visible=true}) {
  const [projects,setProjects]=useState(()=>{try{const saved=(initialPrograms??JSON.parse(localStorage.getItem(`vex-build-code-projects:${username}`)||'[]')).map(p=>mergeConnectedDevices(migrateProgram(p),connectedDevices||[]));return saved.length?saved:[{...newProgram('Program 1'),devices:connectedDevices||[]}]}catch{return [newProgram('Program 1')]}})
  const [activeId,setActiveId]=useState(projects[0]?.id||''),[panel,setPanel]=useState('code'),[panelOpen,setPanelOpen]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[mode,setMode]=useState('blocks')
  const localRun=useRef(null)
  const [localStatus,setLocalStatus]=useState('Ready')
  useEffect(()=>{if(onRun)return;let previous=performance.now();const timer=setInterval(()=>{const now=performance.now();tickPython(localRun.current,Math.min(.1,(now-previous)/1000));previous=now;setLocalStatus(localRun.current?.status||'Ready')},20);return()=>{clearInterval(timer);finishPython(localRun.current)}},[onRun])
  const stop=()=>{onStop?.();finishPython(localRun.current)}
  const upload=useRef(),history=useRef({past:[],future:[]}),[,refresh]=useState(0)
  const active=projects.find(p=>p.id===activeId)||projects[0]
  const connectedKey=JSON.stringify(connectedDevices||[])
  const externalPrograms=useRef(initialPrograms),receivedPrograms=useRef(null),skipStalePublish=useRef(false)
  useEffect(()=>{
    if(initialPrograms===externalPrograms.current)return
    externalPrograms.current=initialPrograms
    if(!Array.isArray(initialPrograms)||JSON.stringify(initialPrograms)===JSON.stringify(projects))return
    const next=initialPrograms.map(p=>mergeConnectedDevices(migrateProgram(p),connectedDevices||[]))
    receivedPrograms.current=JSON.stringify(next);skipStalePublish.current=true
    history.current={past:[],future:[]};setProjects(next)
  },[initialPrograms,projects,connectedDevices])
  useEffect(()=>{
    if(!connectedDevices)return
    setProjects(current=>{const next=current.map(p=>mergeConnectedDevices(p,JSON.parse(connectedKey)));return JSON.stringify(next)===JSON.stringify(current)?current:next})
  },[connectedKey,connectedDevices])

  useEffect(()=>{if(skipStalePublish.current){skipStalePublish.current=false;return}if(receivedPrograms.current===JSON.stringify(projects))return;try{if(onProgramsChange)onProgramsChange(projects);else localStorage.setItem(`vex-build-code-projects:${username}`,JSON.stringify(projects))}catch(e){setError(`Could not save programs: ${e.message}`)}},[projects,username,onProgramsChange])
  function commit(next) {history.current.past.push(projects);if(history.current.past.length>50)history.current.past.shift();history.current.future=[];setProjects(next);stop()}
  function update(next) {commit(projects.map(p=>p.id===active?.id?{...next,updatedAt:Date.now()}:p))}
  function undo(redo=false) {const h=history.current,from=redo?h.future:h.past,to=redo?h.past:h.future;if(!from.length)return;to.push(projects);setProjects(from.pop());stop();refresh(n=>n+1)}
  const generated=active?(active.pythonMode?active.python||'':buildIqPythonTextContent(active)):''
  async function importProgram(event) {
    const file=event.target.files?.[0];event.target.value='';if(!file)return
    try{
      if(file.size>1000000)throw new Error('Choose a program smaller than 1 MB.')
      const text=await file.text();let next
      if(/\.py$/i.test(file.name))next={...newProgram(file.name.replace(/\.py$/i,'')),python:text,pythonMode:true}
      else {const data=JSON.parse(text)
        if((data.stacks&&!Array.isArray(data.stacks))||(data.blocks&&!Array.isArray(data.blocks)))throw new Error('Invalid block program.');
        if(data.stacks||data.blocks)next=migrateProgram({...data,id:undefined})
        else {const parsed=parseIqProjectText(text,file.name,{});next={...newProgram(parsed.title),...parsed.project,python:data.textContent||text,pythonMode:true}}
      }
      commit([...projects,next]);setActiveId(next.id);setMode(next.pythonMode?'python':'blocks');setError('')
    }catch(e){setError(`Import failed: ${e.message}`)}
  }
  function run(){setError('');try{const previous=localRun.current;stop();const source=simulationSource(active);if(onRun)onRun(source);else localRun.current=startPython(source,new Map(),{virtual:true,inputs:previous?.inputs,sensorValues:previous?.sensorValues})}catch(e){setError(e.message)}}
  const allProjects=Object.fromEntries(projects.map(p=>[p.id,{...p,title:p.name,owner:username}]))
  return <main className={`code-studio-dark ${embedded?'code-studio-embedded':''}`}>
    <header className="code-studio-bar">{onBack&&<button className="navigation-back-button" onClick={onBack}>← Back</button>}<strong>{embedded?'CODE & DEVICES':'CODE LAB'}</strong>
      <select aria-label="Program" value={active?.id||''} onChange={e=>{setActiveId(e.target.value);stop()}}><option value="" disabled>Select program</option>{projects.map(p=><option value={p.id} key={p.id}>{p.name}</option>)}</select>
      <button onClick={()=>{const next={...newProgram(`Program ${projects.length+1}`),devices:connectedDevices||[]};commit([...projects,next]);setActiveId(next.id);setMode('blocks')}}>+ Program</button>
      <button onClick={()=>upload.current.click()}>Import</button><input hidden ref={upload} type="file" accept=".iqblocks,.iqpython,.py,.json" onChange={importProgram}/>
      <button disabled={!history.current.past.length} onClick={()=>undo()}>Undo</button><button disabled={!history.current.future.length} onClick={()=>undo(true)}>Redo</button>
      {<><button className="code-run" disabled={!active} onClick={run}>▶ Run</button><button className="code-stop" onClick={stop}>■ Stop</button></>}
      {onSimulate&&<button onClick={onSimulate}>Open simulator ↗</button>}
      <span role="status">{onRun?runStatus:localStatus}</span>{!active&&devicePanel&&<button onClick={()=>{setPanel('devices');setPanelOpen(true)}}>Devices</button>}{!active&&controllerPanel&&<button onClick={()=>{setPanel('controller');setPanelOpen(true)}}>Drive</button> }
    </header>
    {active?<><div className="code-studio-tools"><input aria-label="Program name" value={active.name} onChange={e=>update({...active,name:e.target.value})}/>
      <button aria-pressed={mode==='blocks'&&!(panelOpen&&(panel==='devices'||panel==='controller'))} onClick={()=>{setMode('blocks');setPanelOpen(false)}}>Blocks</button><button aria-pressed={mode==='python'&&!(panelOpen&&(panel==='devices'||panel==='controller'))} onClick={()=>{setMode('python');setPanelOpen(false)}}>Python</button>
      <button aria-pressed={panelOpen&&panel==='code'} onClick={()=>{setPanel('code');setPanelOpen(panel!=='code'||!panelOpen)}}>Code preview</button>
      <button aria-pressed={panelOpen&&panel==='devices'} onClick={()=>{setPanel('devices');setPanelOpen(panel!=='devices'||!panelOpen)}}>Devices</button>
      {controllerPanel&&<button aria-pressed={panelOpen&&panel==='controller'} onClick={()=>{setPanel('controller');setPanelOpen(true)}}>Drive</button>}
      <button onClick={()=>downloadTextFile(`${active.name||'program'}.iqblocks`,JSON.stringify(active,null,2))}>Save blocks</button>
      <button onClick={()=>downloadTextFile(`${active.name||'program'}.iqpython`,JSON.stringify({...buildIqPythonJson(active),textContent:generated},null,2))}>Export VEX Python</button>
      <button onClick={()=>{if(window.confirm(`Delete “${active.name}”?`))commit(projects.filter(p=>p.id!==active.id))}}>Delete</button></div>
      {active.migrationNote&&<p className="code-info">{active.migrationNote}</p>}
      {active.pythonMode&&mode==='blocks'&&<p className="code-info">This program runs its Python text. <button onClick={()=>update({...active,pythonMode:false})}>Use blocks for execution instead</button> Your Python text remains saved.</p>}
      {!(panelOpen&&((panel==='devices'&&devicePanel)||panel==='controller'))&&(mode==='python'?<section className="code-python-pane"><label>Python source<textarea aria-label="Brain program" spellCheck={false} value={generated} onChange={e=>update({...active,python:e.target.value,pythonMode:true})}/></label><p>Editing Python preserves your blocks and uses this text for execution. Runs in CPython with the Python standard library. VEX devices connect to the simulator; standalone Code uses virtual devices. Browser Python does not provide native operating-system processes or OS threads.</p></section>:<div className="granola-editor"><BuildCodeEditor interactive={visible} key={active.id} project={active} setProject={update} rightPanel={panel} rightPanelOpen={panelOpen&&!((panel==='devices'&&devicePanel)||panel==='controller')} user={{uid:username,email:username}} allProjects={allProjects} setAllProjects={next=>commit(Object.values(next))} openProjectTitle={active.id}/></div>)}
      {panelOpen&&panel==='devices'&&devicePanel&&<aside className="code-physical-panel code-device-workspace"><section className="granola-editor"><h2>Program devices</h2><p>Add motors, motor groups, or sensors. Physical devices with assigned ports are included automatically.</p><DevicesPanel project={active} setProject={update}/></section><section><h2>Build connections</h2><p>Assign the parts in this build to brain ports for simulation.</p>{devicePanel}</section></aside>}
      {panelOpen&&panel==='controller'&&<aside className="code-physical-panel">{controllerPanel}</aside>}
    </>:<section className="code-studio-empty"><h1>Build a program.</h1><p>Create a program or import .iqblocks, .iqpython, or .py. Nested blocks, custom blocks, variables, multiple stacks, and reusable local libraries are available.</p><p>Drag blocks into a stack, or tap a block and then its destination on a touchscreen.</p></section>}
    {!active&&panelOpen&&panel==='devices'&&devicePanel&&<aside className="code-physical-panel">{devicePanel}</aside>}{!active&&panelOpen&&panel==='controller'&&<aside className="code-physical-panel">{controllerPanel}</aside>}
    {!onRun&&<PythonRuntimePanel getRun={()=>localRun.current}/>}
    {(error||notice)&&<div className="code-message" role={error?'alert':'status'}>{error||notice}<button onClick={()=>{setError('');setNotice('')}} aria-label="Dismiss message">×</button></div>}
  </main>
}
