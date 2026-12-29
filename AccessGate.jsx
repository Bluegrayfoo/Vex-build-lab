import{useEffect,useState}from'react'
import{collection,doc,onSnapshot,runTransaction,serverTimestamp,setDoc,Timestamp,updateDoc}from'./moderatedFirestore'
import{auth,db}from'./firebase'
import{newTeamCode,teamCodeHash}from'./accessPolicy'
import BrainSignIn from './BrainSignIn'
import './AccessGate.css'
export function AccessOptions({value,onChange,disabled,onPendingChange}){
 const [pending,setPending]=useState(false)
 useEffect(()=>{onPendingChange?.(pending);return()=>onPendingChange?.(false)},[pending,onPendingChange])
 return <fieldset className="access-options" disabled={disabled}><legend>Authorize access</legend><label>Sign-in method<select disabled={pending} value={value.method} onChange={e=>onChange({...value,method:e.target.value,brain:null})}><option value="wishfish">WishFish affiliation</option><option value="brain">VEX Brain auth</option><option value="approved">Use admin-approved access</option></select></label>
 {value.method==='wishfish'&&<label>WishFish team code<input type="password" autoComplete="off" value={value.code} onChange={e=>onChange({...value,code:e.target.value})} placeholder="Code from your team administrator" required/></label>}
 {value.method==='brain'&&<BrainSignIn onChange={onChange} onPendingChange={setPending}/>}
 {value.method==='approved'&&<p>Use this if an administrator has approved access for your account.</p>}
 </fieldset>
}
export function AccessAdmin(){
 const [users,setUsers]=useState([]),[selectedUser,setSelectedUser]=useState(''),[requests,setRequests]=useState([]),[codes,setCodes]=useState([]),[grants,setGrants]=useState([]),[error,setError]=useState(''),[created,setCreated]=useState(''),[busy,setBusy]=useState(false)
 useEffect(()=>{const stops=[onSnapshot(collection(db,'users'),s=>setUsers(s.docs.map(d=>({id:d.id,...d.data()}))),e=>setError(e.message)),onSnapshot(collection(db,'accessRequests'),s=>setRequests(s.docs.map(d=>({id:d.id,...d.data()}))),e=>setError(e.message)),onSnapshot(collection(db,'accessCodes'),s=>setCodes(s.docs.map(d=>({id:d.id,...d.data()}))),e=>setError(e.message)),onSnapshot(collection(db,'accessGrants'),s=>setGrants(s.docs.map(d=>({id:d.id,...d.data()}))),e=>setError(e.message))];return()=>stops.forEach(s=>s())},[])
 const perform=async action=>{setBusy(true);setError('');try{await action()}catch(e){setError(e.message)}finally{setBusy(false)}}
 const generate=()=>perform(async()=>{const code=newTeamCode(),hash=await teamCodeHash(code);await setDoc(doc(db,'accessCodes',hash),{label:'WishFish team',enabled:true,createdBy:auth.currentUser.uid,createdAt:serverTimestamp(),expiresAt:Timestamp.fromMillis(Date.now()+180*86400000)});setCreated(code)})
 const approve=uid=>perform(()=>runTransaction(db,async transaction=>{
  const policy=await transaction.get(doc(db,'accessPolicy','current'))
  transaction.set(doc(db,'accessGrants',uid),{uid,method:'exception',status:'active',policyVersion:policy.data().version,createdAt:serverTimestamp(),expiresAt:Timestamp.fromMillis(Date.now()+30*86400000),approvedBy:auth.currentUser.uid})
  if(requests.some(r=>r.id===uid&&r.status==='pending'))transaction.update(doc(db,'accessRequests',uid),{status:'approved',reviewedBy:auth.currentUser.uid,reviewedAt:serverTimestamp()})
 }))
 return <section className="access-admin"><span className="eyebrow">Admin</span><h2>Sign-in access</h2><p>WishFish codes and access grants last until their expiry or revocation. Brain sign-in uses client-reported Bluetooth, USB and display-code checks; it does not require admin approval or prove manufacturer identity.</p><button type="button" disabled={busy} onClick={generate}>Create WishFish team code</button>{created&&<div className="access-code"><strong>Copy this code now; it will not be shown again after leaving this page.</strong><output>{created}</output><button type="button" onClick={()=>navigator.clipboard.writeText(created).catch(e=>setError(e.message))}>Copy code</button><button type="button" onClick={()=>setCreated('')}>Hide</button></div>}{error&&<p role="alert">{error}</p>}
 <h3>Team codes</h3>{codes.map(code=><article key={code.id}><span>{code.label} · {code.enabled?'Active':'Revoked'} · expires {code.expiresAt?.toDate().toLocaleDateString()}</span>{code.enabled&&<button disabled={busy} onClick={()=>perform(()=>updateDoc(doc(db,'accessCodes',code.id),{enabled:false}))}>Revoke code</button>}</article>)}
 <h3>Admin approval</h3><label>Account<select value={selectedUser} onChange={e=>setSelectedUser(e.target.value)}><option value="">Choose an account</option>{users.map(user=><option key={user.id} value={user.id}>{user.username||user.id}</option>)}</select></label><button disabled={busy||!selectedUser} onClick={()=>approve(selectedUser)}>Approve account for 30 days</button>
 {requests.some(r=>r.status==='pending')&&<><h3>Previously submitted requests</h3>{requests.filter(r=>r.status==='pending').map(row=><article key={row.id}><div><strong>{row.username}</strong><p>{row.description}</p></div><button disabled={busy} onClick={()=>approve(row.id)}>Approve for 30 days</button><button disabled={busy} onClick={()=>perform(()=>updateDoc(doc(db,'accessRequests',row.id),{status:'denied',reviewedBy:auth.currentUser.uid,reviewedAt:serverTimestamp()}))}>Deny</button></article>)}</>}
 <h3>Access grants</h3>{grants.map(grant=><article key={grant.id}><span>{users.find(u=>u.id===grant.id)?.username||grant.id} · {grant.method} · {grant.status}</span>{grant.status==='active'&&<button disabled={busy} onClick={()=>perform(()=>updateDoc(doc(db,'accessGrants',grant.id),{status:'revoked'}))}>Revoke access</button>}</article>)}</section>
}
