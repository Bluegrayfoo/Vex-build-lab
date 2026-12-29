import {registerUpdateGuard} from './releaseSafety.js'
import DocsIcon from './DocsIcon'
import { useEffect, useRef, useState } from 'react'
import { newNotebook, element, validateNotebook } from './notebookModel'
import { documentPath, readDocumentLink } from './docsLinks'
import { newId, copyText } from './browserCompat'
import { deleteNotebook, imageData, listNotebooks, loadNotebook, localKey, localNotebook, saveCloudNotebook } from './notebookStorage'
import { readSavedOrganization } from './organizationRoute'
import { markDocsVisited } from './docsVisit'
import NotebookModelView from './NotebookModelView'
import './Notebook.css'
import './Docs.css'

const block = (kind, text = '') => element(kind === 'table' ? 'table' : 'text', { blockKind: kind, text, ...(kind === 'table' ? { cells: [['Test', 'Result', 'Next change'], ['', '', '']] } : {}) })
function freshDocument(title, template) {
  const deck = newNotebook(title || 'Untitled document', 'portrait')
  deck.id = `doc-${newId()}`
  deck.slides[0].elements = template === 'blank' ? [block('paragraph')] : [block('heading', template === 'test' ? 'Test report' : 'Build log'), block('paragraph', new Date().toLocaleDateString()), ...['Goal', 'What we built', 'Evidence and results', 'Next session'].flatMap(title => [block('heading', title), title === 'Evidence and results' ? block('table') : block('paragraph')])]
  return deck
}
function Editor({ initial, user, classroomId, projects, onBack, onCopy }) {
  const [deck, setDeck] = useState(initial.deck), [status, setStatus] = useState(initial.dirty ? 'Saving…' : 'Saved'), [error, setError] = useState(''), [liveModel, setLiveModel] = useState(''), [projectId, setProjectId] = useState(''), [linkStatus, setLinkStatus] = useState('')
  const latest = useRef(initial.deck), revision = useRef(initial.revision || null), saved = useRef(initial.dirty ? null : initial.deck), queue = useRef(Promise.resolve()), localQueue = useRef(Promise.resolve()), mounted = useRef(true), history = useRef([]), future = useRef([]), lastEdit = useRef(''), upload = useRef()
  const blocks = deck.slides[0].elements
  const commit = (next, key = '') => {
    try { validateNotebook(next) } catch (reason) { setError(reason.message); return }
    if (!key || lastEdit.current !== key) history.current.push(latest.current)
    history.current = history.current.slice(-100); future.current = []; lastEdit.current = key
    latest.current = next; setDeck(next); setStatus('Saving…')
  }
  const change = (id, patch, typing = false) => commit({ ...latest.current, updatedAt: Date.now(), slides: [{ ...latest.current.slides[0], elements: latest.current.slides[0].elements.map(item => item.id === id ? { ...item, ...patch } : item) }] }, typing ? id : '')
  const add = value => commit({ ...latest.current, updatedAt: Date.now(), slides: [{ ...latest.current.slides[0], elements: [...latest.current.slides[0].elements, value] }] })
  const persist = (key, row) => {
    localQueue.current = localQueue.current.catch(() => {}).then(() => localNotebook('put', key, row))
    return localQueue.current
  }
  const flush = () => {
    queue.current = queue.current.catch(() => {}).then(async () => {
      const current = latest.current
      if (saved.current === current) return
      const key = localKey(user.uid, current.id, classroomId)
      try {
        await persist(key, { deck: current, revision: revision.current, dirty: true })
        const nextRevision = await saveCloudNotebook(user.uid, current, revision.current, classroomId)
        revision.current = nextRevision; saved.current = current
        await persist(key, { deck: latest.current, revision: nextRevision, dirty: latest.current !== current })
        if (mounted.current) { setStatus(latest.current === current ? 'Saved to cloud' : 'Saving…'); setError('') }
      } catch (reason) {
        if (mounted.current) { setStatus('Changes pending'); setError(reason.message) }
      }
    })
    return queue.current
  }
  useEffect(()=>registerUpdateGuard(`docs:${user.uid}:${initial.deck.id}`,async()=>{await flush();return saved.current===latest.current}),[user.uid,initial.deck.id])
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; flush() } }, [])
  useEffect(() => {
    // Keep local writes independent of pending cloud requests.
    persist(localKey(user.uid, deck.id, classroomId), { deck: latest.current, revision: revision.current, dirty: saved.current !== latest.current }).catch(reason => { if (mounted.current) setError(`Device save failed: ${reason.message}. Download a backup.`) })
    const timer = setTimeout(flush, 900)
    return () => clearTimeout(timer)
  }, [deck])
  useEffect(() => {
    const retry = setInterval(flush, 30000), online = () => flush(), leaving = event => { if (saved.current !== latest.current) { event.preventDefault(); event.returnValue = '' } }
    window.addEventListener('online', online); window.addEventListener('beforeunload', leaving)
    return () => { clearInterval(retry); window.removeEventListener('online', online); window.removeEventListener('beforeunload', leaving) }
  }, [])
  const undo = redo => {
    const source = redo ? future : history, target = redo ? history : future
    if (!source.current.length) return
    target.current.push(latest.current); const next = source.current.pop(); latest.current = next; lastEdit.current = ''; setDeck(next); setStatus('Saving…')
  }
  const move = (index, direction) => {
    const next = [...blocks], target = index + direction
    if (target < 0 || target >= next.length) return
    ;[next[index], next[target]] = [next[target], next[index]]
    commit({ ...deck, slides: [{ ...deck.slides[0], elements: next }] })
  }
  const insertBuild = () => {
    const project = projects.find(item => `${item.ownerUid || ''}:${item.id}` === projectId)
    const items = (project?.data?.placed || []).filter(item => !item.ghost).map(({ id, model, name, position, rotation, scale, color }) => ({ id, model, name, position, rotation: rotation || [0, 0, 0], scale: scale || .025, color: color || '#ee4b2b' }))
    if (!items.length || items.length > 1000) { setError('Choose a saved build with 1–1,000 parts.'); return }
    try { const value = element('model', { items, label: project.name }); add(value); setLiveModel(value.id) } catch (reason) { setError(reason.message) }
  }
  const download = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(deck)], { type: 'application/json' })), a = document.createElement('a')
    a.href = url; a.download = `${deck.title.replace(/[^a-z0-9 -]/gi, '') || 'Document'}.vdoc`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return <div className="docs-editor" onKeyDown={event => { if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') { event.preventDefault(); undo(event.shiftKey) } }}>
    <header className="docs-editor-heading"><button title="Back to documents" aria-label="Back to documents" onClick={async () => { await flush(); onBack() }}><DocsIcon name="back"/></button><input aria-label="Document title" value={deck.title} maxLength={100} onChange={event => commit({ ...deck, title: event.target.value }, 'title')}/><span role="status">{status}</span><button title="Copy document link" aria-label="Copy document link" onClick={async () => { try { await copyText(new URL(documentPath(deck.id, classroomId, user.uid), location.origin).href); setLinkStatus(classroomId ? 'Link copied · classroom members only' : 'Link copied · only your account has access'); flush() } catch { setLinkStatus('Could not copy. Copy the address from your browser instead.') } }}><DocsIcon name="link"/></button><button title="Download document" aria-label="Download document" onClick={download}><DocsIcon name="download"/></button><button title="Print / Save PDF" aria-label="Print / Save PDF" onClick={() => window.print()}><DocsIcon name="print"/></button></header>
    <div className="docs-tools" aria-label="Document tools"><button title="Undo" aria-label="Undo" onClick={() => undo(false)} disabled={!history.current.length}><DocsIcon name="undo"/></button><button title="Redo" aria-label="Redo" onClick={() => undo(true)} disabled={!future.current.length}><DocsIcon name="redo"/></button>{[['paragraph','Text'],['heading','Heading'],['checklist','Checklist'],['code','Code'],['table','Table']].map(([kind,label]) => <button key={kind} title={`Add ${label.toLowerCase()}`} aria-label={`Add ${label.toLowerCase()}`} onClick={() => add(block(kind))}><DocsIcon name={kind}/></button>)}<button title="Insert photo" aria-label="Insert photo" onClick={() => upload.current.click()}><DocsIcon name="image"/></button><input ref={upload} hidden type="file" accept="image/png,image/jpeg,image/webp" onChange={async event => { const file = event.target.files[0]; event.target.value = ''; if (file) try { add(element('image', { src: await imageData(file), caption: '' })) } catch (reason) { setError(reason.message) } }}/><select aria-label="Saved build" value={projectId} onChange={event => setProjectId(event.target.value)}><option value="">Saved build…</option>{projects.map(project => <option key={`${project.ownerUid || ''}:${project.id}`} value={`${project.ownerUid || ''}:${project.id}`}>{project.name}</option>)}</select><button title="Insert selected 3D build" aria-label="Insert selected 3D build" disabled={!projectId} onClick={insertBuild}><DocsIcon name="model"/></button></div>
    {linkStatus && <div className="docs-link-status" role="status">{linkStatus}<button aria-label="Dismiss link message" title="Dismiss" onClick={() => setLinkStatus('')}>×</button></div>}
    {error && <div className="docs-error" role="alert">{error} <button onClick={flush}>Retry save</button><button onClick={async () => { const copy = { ...latest.current, id: `doc-${newId()}`, title: `${latest.current.title.slice(0, 90)} (copy)` }; await onCopy(copy) }}>Save a copy</button></div>}
    <div className="docs-writing"><article className="docs-paper"><h1 className="docs-print-title">{deck.title || 'Untitled document'}</h1>{blocks.map((item, index) => <section className={`docs-block docs-${item.blockKind || item.type}`} id={`block-${item.id}`} key={item.id}>
      <div className="docs-block-tools"><button title="Move block up" aria-label="Move block up" disabled={!index} onClick={() => move(index, -1)}><DocsIcon name="up"/></button><button title="Move block down" aria-label="Move block down" disabled={index === blocks.length - 1} onClick={() => move(index, 1)}><DocsIcon name="down"/></button><button title="Remove block" aria-label="Remove block" onClick={() => commit({ ...deck, slides: [{ ...deck.slides[0], elements: blocks.filter(value => value.id !== item.id) }] })}><DocsIcon name="remove"/></button>{item.type === 'text' && <><button title="Bold text" aria-label="Bold text" aria-pressed={!!item.bold} onClick={() => change(item.id, { bold: !item.bold })}><DocsIcon name="bold"/></button><button title="Italic text" aria-label="Italic text" aria-pressed={!!item.italic} onClick={() => change(item.id, { italic: !item.italic })}><DocsIcon name="italic"/></button></>}</div>
      {item.type === 'text' && <div className="docs-text-row">{item.blockKind === 'checklist' && <input aria-label="Completed" type="checkbox" checked={!!item.checked} onChange={event => change(item.id, { checked: event.target.checked })}/>}<textarea aria-label={item.blockKind || 'Text'} placeholder={item.blockKind === 'heading' ? 'Section heading' : 'Write here…'} style={{ fontWeight: item.bold ? 700 : undefined, fontStyle: item.italic ? 'italic' : undefined }} value={item.text} rows={Math.max(1, item.text.split('\n').reduce((total, line) => total + Math.max(1, Math.ceil(line.length / 65)), 0))} onChange={event => change(item.id, { text: event.target.value }, true)}/><div className="docs-print-text" style={{ fontWeight: item.bold ? 700 : undefined, fontStyle: item.italic ? 'italic' : undefined }}>{item.text}</div></div>}
      {item.type === 'table' && <><table><tbody>{item.cells.map((row, r) => <tr key={r}>{row.map((cell, c) => <td key={c}><textarea aria-label={`Row ${r + 1}, column ${c + 1}`} value={cell} onChange={event => change(item.id, { cells: item.cells.map((row, ri) => row.map((value, ci) => ri === r && ci === c ? event.target.value : value)) }, true)}/><span className="docs-print-text">{cell}</span></td>)}</tr>)}</tbody></table><div className="docs-table-tools"><button title="Add row" aria-label="Add row" disabled={item.cells.length >= 30} onClick={() => change(item.id, { cells: [...item.cells, item.cells[0].map(() => '')] })}><DocsIcon name="addRow"/></button><button title="Add column" aria-label="Add column" disabled={item.cells[0].length >= 12} onClick={() => change(item.id, { cells: item.cells.map(row => [...row, '']) })}><DocsIcon name="addColumn"/></button><button title="Remove last row" aria-label="Remove last row" disabled={item.cells.length < 2} onClick={() => change(item.id, { cells: item.cells.slice(0, -1) })}><DocsIcon name="removeRow"/></button><button title="Remove last column" aria-label="Remove last column" disabled={item.cells[0].length < 2} onClick={() => change(item.id, { cells: item.cells.map(row => row.slice(0, -1)) })}><DocsIcon name="removeColumn"/></button></div></>}
      {item.type === 'image' && <figure><img src={item.src} alt={item.caption || 'Notebook evidence'}/><input aria-label="Image caption" placeholder="Add a caption…" value={item.caption || ''} onChange={event => change(item.id, { caption: event.target.value }, true)}/><figcaption className="docs-print-text">{item.caption}</figcaption></figure>}
      {item.type === 'model' && <figure>{liveModel === item.id ? <NotebookModelView object={item} onSave={patch => change(item.id, patch)} onClose={() => setLiveModel('')}/> : <button className="docs-model-open" onClick={() => setLiveModel(item.id)}>{item.poster && <img src={item.poster} alt={item.label}/>}Rotate & zoom · {item.label}</button>}<figcaption>{item.label} · Saved build snapshot</figcaption></figure>}
    </section>)}</article></div></div>
}
export default function DocsStudio({ user, username, projects, organizations }) {
  const [scope, setScope] = useState(() => { try { const link = readDocumentLink(location.search); if (link.explicitScope) return link.classroomId } catch { return '' } const requested = readSavedOrganization(localStorage, user.uid); return organizations.some(item => item.id === requested) ? requested : '' }), [entries, setEntries] = useState([]), [initial, setInitial] = useState(null), [search, setSearch] = useState(''), [error, setError] = useState(''), [loading, setLoading] = useState(true), [deleting, setDeleting] = useState(null), [deleteBusy, setDeleteBusy] = useState(false)
  const importInput = useRef(), listGeneration = useRef(0), openGeneration = useRef(0)
  const [routeSearch, setRouteSearch] = useState(location.search)
  const goToDocument = id => { const path = id ? documentPath(id, scope, user.uid) : `/docs?${new URLSearchParams({class: scope})}`; history.pushState(null, '', path); setRouteSearch(location.search); if (!id) setInitial(null) }
  useEffect(() => { const update = () => setRouteSearch(location.search); window.addEventListener('popstate', update); return () => window.removeEventListener('popstate', update) }, [])
  useEffect(() => {
    const generation = ++openGeneration.current
    let link
    try { link = readDocumentLink(routeSearch) } catch (reason) { setInitial(null); setError(reason.message); return }
    if (!link.id) { setInitial(null); if (link.explicitScope) setScope(link.classroomId); return }
    setInitial(null); setScope(link.classroomId); setLoading(true); setError('')
    if (!link.classroomId && link.ownerUid && link.ownerUid !== user.uid) { setError('This is a private document. Sign in with its owner’s account to open it.'); setLoading(false); return }
    loadNotebook(user.uid, link.id, link.classroomId).then(row => {
      if (generation !== openGeneration.current) return
      if (!row?.deck || !row.deck.id.startsWith('doc-')) throw new Error('Document unavailable. It may have been deleted, or you may not have access.')
      setInitial(row)
    }).catch(reason => { if (generation === openGeneration.current) setError(reason.code?.includes('permission') ? 'You do not have access to this document. Classroom links require classroom membership.' : reason.message) }).finally(() => { if (generation === openGeneration.current) setLoading(false) })
    return () => { openGeneration.current++ }
  }, [routeSearch, user.uid])
  useEffect(() => { markDocsVisited(localStorage, user.uid) }, [user.uid])
  const refresh = async () => { const generation = ++listGeneration.current; setLoading(true); setEntries([]); try { const result = await listNotebooks(user.uid, scope); if (generation !== listGeneration.current) return; setEntries(result.entries.filter(item => item.id.startsWith('doc-'))); if (!new URLSearchParams(location.search).get('id')) setError(result.error || '') } catch (reason) { if (generation === listGeneration.current) setError(reason.message) } finally { if (generation === listGeneration.current) setLoading(false) } }
  useEffect(() => { refresh() }, [scope, user.uid])
  const create = async deck => { try { validateNotebook(deck); const row = { deck, revision: null, dirty: true }; await localNotebook('put', localKey(user.uid, deck.id, scope), row); goToDocument(deck.id) } catch (reason) { setError(reason.message) } }
  return <main className={`docs-sky${initial ? ' docs-editing' : ''}`} >{!initial && <header className="docs-heading"><a href="/">↓ Build Lab</a><strong>Docs</strong><span>{username}</span>{!initial && <select aria-label="Document location" value={scope} onChange={event => { const value = event.target.value; setScope(value); history.pushState(null, '', `/docs?${new URLSearchParams({class:value})}`); setRouteSearch(location.search) }}><option value="">My documents</option>{organizations.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}</select>}</header>}{initial ? <Editor key={initial.deck.id} initial={initial} user={user} classroomId={scope} projects={projects} onCopy={create} onBack={() => { goToDocument(''); refresh() }}/> : <div className="docs-library"><div className="docs-library-actions"><button onClick={() => create(freshDocument('Untitled document', 'blank'))}>＋ New document</button><button onClick={() => create(freshDocument('Build log', 'log'))}>Build log</button><button onClick={() => create(freshDocument('Test report', 'test'))}>Test report</button><button onClick={() => importInput.current.click()}>Import</button><input hidden ref={importInput} type="file" accept=".vdoc,application/json" onChange={async event => { const file = event.target.files[0]; event.target.value = ''; if (!file) return; try { if (file.size > 24 * 1024 * 1024) throw new Error('Documents must be under 24 MB.'); const deck = validateNotebook(JSON.parse(await file.text())); if (!deck.id.startsWith('doc-') || deck.slides.length !== 1) throw new Error('Choose an exported Docs document.'); await create({ ...deck, id: `doc-${newId()}` }) } catch (reason) { setError(reason.message) } }}/><input aria-label="Search documents" placeholder="Search documents…" value={search} onChange={event => setSearch(event.target.value)}/></div>{error && <p className="docs-error" role="alert">{error}</p>}{loading && <p role="status">Opening your documents…</p>}<div className="docs-cards">{entries.filter(item => item.title.toLowerCase().includes(search.toLowerCase())).map(item => <article className="docs-card" key={item.id}><button className="docs-card-open" onClick={() => goToDocument(item.id)}><span className="docs-card-page" aria-hidden="true">▤</span><strong>{item.title}</strong><small>{item.local ? 'Saved on this device' : 'Saved in cloud'}</small></button><button className="docs-card-delete" title={`Delete ${item.title}`} aria-label={`Delete ${item.title}`} onClick={() => setDeleting(item)}><DocsIcon name="remove"/></button></article>)}</div>{!loading && !entries.length && <p className="docs-empty">Start with a blank document, a build log, or a test report.</p>}</div>}{deleting && <div className="nb-modal-backdrop"><section className="nb-dialog docs-delete-dialog" role="dialog" aria-modal="true" aria-labelledby="docs-delete-title"><h2 id="docs-delete-title">Delete “{deleting.title}”?</h2><p>{scope ? 'This removes the document from your classroom library for everyone.' : 'This removes the document from your library on all your devices.'}</p><footer><button autoFocus disabled={deleteBusy} onClick={() => setDeleting(null)}>Cancel</button><button disabled={deleteBusy} onClick={async () => { setDeleteBusy(true); try { await deleteNotebook(user.uid, deleting.id, scope); setDeleting(null); await refresh() } catch (reason) { setError(reason.message); setDeleting(null) } finally { setDeleteBusy(false) } }}>{deleteBusy ? 'Deleting…' : 'Delete document'}</button></footer></section></div>}</main>
}
