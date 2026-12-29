import {useEffect,useRef,useState} from 'react'
import {collection,doc,getDocs,onSnapshot,query,where,setDoc,updateDoc,writeBatch,serverTimestamp} from './moderatedFirestore'
import {db,watchAuth,watchOrganizationMembers} from './firebase'
import {startCallRingtone} from './callRingtone'
import './SimulatorGame.css'
const clean=data=>JSON.parse(JSON.stringify(data))
const player=(project,username)=>({name:username,projectId:project.id,projectName:project.name,data:clean(project.data||{})})
export function useSimulatorMatch(user,project,username,control){
 const [id,setId]=useState(()=>new URLSearchParams(location.search).get('match')||''),[match,setMatch]=useState(null),[players,setPlayers]=useState([]),[error,setError]=useState('')
 useEffect(()=>{const sync=()=>setId(new URLSearchParams(location.search).get('match')||'');window.addEventListener('popstate',sync);return()=>window.removeEventListener('popstate',sync)},[])
 const network=useRef({inputs:{},snapshot:null,score:{total:0,events:[]},lastSend:0,loadRequests:new Set(),guest:false})
 useEffect(()=>{
  if(!id||!user){setMatch(null);setPlayers([]);return}
  const n=network.current;n.guest=false;n.snapshot=null
  const fail=e=>setError(e.message)
  const a=onSnapshot(doc(db,'simMatches',id),s=>{if(!s.exists()){setError('Match no longer exists.');return}const m={id:s.id,...s.data()};setMatch(m);n.guest=m.hostUid!==user.uid;n.running=m.status==='running'&&Date.now()<m.endsAt;n.match=m},fail)
  const b=onSnapshot(collection(db,'simMatches',id,'players'),s=>setPlayers(s.docs.map(d=>({uid:d.id,...d.data()}))),fail)
  const c=onSnapshot(doc(db,'simMatches',id,'state','live'),s=>{if(s.exists()){n.snapshot=s.data();n.receivedAt=Date.now()}},fail)
  const d=onSnapshot(collection(db,'simMatches',id,'inputs'),s=>{for(const v of (s.docChanges?s.docChanges().filter(c=>c.type!=="removed").map(c=>c.doc):s.docs)){const input=v.data();n.inputs[v.id]={...input,receivedAt:Date.now()};if(input.loadId)n.loadRequests.add(input.loadId)}},fail)
  let pending=false,publishing=false
  const timer=setInterval(()=>{
   if(pending||!n.match||n.match.status!=='running')return
   const state=control.current;pending=true
   setDoc(doc(db,'simMatches',id,'inputs',user.uid),{keys:[...state.keys],shift:!!state.shift,manual:Object.fromEntries(state.manualMotors),loadId:n.requestLoad||'',updatedAt:serverTimestamp()}).catch(fail).finally(()=>{pending=false})
   n.requestLoad=''
  },100)
  n.publish=snapshot=>{if(n.guest||publishing||n.match?.status!=='running')return;publishing=true;setDoc(doc(db,'simMatches',id,'state','live'),{...snapshot,updatedAt:serverTimestamp()}).catch(fail).finally(()=>{publishing=false})}
  return()=>{a();b();c();d();clearInterval(timer);n.publish=null;n.match=null}
 },[id,user?.uid])
 const invite=async(org,guest)=>{
  try{setError('');const ref=doc(collection(db,'simMatches')),batch=writeBatch(db)
   batch.set(ref,{hostUid:user.uid,hostName:username,guestUid:guest.uid,guestName:guest.username,organizationId:org,status:'invited',createdAt:serverTimestamp()})
   batch.set(doc(ref,'players',user.uid),player(project,username))
   await batch.commit();setId(ref.id)
  }catch(e){setError(e.message)}
 }
 const start=async()=>{try{await updateDoc(doc(db,'simMatches',id),{status:'running',startedAt:Date.now()+3000,endsAt:Date.now()+63000})}catch(e){setError(e.message)}}
 const end=async()=>{try{await updateDoc(doc(db,'simMatches',id),{status:'ended',finalScore:network.current.score?.total||0})}catch(e){setError(e.message)}}
 return {id,match,players,network:match?network.current:null,error,invite,start,end,leave:()=>{setId('');const u=new URL(location.href);u.searchParams.delete('match');history.replaceState(null,'',u)}}
}
export function MatchPanel({session,user,organizations=[],organizationIds=[],points}){
 const [org,setOrg]=useState(organizationIds[0]||''),[members,setMembers]=useState([]),[guest,setGuest]=useState(''),[now,setNow]=useState(Date.now())
 useEffect(()=>org?watchOrganizationMembers(org,setMembers):undefined,[org])
 useEffect(()=>{const t=setInterval(()=>setNow(Date.now()),250);return()=>clearInterval(t)},[])
 const {match}=session,host=match?.hostUid===user?.uid
 useEffect(()=>{if(host&&match?.status==='running'&&now>=match.endsAt)session.end()},[host,match?.status,now>=match?.endsAt])
 return <section className="sim-match-panel"><span className="eyebrow">POINTS & MATCHES</span><p><strong>{points}</strong> points</p>
  {!match?<><label>Classroom<select value={org} onChange={e=>setOrg(e.target.value)}><option value="">Choose classroom</option>{organizations.filter(o=>organizationIds.includes(o.id)||o.ownerUid===user?.uid).map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label><label>Invite teammate<select value={guest} onChange={e=>setGuest(e.target.value)}><option value="">Choose person</option>{members.filter(m=>m.uid!==user?.uid).map(m=><option key={m.uid} value={m.uid}>{m.username}</option>)}</select></label><button disabled={!user||!guest} onClick={()=>session.invite(org,members.find(m=>m.uid===guest))}>Invite to match</button><small>Two robots · one shared field · 60 seconds</small></>:<><b>{match.hostName} + {match.guestName}</b><p>{match.status==='running'?(now<match.startedAt?'Starting in '+Math.ceil((match.startedAt-now)/1000):Math.max(0,Math.ceil((match.endsAt-now)/1000))+' seconds'):match.status}</p>{host&&['accepted','ended'].includes(match.status)&&session.players.length===2&&<button onClick={session.start}>Start match</button>}{host&&match.status==='running'&&<button onClick={session.end}>End match</button>}{match.status==='ended'&&<p>Final: {match.finalScore??points} points</p>}<button onClick={()=>{if(host&&match.status!=='ended')session.end();session.leave()}}>Leave match</button></>}
  {match?.status==="running"&&session.network?.guest&&now-(session.network.receivedAt||now)>3000&&<p role="status">Waiting for the host connection… Keep the host simulator open.</p>}{session.error&&<p role="alert">{session.error}</p>}
 </section>
}
export function MatchInvitations(){
 const [user,setUser]=useState(null),[invites,setInvites]=useState([]),[projects,setProjects]=useState([]),[choice,setChoice]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false)
 useEffect(()=>watchAuth(setUser),[])
 useEffect(()=>{if(!user){setInvites([]);return}return onSnapshot(query(collection(db,'simMatches'),where('guestUid','==',user.uid)),s=>setInvites(s.docs.map(d=>({id:d.id,...d.data()})).filter(m=>m.status==='invited')),e=>setError(e.message))},[user?.uid])
 const incoming=invites[0]
 useEffect(()=>{if(!incoming||!user)return;let active=true;getDocs(collection(db,'users',user.uid,'projects')).then(s=>{if(active){const p=s.docs.map(d=>({id:d.id,...d.data()}));setProjects(p);setChoice(p[0]?.id||'')}}).catch(e=>setError(e.message));const stop=startCallRingtone();return()=>{active=false;stop()}},[incoming?.id,user?.uid])
 if(!incoming)return null
 const respond=async accept=>{
  setBusy(true);setError('')
  try{const ref=doc(db,'simMatches',incoming.id),batch=writeBatch(db),project=projects.find(p=>p.id===choice)
   if(accept){if(!project)throw new Error('Choose a robot project first.');batch.set(doc(ref,'players',user.uid),player(project,user.displayName||incoming.guestName))}
   batch.update(ref,{status:accept?'accepted':'declined'});await batch.commit()
   if(accept){history.pushState(null,'','/simulator?id='+encodeURIComponent(project.id)+'&match='+incoming.id);window.dispatchEvent(new PopStateEvent('popstate'))}
  }catch(e){setError(e.message)}finally{setBusy(false)}
 }
 return <section className="sim-match-invite" role="dialog" aria-label="Match invitation"><small>INCOMING MATCH</small><h2>{incoming.hostName} invited you</h2><p>Drive together on one Level Up field.</p><select aria-label="Your robot" value={choice} onChange={e=>setChoice(e.target.value)}>{projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select>{!projects.length&&<p>Create a robot project before joining.</p>}{error&&<p role="alert">{error}</p>}<button disabled={busy} onClick={()=>respond(false)}>Decline</button><button disabled={busy||!choice} onClick={()=>respond(true)}>Accept</button></section>
}
