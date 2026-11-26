import { useState } from 'react'

export default function ProjectRename({ project, onRename }) {
  const [editing, setEditing] = useState(false), [name, setName] = useState('')
  const [busy, setBusy] = useState(false), [error, setError] = useState('')
  if (!editing) return <button className="project-rename" onClick={() => { setName(project.name); setError(''); setEditing(true) }}>Rename</button>
  const save = async event => {
    event.preventDefault()
    if (!name.trim()) { setError('Enter a project name.'); return }
    setBusy(true); setError('')
    try { await onRename(project.id, name.trim()); setEditing(false) }
    catch (reason) { setError(reason.message || 'Could not rename this project. Try again.') }
    finally { setBusy(false) }
  }
  return <form className="project-rename-form" onSubmit={save} onKeyDown={event => { if (event.key === 'Escape' && !busy) { event.preventDefault(); setEditing(false) } }}>
    <label>Project name<input autoFocus required maxLength={100} value={name} disabled={busy} onFocus={event => event.target.select()} onChange={event => setName(event.target.value)} /></label>
    {error && <p role="alert">{error}</p>}
    <div><button className="primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button><button type="button" disabled={busy} onClick={() => setEditing(false)}>Cancel</button></div>
  </form>
}
