import {createContext,useContext,useEffect,useState} from 'react'
import {collection,doc,getDocFromServer,getDocs,serverTimestamp,writeBatch,runTransaction} from './moderatedFirestore'
import {db} from './firebase'
import {tourSteps,TUTORIAL_VERSION} from './tutorialLessons'
import {newId} from './browserCompat'
import './TutorialAssignments.css'
import {isVRPath,updateVR} from './vrState'

const RequiredTutorialContext=createContext(null)
export const useRequiredTutorial=()=>useContext(RequiredTutorialContext)

export function TutorialGate({user,children}){
  const [assignment,setAssignment]=useState(undefined),[error,setError]=useState(''),[busy,setBusy]=useState(false),[retry,setRetry]=useState(0)
  useEffect(()=>{let alive=true;setAssignment(undefined);setError('');getDocFromServer(doc(db,'tutorialAssignments',user.uid)).then(s=>{if(alive)setAssignment(s.exists()?s.data():null)}).catch(()=>{if(alive)setError('Could not check your tutorial assignment. Reconnect and try again.')});return()=>{alive=false}},[user.uid,retry])
  const required=assignment&&!assignment.completedAt
  const next=async()=>{
    setBusy(true);setError('')
    try{
      const value=await runTransaction(db,async tx=>{
        const ref=doc(db,'tutorialAssignments',user.uid),snap=await tx.get(ref),current=snap.data()
        if(!current)return null
        if(current.token!==assignment.token||current.completedAt||current.step!==assignment.step)return current
        const step=current.step+1,completedAt=step===tourSteps.length?serverTimestamp():null
        tx.update(ref,{step,completedAt});return {...current,step,completedAt}
      });if(value?.completedAt){try{localStorage.setItem('vex-tutorial-complete','yes')}catch{/* Account completion remains authoritative. */}}setAssignment(value)
    }catch{setError('Your progress could not be saved. Reconnect and try again.')}
    finally{setBusy(false)}
  }
  useEffect(()=>{
    if(!isVRPath(location.pathname))return
    updateVR({tutorial:required?{lesson:tourSteps[assignment.step],step:assignment.step,total:tourSteps.length,busy,error,next}:assignment===undefined?{loading:true,error,retry:()=>setRetry(n=>n+1)}:null})
    return()=>updateVR({tutorial:null})
  },[assignment,busy,error])
  if(isVRPath(location.pathname)&&(required||assignment===undefined))return null
  if(assignment===undefined)return <main className="required-tutorial-loading"><h1>Opening workspace</h1><p role="status">{error||'Checking your tutorial assignment…'}</p>{error&&<button onClick={()=>setRetry(n=>n+1)}>Try again</button>}</main>
  return <RequiredTutorialContext.Provider value={required ? {step:assignment.step,next,busy,error} : null}>{children}</RequiredTutorialContext.Provider>
}

export function TutorialAdmin(){
  const [users,setUsers]=useState([]),[selected,setSelected]=useState([]),[query,setQuery]=useState(''),[status,setStatus]=useState(''),[busy,setBusy]=useState(false)
  useEffect(()=>{let alive=true;getDocs(collection(db,'users')).then(s=>{if(alive)setUsers(s.docs.map(d=>({id:d.id,name:d.data().username||d.id})).sort((a,b)=>a.name.localeCompare(b.name)))}).catch(()=>{if(alive)setStatus('Could not load users.')});return()=>{alive=false}},[])
  const assign=async()=>{
    setBusy(true);setStatus('')
    try{const batch=writeBatch(db);for(const uid of selected)batch.set(doc(db,'tutorialAssignments',uid),{token:newId(),version:TUTORIAL_VERSION,totalLessons:tourSteps.length,step:0,completedAt:null,assignedAt:serverTimestamp()});await batch.commit();setStatus(`Tutorial assigned to ${selected.length} user(s). It will be required on their next workspace visit.`);setSelected([])}catch{setStatus('Could not assign the tutorial. Please try again.')}finally{setBusy(false)}
  }
  return <section className="changelog-admin tutorial-admin"><span className="eyebrow"><i/> Admin</span><h2>Required tutorials</h2><p>Choose people who must finish the complete tutorial next time they open a build workspace. They cannot skip it. Assigning again resets their tutorial progress.</p><input type="search" aria-label="Find tutorial recipients" placeholder="Search people…" value={query} onChange={e=>setQuery(e.target.value)}/><div className="tutorial-user-list">{users.filter(u=>(u.name+' '+u.id).toLowerCase().includes(query.toLowerCase())).map(u=><button type="button" aria-pressed={selected.includes(u.id)} disabled={busy} key={u.id} onClick={()=>setSelected(ids=>ids.includes(u.id)?ids.filter(id=>id!==u.id):ids.length<100?[...ids,u.id]:ids)}><span>{u.name}</span><small>{u.id.slice(0,8)}</small><b>{selected.includes(u.id)?'Selected':'Select'}</b></button>)}</div><button disabled={!selected.length||busy} onClick={assign}>{busy?'Assigning…':`Require tutorial for ${selected.length} selected`}</button><p role="status">{status}</p></section>
}
