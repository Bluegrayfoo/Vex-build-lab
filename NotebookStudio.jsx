import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { newId } from './browserCompat'
import { blankSlide, clampBox, cleanedEntry, clone, duplicateSlide, element, entrySlides, moveItem, newNotebook, pageSize, syncNotebookContents, validateNotebook } from './notebookModel'
import { downloadNotebook, imageData, listNotebooks, loadNotebook, localKey, localNotebook, saveCloudNotebook } from './notebookStorage'
import { EntryWizard } from './NotebookEntryForm'
import './Notebook.css'
import { ObjectContent, StaticSlide } from './NotebookPage'

function useScale(width, zoom = 1) {
  const ref = useRef(), [scale, setScale] = useState(.6)
  useEffect(() => {
    const node = ref.current
    if (!node) return
    const observer = new ResizeObserver(entries => setScale(Math.min(1, Math.max(.12, (entries[0].contentRect.width - 48) / width)) * zoom))
    observer.observe(node)
    return () => observer.disconnect()
  }, [width, zoom])
  return [ref, scale]
}
function Thumbnail({ slide, deck }) {
  const [width, height] = pageSize(deck), scale = 128 / width
  return <div className="nb-thumbnail" style={{ width: 128, height: height * scale }}><div style={{ transform: `scale(${scale})`, transformOrigin: 'top left' }}><StaticSlide slide={slide} deck={deck} miniature /></div></div>
}
function Presentation({ deck, start, onClose }) {
  const [index, setIndex] = useState(start), [width, height] = pageSize(deck), [ref, scale] = useScale(width)
  useEffect(() => {
    const key = e => { if (e.key === 'Escape') onClose(); if (['ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); setIndex(i => Math.min(deck.slides.length - 1, i + 1)) }; if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); setIndex(i => Math.max(0, i - 1)) } }
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key)
  }, [deck.slides.length, onClose])
  return createPortal(<div className="nb-presentation" role="dialog" aria-modal="true" aria-label="Notebook presentation"><header><strong>{deck.title}</strong><span>{index + 1} / {deck.slides.length}</span><button autoFocus onClick={onClose}>Exit presentation · Esc</button></header><div className="nb-present-stage" ref={ref}><div style={{ width: width * scale, height: height * scale }}><div style={{ transform: `scale(${scale})`, transformOrigin: 'top left' }}><StaticSlide key={deck.slides[index].id} slide={deck.slides[index]} deck={deck} interactive /></div></div></div><footer><button disabled={!index} onClick={() => setIndex(i => i - 1)}>← Previous</button><span>{deck.slides[index].title}</span><button disabled={index === deck.slides.length - 1} onClick={() => setIndex(i => i + 1)}>Next →</button></footer></div>, document.body)
}
function TableDialog({ onAdd, onClose }) {
  const [rows, setRows] = useState(4), [columns, setColumns] = useState(3)
  return <div className="nb-modal-backdrop"><form className="nb-dialog" onSubmit={e => { e.preventDefault(); onAdd(Array.from({ length: rows }, (_, r) => Array.from({ length: columns }, (_, c) => r === 0 ? `Column ${c + 1}` : ''))) }}><h2>Insert table</h2><p>All cells are editable. You can add or remove rows and columns later.</p><label>Rows<input type="number" min={1} max={30} required value={rows} onChange={e => setRows(Number(e.target.value))} /></label><label>Columns<input type="number" min={1} max={12} required value={columns} onChange={e => setColumns(Number(e.target.value))} /></label><footer><button type="button" onClick={onClose}>Cancel</button><button className="nb-primary">Insert table</button></footer></form></div>
}
function BuildDialog({ projects, onAdd, onClose }) {
  const [selected, setSelected] = useState(''), [step, setStep] = useState('all'), [error, setError] = useState('')
  const project = projects.find(p => `${p.ownerUid || ''}:${p.id}` === selected)
  const insert = () => {
    if (!project) return
    const steps = project.data?.steps || []
    const allowed = step === 'all' ? null : new Set(steps.slice(0, Number(step) + 1).map(s => s.id))
    const items = (project.data?.placed || []).filter(item => !item.ghost && (!allowed || !item.stepId || allowed.has(item.stepId))).map(({ id, model, name, position, rotation, scale, color }) => ({ id, model, name, position, rotation: rotation || [0, 0, 0], scale: scale ?? .025, color: color || '#7291b9' }))
    if (!items.length) { setError('There are no saved parts at this build step. Save your project in the workspace first.'); return }
    if (items.length > 1000) { setError('Choose a build step with up to 1,000 parts.'); return }
    onAdd({ items: clone(items), label: `${project.name}${step === 'all' ? '' : ` · ${steps[Number(step)]?.name}`}`, capturedAt: new Date().toISOString(), sourceProjectId: project.id })
  }
  return <div className="nb-modal-backdrop"><section className="nb-dialog"><h2>Insert a 3D build</h2><p>Insert a snapshot of a saved project. Readers can rotate and zoom it. Later project edits won’t change this entry.</p><label>Saved project<select value={selected} onChange={e => { setSelected(e.target.value); setStep('all') }}><option value="">Choose a project…</option>{projects.map(p => <option key={`${p.ownerUid || ''}:${p.id}`} value={`${p.ownerUid || ''}:${p.id}`}>{p.name}{p.shared ? ' (shared)' : ''}</option>)}</select></label>{project && <label>Build through step<select value={step} onChange={e => setStep(e.target.value)}><option value="all">Complete build</option>{(project.data?.steps || []).map((s, i) => <option key={s.id} value={i}>{i + 1}. {s.name}</option>)}</select></label>}{!projects.length && <p>Create and save a build project first, then return here.</p>}{error && <p role="alert">{error}</p>}<footer><button onClick={onClose}>Cancel</button><button className="nb-primary" disabled={!project} onClick={insert}>Insert 3D view</button></footer></section></div>
}
function Inspector({ selected, change, remove, duplicate, arrange, slide, updateSlide, width, height }) {
  if (!selected) return <aside className="nb-inspector"><span className="nb-eyebrow">PAGE</span><label>Page title<input value={slide.title} maxLength={100} onChange={e => updateSlide({ title: e.target.value })} /></label><label>Page background<input type="color" value={slide.background} onChange={e => updateSlide({ background: e.target.value })} /></label><p>Select an object to edit its style and position. Drag its Move handle to reposition it.</p><label>Speaker / planning notes<textarea rows={8} value={slide.notes || ''} onChange={e => updateSlide({ notes: e.target.value })} /></label><small>Notes are not printed on the page.</small></aside>
  const number = (name, label, min, max) => <label>{label}<input type="number" value={Math.round(selected[name])} min={min} max={max} onChange={e => { const value = Number(e.target.value); if (Number.isFinite(value)) change(clampBox({ ...selected, [name]: value }, width, height)) }} /></label>
  const text = ['text', 'table'].includes(selected.type)
  return <aside className="nb-inspector"><span className="nb-eyebrow">{selected.type.toUpperCase()}</span><div className="nb-geometry-fields">{number('x', 'X', 0, width)}{number('y', 'Y', 0, height)}{number('w', 'Width', 40, width)}{number('h', 'Height', 32, height)}</div>{text && <><label>Font size<input type="number" min={10} max={100} value={selected.fontSize} onChange={e => change({ fontSize: Math.min(100, Math.max(10, Number(e.target.value))) })} /></label><div className="nb-button-row"><button aria-pressed={!!selected.bold} onClick={() => change({ bold: !selected.bold })}><b>B</b></button><button aria-pressed={!!selected.italic} onClick={() => change({ italic: !selected.italic })}><i>I</i></button></div><label>Alignment<select value={selected.align} onChange={e => change({ align: e.target.value })}><option value="left">Left</option><option value="center">Center</option><option value="right">Right</option></select></label></>}{(text || selected.type === 'shape') && <><label>{selected.type === 'shape' ? 'Border color' : 'Text color'}<input type="color" value={selected.color} onChange={e => change({ color: e.target.value })} /></label><label>Background<input type="color" value={selected.background === 'transparent' ? '#ffffff' : selected.background} onChange={e => change({ background: e.target.value })} /></label><button onClick={() => change({ background: 'transparent' })}>Clear background</button></>}{selected.type === 'image' && <><label>Image description<input value={selected.alt || ''} onChange={e => change({ alt: e.target.value })} /></label><label>Image fit<select value={selected.fit || 'contain'} onChange={e => change({ fit: e.target.value })}><option value="contain">Show whole image</option><option value="cover">Fill and crop</option></select></label></>}{selected.type === 'model' && <p>Choose Explore 3D, orbit and zoom, then Save this view to keep the camera angle and a printable image.</p>}{selected.type === 'table' && <div className="nb-table-actions"><button disabled={selected.cells.length >= 30} onClick={() => change({ cells: [...selected.cells, selected.cells[0].map(() => '')] })}>+ Row</button><button disabled={selected.cells[0].length >= 12} onClick={() => change({ cells: selected.cells.map(row => [...row, '']) })}>+ Column</button><button disabled={selected.cells.length <= 1} onClick={() => change({ cells: selected.cells.slice(0, -1) })}>− Last row</button><button disabled={selected.cells[0].length <= 1} onClick={() => change({ cells: selected.cells.map(row => row.slice(0, -1)) })}>− Last column</button></div>}<hr /><div className="nb-button-row"><button onClick={() => arrange(-1)}>Send back</button><button onClick={() => arrange(1)}>Bring front</button></div><button onClick={duplicate}>Duplicate object</button><button className="nb-danger" onClick={remove}>Delete object</button><small>Arrow keys nudge selected objects. Shift + arrow moves 10 px.</small></aside>
}

export function NotebookEditor({ initial, user, projects, onBack, classroomId = '' }) {
  const [deck, setDeck] = useState(()=>syncNotebookContents(initial.deck)), deckRef = useRef(deck), [active, setActive] = useState(initial.deck.slides[0].id), [selectedId, setSelectedId] = useState(''), [live, setLive] = useState(''), [modal, setModal] = useState(''), [presenting, setPresenting] = useState(false), [zoom, setZoom] = useState(1), [error, setError] = useState(initial.cloudError || ''), [status, setStatus] = useState('Saved on this device'), [cloudBusy, setCloudBusy] = useState(false), [historyVersion, setHistoryVersion] = useState(0), [overflow, setOverflow] = useState(false)
  const revision = useRef(initial.revision || null), cloudDeck = useRef(initial.dirty ? null : initial.deck), queue = useRef(Promise.resolve()), history = useRef({ past: [], future: [], lastKey: '', lastTime: 0 }), imageInput = useRef(), gesture = useRef(), mounted = useRef(true)
  const [width, height] = pageSize(deck), [stageRef, scale] = useScale(width, zoom)
  const slide = deck.slides.find(s => s.id === active) || deck.slides[0], selected = slide.elements.find(e => e.id === selectedId)
  deckRef.current = deck
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  useEffect(() => {
    setStatus('Saving on device…')
    queue.current = queue.current.catch(() => {}).then(() => localNotebook('put', localKey(user.uid, deck.id, classroomId), { deck, revision: revision.current, dirty: cloudDeck.current !== deck })).then(() => { if (mounted.current && deckRef.current === deck) setStatus(cloudDeck.current === deck ? 'Saved to cloud and this device' : 'Saved on this device · cloud save pending') }).catch(reason => { if (mounted.current) { setStatus('Local save failed — download a backup'); setError(reason.message) } })
  }, [deck, user.uid, classroomId])
  useEffect(() => { setSelectedId(''); setLive('') }, [active])
  const record = (before, key = '') => {
    const h = history.current, now = Date.now()
    if (!key || h.lastKey !== key || now - h.lastTime > 700) { h.past = [...h.past.slice(-29), before] }
    h.future = []; h.lastKey = key; h.lastTime = now; setHistoryVersion(v => v + 1)
  }
  const commit = (fn, key = '') => { const before = deckRef.current, next = fn(before); if (next === before) return; record(before, key); const updated = syncNotebookContents({ ...next, updatedAt: Date.now() }); if(updated.slides.length>500){setError('This notebook would exceed 500 pages, including the contents. Split it into another notebook.');return} deckRef.current = updated; setDeck(updated) }
  const updateSlide = (patch, key = '') => !slide.generated && commit(d => ({ ...d, slides: d.slides.map(s => s.id === slide.id ? { ...s, ...patch } : s) }), key)
  const change = (patch, id = selectedId) => commit(d => ({ ...d, slides: d.slides.map(s => s.id === slide.id ? { ...s, elements: s.elements.map(e => e.id === id ? { ...e, ...patch } : e) } : s) }), `${id}:${Object.keys(patch).join(',')}`)
  const addObject = object => { updateSlide({ elements: [...slide.elements, object] }); setSelectedId(object.id); return object.id }
  const remove = () => { if (selected) updateSlide({ elements: slide.elements.filter(e => e.id !== selected.id) }); setSelectedId(''); setLive('') }
  const duplicate = () => { if (selected) addObject({ ...clone(selected), id: newId(), ...clampBox({ ...selected, x: selected.x + 20, y: selected.y + 20 }, width, height) }) }
  const arrange = direction => { const i = slide.elements.findIndex(e => e.id === selectedId); updateSlide({ elements: moveItem(slide.elements, i, direction < 0 ? 0 : slide.elements.length - 1) }) }
  const undo = direction => {
    const h = history.current, from = direction < 0 ? h.past : h.future, to = direction < 0 ? h.future : h.past
    if (!from.length) return
    to.push(deckRef.current); const next = syncNotebookContents({ ...from.pop(), updatedAt: Date.now() }); deckRef.current = next; setDeck(next); h.lastKey = ''; setSelectedId(''); setLive(''); setHistoryVersion(v => v + 1)
  }
  useEffect(() => {
    if (modal || presenting) return
    const key = e => {
      if (e.target.closest('input,textarea,select,[contenteditable="true"]')) return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(e.shiftKey ? 1 : -1); return }
      if (e.key === 'Escape') { setSelectedId(''); setLive(''); return }
      if ((e.key === 'Delete' || e.key === 'Backspace') && selected) { e.preventDefault(); remove(); return }
      if (selected && !live && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
        e.preventDefault(); const n = e.shiftKey ? 10 : 1
        change(clampBox({ ...selected, x: selected.x + (e.key === 'ArrowLeft' ? -n : e.key === 'ArrowRight' ? n : 0), y: selected.y + (e.key === 'ArrowUp' ? -n : e.key === 'ArrowDown' ? n : 0) }, width, height))
      }
    }
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key)
  })
  const startGesture = (event, object, resize = false) => {
    event.preventDefault(); event.stopPropagation(); event.currentTarget.setPointerCapture(event.pointerId); setSelectedId(object.id)
    gesture.current = { x: event.clientX, y: event.clientY, object, before: deckRef.current, resize }
  }
  const drag = event => {
    const g = gesture.current; if (!g) return
    const dx = (event.clientX - g.x) / scale, dy = (event.clientY - g.y) / scale
    const box = clampBox({ ...g.object, ...(g.resize ? { w: g.object.w + dx, h: g.object.h + dy } : { x: g.object.x + dx, y: g.object.y + dy }) }, width, height)
    const next = { ...g.before, updatedAt: Date.now(), slides: g.before.slides.map(s => s.id === slide.id ? { ...s, elements: s.elements.map(e => e.id === g.object.id ? { ...e, ...box } : e) } : s) }
    deckRef.current = next; setDeck(next)
  }
  const endGesture = () => { if (gesture.current) { if (deckRef.current !== gesture.current.before) record(gesture.current.before); gesture.current = null } }
  const addPage = (kind = 'blank') => {
    const next = kind === 'copy' ? duplicateSlide(slide) : blankSlide(`Page ${deck.slides.length + 1}`)
    const index = deck.slides.indexOf(slide)
    commit(d => ({ ...d, slides: [...d.slides.slice(0, index + 1), next, ...d.slides.slice(index + 1)] })); setActive(next.id)
  }
  const cloudPending = useRef(null), saveRef = useRef(null), autosaveTimer = useRef(null), cloudConflict = useRef(false)
  const save = () => {
    if (cloudPending.current) return cloudPending.current
    if (cloudDeck.current === deckRef.current || cloudConflict.current) return Promise.resolve()
    const snapshot = deckRef.current
    if (mounted.current) { setCloudBusy(true); setStatus('Saving to cloud…'); setError('') }
    cloudPending.current = (async () => {
      try {
        await queue.current.catch(() => {})
        const nextRevision = await saveCloudNotebook(user.uid, snapshot, revision.current, classroomId)
        revision.current = nextRevision; cloudDeck.current = snapshot
        const latest = deckRef.current
        queue.current = queue.current.catch(() => {}).then(() => localNotebook('put', localKey(user.uid, latest.id, classroomId), { deck: latest, revision: nextRevision, dirty: latest !== snapshot }))
        await queue.current
        if (mounted.current) setStatus(latest === snapshot ? 'Saved to cloud and this device' : 'Saving newer edits…')
      } catch (reason) {
        cloudConflict.current = reason.code === 'notebook/conflict'
        if (mounted.current) { setError(reason.message); setStatus(cloudConflict.current ? 'Cloud conflict · local draft retained' : 'Cloud unavailable · saved locally · will retry') }
      } finally {
        cloudPending.current = null
        if (mounted.current) {
          setCloudBusy(false)
          if (cloudDeck.current === snapshot && deckRef.current !== snapshot) {
            clearTimeout(autosaveTimer.current)
            autosaveTimer.current = setTimeout(() => saveRef.current(), 900)
          }
        }
      }
    })()
    return cloudPending.current
  }
  saveRef.current = save
  useEffect(() => {
    clearTimeout(autosaveTimer.current)
    autosaveTimer.current = setTimeout(() => saveRef.current(), 900)
    return () => clearTimeout(autosaveTimer.current)
  }, [deck])
  useEffect(() => {
    const flush = () => saveRef.current()
    const visibility = () => { if (document.visibilityState === 'hidden') flush() }
    window.addEventListener('online', flush)
    document.addEventListener('visibilitychange', visibility)
    const retry = setInterval(flush, 30000)
    return () => { clearInterval(retry); window.removeEventListener('online', flush); document.removeEventListener('visibilitychange', visibility); flush() }
  }, [])
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const objects = stageRef.current?.querySelectorAll('.nb-object') || []
      setOverflow([...objects].some(node => [...node.querySelectorAll('.nb-text-content, .nb-table-content, .nb-table-content textarea')].some(content => content.scrollHeight > content.clientHeight + 3 || content.getBoundingClientRect().height > node.getBoundingClientRect().height + 3)))
    })
    return () => cancelAnimationFrame(frame)
  }, [deck, active, selectedId, scale, stageRef])
  const saveCopy = async () => {
    try {
      const copy = { ...clone(deck), id: newId(), title: `${deck.title.slice(0, 92)} (copy)`, updatedAt: Date.now() }
      await localNotebook('put', localKey(user.uid, copy.id, classroomId), { deck: copy, revision: null, dirty: true })
      const nextRevision = await saveCloudNotebook(user.uid, copy, null, classroomId)
      await localNotebook('put', localKey(user.uid, copy.id, classroomId), { deck: copy, revision: nextRevision, dirty: false })
      setError(''); setStatus('Copy saved to cloud and this device. Open it from your notebooks.')
    } catch (reason) { setError(reason.message) }
  }
  const insertImages = async files => {
    try {
      const images = await Promise.all(Array.from(files).map(async file => element('image', { src: await imageData(file), alt: file.name, x: 70, y: 150, w: Math.min(540, width - 140), h: Math.min(420, height - 220), fit: 'contain' })))
      commit(d => ({ ...d, slides: d.slides.map(s => s.id === slide.id ? { ...s, elements: [...s.elements, ...images] } : s) })); setSelectedId(images.at(-1)?.id || '')
    } catch (reason) { setError(reason.message) }
  }
  const [pdfBusy,setPdfBusy]=useState(false)
  const exportPdf=async()=>{
    if(deck.slides.some(s=>s.elements.some(e=>e.type==='model'&&!e.poster))){setError('Save a view for each 3D object before exporting: Explore 3D → Save this view.');return}
    setPdfBusy(true);setError('')
    try{const {exportNotebookPdf}=await import('./notebookPdf');await exportNotebookPdf(deck,document.querySelector('.nb-print-pages'))}catch(e){setError(`PDF export failed: ${e.message}`)}finally{setPdfBusy(false)}
  }
  const print = () => {
    if (deck.slides.some(s => s.elements.some(e => e.type === 'model' && !e.poster))) { setError('Save a view for each 3D object before printing: Explore 3D → Save this view.'); return }
    window.print()
  }
  return <section className="nb-editor" data-history-version={historyVersion}><header className="nb-editor-header"><button disabled={cloudBusy} onClick={async () => { await queue.current.catch(() => {}); await save(); onBack() }}>← Notebooks</button><input className="nb-deck-title" aria-label="Notebook title" value={deck.title} maxLength={100} onChange={e => commit(d => ({ ...d, title: e.target.value }), 'deck-title')} /><span role="status">{status}</span></header><div className="nb-toolbar" aria-label="Notebook tools"><div><button disabled={!history.current.past.length} onClick={() => undo(-1)}>↶ Undo</button><button disabled={!history.current.future.length} onClick={() => undo(1)}>↷ Redo</button></div><div><button onClick={() => addPage()}>+ Page</button><button aria-pressed={!!deck.autoContents} onClick={()=>{commit(d=>({...d,autoContents:!d.autoContents}));setSelectedId('')}}>{deck.autoContents?'Remove table of contents':'Add table of contents'}</button><button onClick={() => setModal('entry')}>+ Guided entry</button><button onClick={() => addObject(element('text', { text: 'Type your text here', w: Math.min(480, width - 120), h: 150 }))}>Text</button><button onClick={() => setModal('table')}>Table</button><button onClick={() => imageInput.current.click()}>Image</button><button onClick={() => addObject(element('shape', { background: '#dce5fa' }))}>Shape</button><button onClick={() => setModal('build')}>3D build</button></div><div><button onClick={() => setPresenting(true)}>▷ Present</button><button onClick={print}>Print</button><button disabled={pdfBusy} onClick={exportPdf}>{pdfBusy?'Exporting PDF…':'Export PDF'}</button><button onClick={() => downloadNotebook(deck)}>Download</button><button onClick={saveCopy}>Save a copy</button></div></div><input ref={imageInput} type="file" hidden multiple accept="image/png,image/jpeg,image/webp" onChange={e => { insertImages(e.target.files); e.target.value = '' }} />{error && <div className="nb-error" role="alert">{error}<button aria-label="Dismiss error" onClick={() => setError('')}>×</button></div>}<div className="nb-editor-body"><aside className="nb-filmstrip" aria-label="Notebook pages">{deck.slides.map((s, index) => <button className={slide.id === s.id ? 'active' : ''} key={s.id} onClick={() => setActive(s.id)}><small>{index + 1}</small><Thumbnail slide={s} deck={deck} /><span>{s.title}</span></button>)}</aside><main className="nb-work-area"><div className="nb-page-bar"><span>Page {deck.slides.indexOf(slide) + 1} of {deck.slides.length}</span><button disabled={!!slide.generated} onClick={() => addPage('copy')}>Duplicate page</button><button disabled={!!slide.generated||deck.slides.filter(s=>!s.generated).length === 1} onClick={() => { const i = deck.slides.indexOf(slide); commit(d => ({ ...d, slides: d.slides.filter(s => s.id !== slide.id) })); setActive(deck.slides[Math.max(0, i - 1)].id) }}>Delete page</button><button aria-label="Move page earlier" disabled={!!slide.generated||deck.slides.indexOf(slide) === 0} onClick={() => commit(d => ({ ...d, slides: moveItem(d.slides, d.slides.indexOf(slide), d.slides.indexOf(slide) - 1) }))}>↑</button><button aria-label="Move page later" disabled={!!slide.generated||deck.slides.indexOf(slide) === deck.slides.length - 1} onClick={() => commit(d => ({ ...d, slides: moveItem(d.slides, d.slides.indexOf(slide), d.slides.indexOf(slide) + 1) }))}>↓</button><select aria-label="Canvas zoom" value={zoom} onChange={e => setZoom(Number(e.target.value))}><option value={.75}>75% fit</option><option value={1}>Fit width</option><option value={1.5}>150% fit</option><option value={2}>200% fit</option></select></div><div className="nb-stage" ref={stageRef} onPointerDown={e => { if (e.target === e.currentTarget) { setSelectedId(''); setLive('') } }}><div className="nb-page-holder" style={{ width: width * scale, height: height * scale }}><div className="nb-page" style={{ width, height, transform: `scale(${scale})`, transformOrigin: 'top left', background: slide.background }} onPointerDown={e => { if (e.target === e.currentTarget) { setSelectedId(''); setLive('') } }}>{slide.elements.map(e => <div key={e.id} className={`nb-object ${selectedId === e.id ? 'selected' : ''}`} style={{ left: e.x, top: e.y, width: e.w, height: e.h }} onPointerDown={event => { event.stopPropagation(); if(slide.generated){if(e.targetSlideId)setActive(e.targetSlideId);return} setSelectedId(e.id) }}><ObjectContent object={e} editing={!slide.generated&&selectedId === e.id} onChange={patch => change(patch, e.id)} live={live === e.id} onLive={() => { setSelectedId(e.id); setLive(e.id) }} onClose={() => setLive('')} />{selectedId === e.id && <><button className="nb-move-handle" style={e.y < 30 ? { transform: 'none' } : undefined} aria-label="Move object" onPointerDown={event => startGesture(event, e)} onPointerMove={drag} onPointerUp={endGesture} onPointerCancel={endGesture}>✥ Move</button><button className="nb-resize-handle" aria-label="Resize object" onPointerDown={event => startGesture(event, e, true)} onPointerMove={drag} onPointerUp={endGesture} onPointerCancel={endGesture}>↘</button></>}</div>)}</div></div></div><div className="nb-canvas-status">{slide.generated&&<strong>Contents update automatically when pages are renamed, added, removed, or reordered. Click an entry to open its page. </strong>}{overflow && <strong className="nb-overflow-warning">Some text does not fit. Enlarge the box or move content to another page. </strong>}Drag Move to reposition · bottom-right handle to resize · Esc clears selection</div></main><Inspector selected={slide.generated?null:selected} change={change} remove={remove} duplicate={duplicate} arrange={arrange} slide={slide} updateSlide={updateSlide} width={width} height={height} /></div>{modal === 'table' && <TableDialog onClose={() => setModal('')} onAdd={cells => { addObject(element('table', { cells, w: width - 120, h: Math.min(height - 200, Math.max(160, cells.length * 56)), fontSize: 18 })); setModal('') }} />}{modal === 'build' && <BuildDialog projects={projects} onClose={() => setModal('')} onAdd={build => { const id = addObject(element('model', { ...build, w: width - 120, h: Math.min(480, height - 220) })); setLive(id); setModal('') }} />}{modal === 'entry' && <div className="nb-modal-backdrop nb-entry-modal"><EntryWizard format={deck.format} username={user.displayName || ''} draftKey={`guided-entry:${user.uid}:${deck.id}`} onCancel={() => setModal('')} onComplete={async entry => { const slides = entrySlides(cleanedEntry(entry), deck.format); commit(d => ({ ...d, slides: [...d.slides, ...slides] })); setActive(slides[0].id); setModal(''); await localNotebook('delete', `guided-entry:${user.uid}:${deck.id}`) }} /></div>}{presenting && <Presentation deck={deck} start={deck.slides.indexOf(slide)} onClose={() => setPresenting(false)} />}{createPortal(<div className="nb-print-pages"><style>{`@media print { @page { size: ${width}px ${height}px; margin: 0; } }`}</style>{deck.slides.map((s, i) => <div className="nb-print-sheet" key={s.id}><StaticSlide slide={s} deck={deck} /><span className="nb-print-number">{i + 1}</span></div>)}</div>, document.body)}</section>
}

export default function NotebookStudio({ user, projects = [], username = '', classroomId = '', embedded = false }) {
  const [entries, setEntries] = useState([]), [drafts, setDrafts] = useState([]), [initial, setInitial] = useState(null), [error, setError] = useState(''), [loading, setLoading] = useState(true), [name, setName] = useState(''), [format, setFormat] = useState('portrait'), [entryForm, setEntryForm] = useState(false)
  const file = useRef()
  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const result = await listNotebooks(user.uid, classroomId); setEntries(result.entries.filter(entry => !entry.id.startsWith('doc-'))); setError(result.error ? `Cloud unavailable. Local notebooks are still available. ${result.error}` : '')
      const rows = await localNotebook('list'); setDrafts(rows.filter(row => row.key.startsWith('notebook:guest:')))
    } catch (reason) { setError(reason.message) } finally { setLoading(false) }
  }, [user.uid, classroomId])
  useEffect(() => { refresh() }, [refresh])
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('draft')
    if (!id || !/^[a-zA-Z0-9-]{1,64}$/.test(id)) return
    let live = true
    ;(async () => {
      try {
        let row = await loadNotebook(user.uid, id, classroomId)
        if (!row) {
          row = await localNotebook('get', localKey(null, id))
          if (row?.deck) { row = { deck: row.deck, revision: null, dirty: true }; await localNotebook('put', localKey(user.uid, id, classroomId), row) }
        }
        if (live && row?.deck) setInitial(row)
      } catch (reason) { if (live) setError(reason.message) }
    })()
    return () => { live = false }
  }, [user.uid, classroomId])
  const open = async id => {
    setLoading(true); setError('')
    try { const row = await loadNotebook(user.uid, id, classroomId); if (!row?.deck) throw new Error('Notebook not found.'); setInitial(row) } catch (reason) { setError(reason.message) } finally { setLoading(false) }
  }
  const create = async deck => {
    validateNotebook(deck)
    const row = { deck, revision: null, dirty: true }
    await localNotebook('put', localKey(user.uid, deck.id, classroomId), row)
    setInitial(row)
  }
  const importFile = async file => {
    if (!file) return
    try { if (file.size > 24 * 1024 * 1024) throw new Error('Notebook files must be under 24 MB.'); const deck = validateNotebook(JSON.parse(await file.text())); await create({ ...deck, id: newId(), title: `${deck.title.slice(0, 89)} (imported)`, updatedAt: Date.now() }) } catch (reason) { setError(reason.message) }
  }
  if (initial) return <NotebookEditor classroomId={classroomId} key={initial.deck.id} initial={initial} user={{ ...user, displayName: username }} projects={projects} onBack={() => { setInitial(null); const url = new URL(window.location.href); url.searchParams.delete('draft'); window.history.replaceState(null, '', url); refresh() }} />
  if (entryForm) return <EntryWizard username={username} draftKey={`guided-entry:${user.uid}${classroomId?`:classroom:${classroomId}`:''}`} onCancel={() => setEntryForm(false)} onComplete={async entry => { const deck = newNotebook(entry.title); deck.slides = entrySlides(cleanedEntry(entry)); await create(deck); setEntryForm(false) }} />
  return <section className="nb-library"><div className="nb-library-heading"><div>{embedded ? <h2>Class notebooks</h2> : <><span className="nb-eyebrow">BUILD LAB / NOTEBOOK</span><h1>Ideas, evidence, progress.</h1><p>Build your engineering story with editable pages, tables, photos, and interactive 3D views.</p></>}</div><a href="/form/notebook" target="_blank" rel="noreferrer">Guided entry form ↗</a></div><form className="nb-create" onSubmit={async e => { e.preventDefault(); try { await create(newNotebook(name.trim() || 'Engineering notebook', format)) } catch (reason) { setError(reason.message) } }}><label>Notebook name<input value={name} maxLength={100} onChange={e => setName(e.target.value)} placeholder="2026–27 Engineering notebook" /></label><label>Page format<select value={format} onChange={e => setFormat(e.target.value)}><option value="portrait">Portrait notebook · Letter</option><option value="widescreen">Widescreen slides · 16:9</option></select></label><button className="nb-primary">+ Create notebook</button><button type="button" onClick={() => setEntryForm(true)}>Start with an entry</button></form><div className="nb-library-tools"><h2>Your notebooks</h2><button onClick={refresh} disabled={loading}>Refresh</button><button onClick={() => file.current.click()}>Import .vnb</button><input hidden ref={file} type="file" accept=".vnb,application/json" onChange={e => { importFile(e.target.files[0]); e.target.value = '' }} /></div>{error && <p className="nb-error" role="alert">{error}</p>}{loading && <p role="status">Loading notebooks…</p>}<div className="nb-notebook-grid">{entries.map(entry => <button key={entry.id} disabled={loading} onClick={() => open(entry.id)}><span className="nb-book-icon">▤</span><strong>{entry.title}</strong><small>{entry.pages} pages · {entry.local ? 'On this device' : 'In your cloud'}</small><span>Open notebook →</span></button>)}</div>{!entries.length && !loading && <p className="nb-empty">Your first page starts here. Create a notebook or use the guided entry form.</p>}{drafts.length > 0 && <section className="nb-guest-drafts"><h2>Form drafts on this device</h2><p>These drafts were created before signing in. Import a copy into your notebooks.</p>{drafts.map(row => <article key={row.key}><strong>{row.deck.title}</strong><button onClick={async () => { try { await create({ ...clone(row.deck), id: newId(), updatedAt: Date.now() }) } catch (reason) { setError(reason.message) } }}>Import draft</button><button onClick={() => downloadNotebook(row.deck)}>Download</button></article>)}</section>}<p className="nb-help">Edits save automatically to this device and the cloud. Offline changes sync when the connection returns while the notebook is open. Download keeps a portable backup, including images and saved 3D builds.</p></section>
}
