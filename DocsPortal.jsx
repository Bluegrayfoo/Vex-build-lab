import { useEffect, useState } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import { auth } from './firebase'
import { hasVisitedDocs } from './docsVisit'
import './Docs.css'
export default function DocsPortal() {
  const [uid, setUid] = useState(auth.currentUser?.uid), [rising, setRising] = useState(false)
  useEffect(() => onAuthStateChanged(auth, user => setUid(user?.uid)), [])
  useEffect(() => {
    if (!rising) return
    const timer = setTimeout(() => { window.location.assign('/docs') }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 520)
    return () => clearTimeout(timer)
  }, [rising])
  return <><a className="docs-portal gallery-tab" href="/docs" onClick={event => {
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault(); setRising(true)
  }}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h7"/></svg><span>Docs</span>{!hasVisitedDocs(globalThis.localStorage, uid) && <b className="gallery-new">NEW</b>}</a>{rising && <div className="docs-ascent" aria-live="polite"><span>↑<br/>Docs</span></div>}</>
}
