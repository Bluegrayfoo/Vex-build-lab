import { useEffect, useState } from 'react'
import { doc, onSnapshot, serverTimestamp, updateDoc } from './moderatedFirestore'
import { db } from './firebase'
import { isAdminAdminIdentity, normalizeTesters } from './testerAccess'

export default function CodexPermissions({ user }) {
  const [settings,setSettings]=useState(null),[list,setList]=useState(''),[dirty,setDirty]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('')
  useEffect(()=>onSnapshot(doc(db,'codexControl','settings'),snap=>setSettings(snap.data()??null),e=>setError(e.message)),[])
  useEffect(()=>{if(!dirty)setList((settings?.adminAdmins??[]).join('\n'))},[settings,dirty])
  const allowed=isAdminAdminIdentity(user,settings)
  const save=async patch=>{
    if(!allowed||busy)return
    setBusy(true);setError('');setNotice('')
    try{await updateDoc(doc(db,'codexControl','settings'),{...patch,updatedBy:user.uid,updatedAt:serverTimestamp()});if(patch.adminAdmins)setDirty(false);setNotice('Codex permissions saved.')}catch(e){setError(e.message)}finally{setBusy(false)}
  }
  return <section className="testers-panel"><div className="testers-panel-heading"><div><span className="testers-kicker">CODEX PERMISSIONS</span><h2>Sandbox & approvals</h2></div></div><div className="testers-settings-body">
    <p className="testers-help">Project write scope: <code>{settings?.workspaceRoot || '~/GranolaCode/vex-build'}</code></p>
    <label className="testers-toggle"><span><strong>Ask for approval when required</strong><small>{settings?.requireApprovals===false?'Off · sandbox-only actions':'On · review requests for additional permissions'}</small></span><input type="checkbox" checked={settings?.requireApprovals!==false} disabled={!allowed||busy||!settings} onChange={e=>save({requireApprovals:e.target.checked})}/></label>
    <p className="testers-help">Routine work inside the sandbox runs directly. With approvals off, actions needing broader access are blocked. This switch never enables unrestricted access. The linked Codex conversation must use the project sandbox and trust the tester hook.</p>
    <label className="testers-json-label">Admin-admins<textarea aria-label="Admin-admin access list" value={list} readOnly={!allowed} onChange={e=>{setList(e.target.value);setDirty(true)}} rows={4}/></label>
    <p className="testers-help">Firebase user IDs or lowercase login usernames. Only this list can change approval mode or manage this list.</p>
    {allowed?<button className="testers-secondary" disabled={!dirty||busy||!normalizeTesters(list).length} onClick={()=>save({adminAdmins:normalizeTesters(list)})}>Save admin-admins</button>:<small>Only an admin-admin can change these settings.</small>}
    {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
  </div></section>
}
