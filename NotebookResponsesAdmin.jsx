import { useEffect, useMemo, useState } from 'react'
import { collectionGroup, doc, getDoc, onSnapshot } from './moderatedFirestore'
import { db } from './firebase'
import './NotebookResponsesAdmin.css'

export default function NotebookResponsesAdmin() {
  const [responses, setResponses] = useState([])
  const [names, setNames] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  useEffect(() => {
    let active = true
    const profiles = new Map()
    const unsubscribe = onSnapshot(collectionGroup(db, 'notebookResponses'), snapshot => {
      const rows = snapshot.docs.filter(item => item.ref.parent.parent?.parent.id === 'users').map(item => ({
        ...item.data(), id: item.ref.path, uid: item.ref.parent.parent.id,
      })).sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0))
      setResponses(rows)
      setLoading(false)
      setError('')
      for (const uid of new Set(rows.map(row => row.uid))) {
        if (profiles.has(uid)) continue
        profiles.set(uid, true)
        getDoc(doc(db, 'users', uid)).then(profile => {
          if (active) setNames(previous => ({ ...previous, [uid]: profile.data()?.username || profile.data()?.displayName || `Unknown user (${uid})` }))
        }).catch(() => {
          profiles.delete(uid)
          if (active) setNames(previous => ({ ...previous, [uid]: `Name unavailable (${uid})` }))
        })
      }
    }, failure => { setError(failure.message); setLoading(false) })
    return () => { active = false; unsubscribe() }
  }, [])
  const visible = useMemo(() => {
    const term = search.trim().toLowerCase()
    return responses.filter(row => [names[row.uid], row.uid, row.date, row.today, row.nextTime].join(' ').toLowerCase().includes(term))
  }, [responses, names, search])
  return <section className="changelog-admin notebook-responses-admin">
    <span className="eyebrow"><i /> Admin</span>
    <h2>Notebook responses</h2>
    <p>Daily form submissions from all signed-in users, newest first. Guest responses saved only on their device are not included.</p>
    <label>Search responses<input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search names or answers…" /></label>
    {error && <p role="alert">Could not load responses: {error}</p>}
    {loading ? <p role="status">Loading responses…</p> : <>
      <p role="status">{visible.length} of {responses.length} responses</p>
      <div className="notebook-responses-scroll" tabIndex={0} role="region" aria-label="Notebook responses table">
        <table><caption>Daily notebook responses</caption><thead><tr><th scope="col">Name</th><th scope="col">Submitted</th><th scope="col">What did you do today?</th><th scope="col">What will you work on next session?</th></tr></thead>
          <tbody>{visible.map(row => <tr key={row.id}>
            <th scope="row" title={row.uid}>{names[row.uid] || 'Loading name…'}</th>
            <td>{row.createdAt?.toDate?.().toLocaleString() || row.date || 'Date unavailable'}</td>
            <td>{row.today || '—'}</td><td>{row.nextTime || '—'}</td>
          </tr>)}</tbody>
        </table>
      </div>
      {!visible.length && !error && <p>{responses.length ? 'No responses match your search.' : 'No notebook responses yet.'}</p>}
    </>}
  </section>
}
