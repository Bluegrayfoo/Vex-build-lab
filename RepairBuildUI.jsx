import {buildChallenges} from "./buildChallenges"
import {BuildChallengePanel} from "./BuildChallengePanel"
import {useState} from 'react'
import {repairBuilds,repairBuildById,checkRepairBuild} from './repairBuilds'
import {addClassItem,submitClassWork} from './classroomFirebase'
import {submissionPayload} from './classroomModel'
import './RepairPuzzles.css'
export function RepairBuildLibrary({room,user,onOpen}){
 const [selected,setSelected]=useState(''),[confirm,setConfirm]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('')
 const p=repairBuildById(selected)
 const open=async puzzle=>{setBusy(true);setMessage('');try{await onOpen(puzzle.id,room.id,'')}catch(e){setMessage(e.message)}finally{setBusy(false)}}
 return <section className="repair-previews"><h3>3D building challenges · private preview</h3><p>Build a working mechanism from an empty 3D workspace. Every challenge needs at least four functional VEX IQ parts. Preview privately, then choose which challenges to submit to your group.</p><div className="repair-cards">{buildChallenges.map(p=><article className="cl-card" key={p.id}><h4>{p.title}</h4><p>Challenge {p.number} · 4+ functional parts</p><p>{p.brief}</p><button disabled={busy} onClick={()=>open(p)}>Open private 3D preview</button><button className="cl-quiet" onClick={()=>{setSelected(p.id);setConfirm(true);setMessage('')}}>Submit to group</button></article>)}</div>{confirm&&p&&<div className="repair-publish"><p>Assign the building challenge <strong>{p.title}</strong> with <strong>{room.name}</strong>? Each student starts with an empty workspace. Your private build will not be shared.</p><button disabled={busy} onClick={async()=>{setBusy(true);try{await addClassItem(room.id,'classWork',{title:p.title,instructions:p.brief,dueDate:'',points:100,authorUid:user.uid,repairPuzzleId:p.id});setConfirm(false);setMessage('3D puzzle submitted to the group.')}catch(e){setMessage(e.message)}finally{setBusy(false)}}}>Confirm submission to group</button><button disabled={busy} onClick={()=>setConfirm(false)}>Cancel</button></div>}{message&&<p role="status">{message}</p>}</section>
}
export function OpenRepairBuild({id,roomId,assignmentId,onOpen}){
 const [busy,setBusy]=useState(false),[error,setError]=useState('')
 return <section className="cl-card"><p>Open the full 3D workspace to build, test, and submit your mechanism.</p><button disabled={busy} onClick={async()=>{setBusy(true);try{await onOpen(id,roomId,assignmentId)}catch(e){setError(e.message)}finally{setBusy(false)}}}>{busy?'Opening…':'Open 3D challenge workspace'}</button>{error&&<p role="alert">{error}</p>}</section>
}
export function RepairBuildPanel(props){
 return repairBuildById(props.data.repairPuzzle?.id)?.buildUp?<BuildChallengePanel {...props}/>:<LegacyRepairPanel {...props}/>
}
function LegacyRepairPanel({project,data,user,username,onSelect,onReset}){
 const meta=data.repairPuzzle,p=repairBuildById(meta?.id),[tested,setTested]=useState(null),[hints,setHints]=useState(0),[note,setNote]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[resetConfirm,setResetConfirm]=useState(false)
 if(!p)return null
 const result=tested===JSON.stringify(data.placed)?checkRepairBuild(p.id,data.placed):null
 return <section className="repair-workspace-panel"><strong>{meta.assignmentId?'3D REPAIR TASK':'PRIVATE 3D PREVIEW'}</strong><h3>{p.title}</h3><p>{p.brief}</p><p>Use the normal 3D tools. Checks compare the intended assembly fit; they are not a physics simulation.</p><button onClick={()=>{setTested(JSON.stringify(data.placed));setMessage('')}}>Check repair</button>{result&&<div aria-live="polite"><b>{result.passed?'Assembly checks passed':'More repairs needed'}</b>{result.checks.map(c=><p key={c.label}><strong>{c.pass?'✓':'✕'} {c.label}</strong><br/>{c.detail}</p>)}</div>}<details><summary>Inspection help</summary>{p.faults.map(f=><button key={f.index} onClick={()=>onSelect(`repair-part-${f.index}`)}>Select: {f.label}</button>)}<button disabled={hints>=p.hints.length} onClick={()=>setHints(n=>n+1)}>Reveal next hint</button>{p.hints.slice(0,hints).map(h=><p key={h}>{h}</p>)}</details><details><summary>Reset to broken assembly</summary><p>This resets only this puzzle copy. You can undo the reset.</p>{resetConfirm?<><button onClick={()=>{onReset();setResetConfirm(false);setTested(null)}}>Confirm reset</button><button onClick={()=>setResetConfirm(false)}>Cancel</button></>:<button onClick={()=>setResetConfirm(true)}>Reset puzzle</button>}</details>
 {meta.assignmentId&&<><label>Diagnosis and repair<textarea rows={3} maxLength={3000} value={note} onChange={e=>setNote(e.target.value)}/></label><button disabled={busy||!result?.passed||note.trim().length<20} onClick={async()=>{setBusy(true);setMessage('');try{const answer=`${p.title}\n${result.checks.map(c=>`PASS: ${c.label}`).join('\n')}\n\n${note.trim()}`;await submitClassWork(meta.roomId,meta.assignmentId,submissionPayload(user,username,answer,{...project,data}));setMessage('3D repair snapshot submitted for review.')}catch(e){setMessage(e.message)}finally{setBusy(false)}}}>Submit repaired build</button><small>Pass the checks and explain your repair (at least 20 characters).</small></>}
 <a href={`/classroom/work?id=${encodeURIComponent(meta.roomId)}`}>← Back to Work</a>{message&&<p role="status">{message}</p>}
 </section>
}
