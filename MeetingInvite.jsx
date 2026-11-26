import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { inviteMeetingMembers, watchOrganizationMembers } from './firebase'

export default function MeetingInvite({ organization, meetingId, meeting, user, username }) {
  const [open, setOpen] = useState(false), [members, setMembers] = useState([])
  const [selected, setSelected] = useState([]), [busy, setBusy] = useState(false), [error, setError] = useState('')
  const dialog = useRef(null)
  useEffect(() => {
    if (!open) return
    dialog.current?.showModal()
    return watchOrganizationMembers(organization.id, setMembers, reason => setError(reason.message))
  }, [open, organization.id])
  const submit = async event => {
    event.preventDefault(); setBusy(true); setError('')
    try {
      await inviteMeetingMembers(organization.id, meetingId, selected, { uid: user.uid, username })
      setOpen(false); setSelected([])
    } catch (reason) { setError(reason.message) }
    finally { setBusy(false) }
  }
  return <><button onClick={() => { setError(''); setSelected([]); setOpen(true) }}>Invite people</button>{open && createPortal(<dialog className="meeting-invite-dialog" ref={dialog} onClose={() => setOpen(false)}>
    <form onSubmit={submit}><header><h2>Invite people to call</h2><button type="button" aria-label="Close invitations" onClick={() => setOpen(false)}>×</button></header>
      <p>Choose people from {organization.name}. Their incoming-call ringtone will play.</p>
      <div className="meeting-invite-list">{members.filter(m => m.uid !== user.uid).map(member => {
        const status = meeting?.participants?.[member.uid]?.status
        const unavailable = status === 'accepted' || status === 'ringing'
        return <label key={member.uid}><input type="checkbox" disabled={busy || unavailable} checked={selected.includes(member.uid)} onChange={e => setSelected(current => e.target.checked ? [...current, member.uid] : current.filter(uid => uid !== member.uid))}/><span>{member.username}</span><small>{status === 'accepted' ? 'In call' : status === 'ringing' ? 'Ringing…' : ''}</small></label>
      })}{members.filter(m => m.uid !== user.uid).length === 0 && <p>No other classroom members to invite.</p>}</div>
      {error && <p role="alert">{error}</p>}<footer><button type="button" onClick={() => setOpen(false)}>Cancel</button><button className="primary" disabled={busy || !selected.length}>{busy ? 'Inviting…' : `Invite${selected.length ? ` (${selected.length})` : ''}`}</button></footer>
    </form></dialog>, document.body)}</>
}
