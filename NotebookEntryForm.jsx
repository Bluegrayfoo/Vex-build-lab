import { useEffect, useMemo, useRef, useState } from 'react'
import { db, watchAuth } from './firebase'
import { doc, serverTimestamp, setDoc } from './moderatedFirestore'
import { TASKS, SUBSYSTEMS, entrySlides, entrySections, newNotebook, cleanedEntry, PAGE_SIZES } from './notebookModel'
import { StaticSlide } from './NotebookPage'
import { downloadNotebook, imageData, localKey, localNotebook, saveCloudNotebook } from './notebookStorage'
import './Notebook.css'

const dateToday = () => { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}` }
const steps = ['Session details', 'Objective', 'Observations', 'Next steps', 'Page preview']
const initialEntry = () => ({ title: '', date: dateToday(), task: 'Build Log', subsystem: 'All', version: '1.0', author: '', checkedBy: '', participants: '', objectives: '', successCriteria: '', constraints: '', ideas: '', tradeoffs: '', reasoning: '', followUpTest: '', actions: '', observations: '', decisions: '', nextSteps: '', sources: '', results: [['Option / trial', 'Details / result', 'Benefits, risks / notes'], ['', '', '']], images: [] })
export function EntryPreview({ entry, format = 'portrait' }) {
  const slides = useMemo(() => entrySlides(cleanedEntry(entry), format), [entry, format])
  const container = useRef(), [scale, setScale] = useState(.65)
  const [width, height] = PAGE_SIZES[format]
  useEffect(() => { const observer = new ResizeObserver(([size]) => setScale(Math.min(1, size.contentRect.width / width))); observer.observe(container.current); return () => observer.disconnect() }, [width])
  return <div className="nb-entry-preview" ref={container}>{slides.length === 1 ? <p>One complete session entry. This is the page that will be inserted.</p> : <p className="nb-error" role="alert">This entry still needs {slides.length} pages at readable text size. Shorten the entry’s wording, reduce the comparison table, or remove evidence images before inserting. Your answers are kept.</p>}{slides.map((slide, i) => <figure key={slide.id}><figcaption>Page {i + 1} · {slide.title}</figcaption><div style={{ width: width * scale, height: height * scale }}><div style={{ transform: `scale(${scale})`, transformOrigin: 'top left' }}><StaticSlide slide={slide} deck={{ format }} /></div></div></figure>)}</div>
}

function EntryDraft({ entry, patch }) {
  const sections = new Map(entrySections(entry))
  return <details className="nb-entry-draft"><summary>Edit the entry’s wording</summary><p>Review the connected account of the session. These paragraphs replace the separate question answers on the page. Editing here preserves your original answers; use Rebuild to assemble them again.</p>{[['objectives', 'Objectives'], ['observations', 'Observations'], ['nextSteps', 'Next steps']].map(([key, title]) => <label className="nb-question" key={key}><strong>{title}</strong><textarea rows={key === 'observations' ? 12 : 4} maxLength={20000} value={sections.get(title) || ''} onChange={e => patch({ prose: { ...entry.prose, [key]: e.target.value } })} /></label>)}<button onClick={() => patch({ prose: {} })}>Rebuild wording from my answers</button></details>
}

function ObservationQuestions({ groups, onChange }) {
  const update = (i, patch) => onChange(groups.map((group, j) => j === i ? { ...group, ...patch } : group))
  return <div className="nb-observation-questions"><h3>Build the observations, one robot or idea at a time</h3><p>Record what actually happened, then why you think it matters. Add another observation for a different mechanism, strategy, or trial.</p>{groups.map((group, i) => <fieldset key={i}><legend>Observation {i + 1}</legend>{[
    ['subject', 'Which robot, mechanism, or strategy is this about?', 'For example: Flop, Clawbot, or a throwing strategy.'],
    ['observed', 'What happened, and under what conditions?', 'Describe the specific behavior: where it got stuck, when it tipped, what it could reach, or what the team discussed.'],
    ['evidence', 'What supports that observation?', 'Measurements, repeated attempts, a comparison, a photo, or something you saw. Leave blank if you have no evidence yet.'],
    ['meaning', 'Why does that matter, and what might explain it?', 'Connect the observation to scoring, reliability, size, speed, or your goal. Distinguish a possible explanation from a tested fact.'],
    ['change', 'What change or alternative could address it?', 'Describe the proposed change and why it could help. This can remain undecided.'],
  ].map(([key, label, hint]) => <label className="nb-question" key={key}><strong>{label}</strong><small>{hint}</small>{key === 'subject' ? <input value={group[key] || ''} maxLength={120} onChange={e => update(i, { [key]: e.target.value })} /> : <textarea rows={3} value={group[key] || ''} maxLength={14000} onChange={e => update(i, { [key]: e.target.value })} />}</label>)}<button onClick={() => onChange(groups.filter((_, j) => j !== i))}>Remove observation</button></fieldset>)}<button disabled={groups.length >= 20} onClick={() => onChange([...groups, { subject: '', observed: '', evidence: '', meaning: '', change: '' }])}>+ Robot / idea / observation</button></div>
}

function ComparisonQuestions({ entry, patch }) {
  const rows = entry.results, cols = rows[0]?.length || 3
  const presets = {
    strategies: [['Strategy', 'What it does / tradeoffs'], ['', '']],
    matrix: [['Measure', 'Robot / idea 1', 'Robot / idea 2'], ['Points', '', ''], ['Success rate', '', ''], ['Cycle time', '', ''], ['Points per second (PPS)', '', '']],
    trials: [['Trial / option', 'Conditions / result', 'What we learned'], ['', '', '']],
  }
  const choose = style => {
    // Changing presentation never discards entered comparisons.
    const hasData = rows.slice(1).some(row => row.some(cell => cell.trim()))
    patch({ comparisonStyle: style, ...(!hasData ? { results: presets[style] } : {}) })
  }
  return <div className="nb-question"><strong>Compare strategies, robots, or trials (optional)</strong><small>Use a strategy list like page 13, a comparison matrix like page 14, or trial results. Leave unknown values blank or write “Not yet evaluated”; no measurements are invented.</small><label>Comparison layout<select value={entry.comparisonStyle || 'trials'} onChange={e => choose(e.target.value)}><option value="strategies">Strategies: one option per row</option><option value="matrix">Matrix: robots across, measures down</option><option value="trials">Trials: one attempt per row</option></select></label><label>What does this comparison show?<textarea rows={2} maxLength={1000} value={entry.comparisonIntro || ''} onChange={e => patch({ comparisonIntro: e.target.value })} placeholder="We compared these mechanisms for reliability and scoring speed…" /></label><div className="nb-results-scroll"><table><tbody>{rows.map((row, r) => <tr key={r}>{row.map((cell, c) => <td key={c}><textarea rows={r ? 3 : 2} aria-label={`Row ${r + 1}, column ${c + 1}`} maxLength={2000} value={cell} onChange={e => patch({ results: rows.map((old, i) => i === r ? old.map((v, j) => j === c ? e.target.value : v) : old) })} />{r === 0 && cols > 2 && <button aria-label={`Remove column ${c + 1}`} onClick={() => patch({ results: rows.map(row => row.filter((_, j) => j !== c)) })}>Remove column</button>}</td>)}<td>{r > 0 && <button aria-label={`Remove row ${r}`} onClick={() => patch({ results: rows.filter((_, i) => i !== r) })}>×</button>}</td></tr>)}</tbody></table></div><div><button disabled={rows.length >= 30} onClick={() => patch({ results: [...rows, Array(cols).fill('')] })}>+ Row</button> <button disabled={cols >= 6} onClick={() => patch({ results: rows.map((row, i) => [...row, i ? '' : 'Robot / measure']) })}>+ Column</button></div></div>
}

export function EntryWizard({ onComplete, onCancel, username = '', draftKey = 'guided-entry', format = 'portrait' }) {
  const [entry, setEntry] = useState(() => ({ ...initialEntry(), author: username })), [step, setStep] = useState(0), [error, setError] = useState(''), [busy, setBusy] = useState(false), [ready, setReady] = useState(false), [status, setStatus] = useState('Loading draft…')
  const file = useRef(), heading = useRef(), queue = useRef(Promise.resolve()), changed = useRef(false)
  useEffect(() => {
    let live = true
    localNotebook('get', draftKey).then(row => { if (live && row?.entry) setEntry({ ...initialEntry(), ...row.entry }) }).catch(reason => { if (live) setError(reason.message) }).finally(() => { if (live) { setReady(true); setStatus('Draft saved on this device') } })
    return () => { live = false }
  }, [draftKey])
  useEffect(() => {
    if (!ready || !changed.current) return
    setStatus('Saving draft…')
    queue.current = queue.current.catch(() => {}).then(() => localNotebook('put', draftKey, { entry })).then(() => setStatus('Draft saved on this device')).catch(reason => { setStatus('Draft not saved'); setError(reason.message) })
  }, [entry, ready, draftKey])
  const patch = value => { changed.current = true; setEntry(current => ({ ...current, ...value })) }
  const field = (key, label, hint, multiline = true) => <label className="nb-question" key={key}><strong>{label}</strong>{hint && <small>{hint}</small>}{multiline ? <textarea rows={4} maxLength={14000} value={entry[key] ?? ''} onChange={e => patch({ [key]: e.target.value })} /> : <input maxLength={key === 'title' ? 100 : 120} value={entry[key] ?? ''} onChange={e => patch({ [key]: e.target.value })} />}</label>
  const next = () => { setError(''); if (step === 0 && (!entry.title.trim() || !entry.author.trim() || !entry.date)) { setError('Add a title, date, and author before continuing.'); return }; setStep(s => Math.min(steps.length - 1, s + 1)); heading.current?.scrollIntoView({ block: 'start' }) }
  const addImages = async files => {
    setBusy(true); setError('')
    try {
      if (files.length + entry.images.length > 20) throw new Error('Use up to 20 images per entry.')
      const images = await Promise.all(Array.from(files).map(async f => ({ src: await imageData(f), caption: f.name.replace(/\.[^.]+$/, '') })))
      patch({ images: [...entry.images, ...images] })
    } catch (reason) { setError(reason.message) } finally { setBusy(false) }
  }
  const finish = async () => {
    setError('')
    if (entrySlides(cleanedEntry(entry), format).length !== 1) { setError('The entry does not yet fit on one readable page. Edit the wording, table, or images in the preview before inserting it.'); return }
    setBusy(true); try { await onComplete(entry); } catch (reason) { setError(reason.message) } finally { setBusy(false) }
  }
  return <section className="nb-entry"><header ref={heading}><div><span className="nb-eyebrow">ENGINEERING NOTEBOOK</span><h1>One question at a time.</h1><p>Build a complete session entry: objectives, detailed observations, comparisons, and next steps. Answer in your own words; the form brings your evidence and reasoning together in the notebook layout.</p></div>{onCancel && <button onClick={onCancel}>Close</button>}</header><nav aria-label="Entry progress">{steps.map((title, index) => <button key={title} aria-current={step === index ? 'step' : undefined} disabled={busy || !ready || (index > 0 && (!entry.title.trim() || !entry.author.trim() || !entry.date))} onClick={() => setStep(index)}><b>{index + 1}</b>{title}</button>)}</nav><fieldset className="nb-entry-body" disabled={!ready || busy}><p className="nb-muted" role="status">{status} · Step {step + 1} of {steps.length}</p><h2>{steps[step]}</h2>
    {step === 0 && <>{field('title', 'What is this entry about?', 'A short name for the page list and table of contents. The printed entry begins with the date, task, and version, like your notebook.', false)}<div className="nb-field-grid"><label>Date<input type="date" value={entry.date} onChange={e => patch({ date: e.target.value })} /></label><label>Task<select value={entry.task} onChange={e => patch({ task: e.target.value })}>{TASKS.map(t => <option key={t}>{t}</option>)}</select></label><label>Subsystem<select value={entry.subsystem} onChange={e => patch({ subsystem: e.target.value })}>{SUBSYSTEMS.map(t => <option key={t}>{t}</option>)}</select></label>{field('version', 'Robot / design version', '', false)}{field('author', 'Entry by', '', false)}{field('checkedBy', 'Checked by (optional)', 'Leave blank until someone reviews it.', false)}</div>{field('participants', 'Who took part?', 'Who was there? Add a short note about their roles or contributions if useful.')}</>}
    {step === 1 && field('objectives', 'What was the goal of this session?', 'Briefly state what you wanted to build, test, compare, or decide.')}
    {step === 2 && <><ObservationQuestions groups={entry.observationGroups || []} onChange={observationGroups => patch({ observationGroups })} /><details><summary>Comparison table (optional)</summary><ComparisonQuestions entry={entry} patch={patch} /></details><div className="nb-question"><strong>Add photos, screenshots, or sketches</strong><small>Optional: show a sketch of an idea, a before/after change, or a test setup. Caption what it shows and why it matters; images appear with the observations and comparisons.</small><input hidden ref={file} type="file" accept="image/png,image/jpeg,image/webp" multiple onChange={e => { addImages(e.target.files); e.target.value = '' }} /><button disabled={busy || !ready} onClick={() => file.current.click()}>+ Add images</button><div className="nb-evidence">{entry.images.map((img, i) => <article key={i}><img src={img.src} alt={img.caption} /><label>Caption<textarea rows={2} maxLength={300} value={img.caption} onChange={e => patch({ images: entry.images.map((x, j) => j === i ? { ...x, caption: e.target.value } : x) })} /></label><button onClick={() => patch({ images: entry.images.filter((_, j) => j !== i) })}>Remove image</button></article>)}</div></div></>}
    {step === 3 && field('nextSteps', 'What will you do next?', 'Include any change to make or test to run next.')}
    {step === 4 && <><EntryDraft entry={entry} patch={patch} /><EntryPreview entry={entry} format={format} /></>}
    {error && <p className="nb-error" role="alert">{error}</p>}<footer><button disabled={step === 0 || busy || !ready} onClick={() => setStep(s => s - 1)}>Back</button><span>Record only what happened.</span>{step < 4 ? <button className="nb-primary" disabled={busy || !ready} onClick={next}>Next →</button> : <button className="nb-primary" disabled={busy || !ready} onClick={finish}>{busy ? 'Creating…' : 'Insert single-page entry'}</button>}</footer></fieldset></section>
}
const dailyDraftKey = 'daily-two-question-entry'
function DailyEntryForm({ onComplete, username = '' }) {
  const [answers, setAnswers] = useState({ observations: '', nextSteps: '' })
  const [ready, setReady] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('')
  const queue = useRef(Promise.resolve()), changed = useRef(false)
  useEffect(() => {
    let live = true
    localNotebook('get', dailyDraftKey).then(row => { if (live && row?.answers) setAnswers(row.answers) }).catch(e => { if (live) setError(e.message) }).finally(() => { if (live) setReady(true) })
    return () => { live = false }
  }, [])
  useEffect(() => {
    if (!ready || !changed.current) return
    queue.current = queue.current.catch(() => {}).then(() => localNotebook('put', dailyDraftKey, { answers })).catch(e => setError(e.message))
  }, [answers, ready])
  const submit = async e => {
    e.preventDefault(); setBusy(true); setError('')
    try {
      await queue.current
      await onComplete({ ...initialEntry(), ...answers, title: `Daily entry · ${dateToday()}`, author: username })
    } catch (reason) { setError(reason.message) } finally { setBusy(false) }
  }
  return <section className="nb-entry"><header><div><span className="nb-eyebrow">ENGINEERING NOTEBOOK</span><h1>Today's entry</h1></div></header><form onSubmit={submit}><fieldset className="nb-entry-body" disabled={!ready || busy}>
    {[[ 'observations', 'What did you do today?' ], [ 'nextSteps', 'What will you work on next session?' ]].map(([key, question]) => <label className="nb-question" key={key}><strong>{question}</strong><textarea rows={6} maxLength={14000} required value={answers[key]} onChange={e => { changed.current = true; setAnswers(current => ({ ...current, [key]: e.target.value })) }} /></label>)}
    {error && <p className="nb-error" role="alert">{error}</p>}<footer><button className="nb-primary" type="submit">{busy ? 'Creating…' : 'Create entry'}</button></footer>
  </fieldset></form></section>
}
export default function NotebookForm() {
  const [user, setUser] = useState(), [result, setResult] = useState(null), [error, setError] = useState('')
  useEffect(() => watchAuth(setUser), [])
  const create = async entry => {
    const deck = newNotebook(entry.title); deck.slides = entrySlides(cleanedEntry(entry))
    await localNotebook('put', localKey(user?.uid, deck.id), { deck, revision: null, dirty: true })
    if (user) await setDoc(doc(db, 'users', user.uid, 'notebookResponses', deck.id), {
      date: entry.date, today: entry.observations, nextTime: entry.nextSteps,
      notebookId: deck.id, createdAt: serverTimestamp(),
    })
    if (user) {
      const revision = await saveCloudNotebook(user.uid, deck)
      await localNotebook('put', localKey(user.uid, deck.id), { deck, revision, dirty: false })
    }
    setResult(deck)
  }
  return <main className="nb-public"><div className="nb-public-top"><a href="/">V / BUILD LAB</a><a href="/notebook">Open notebooks ↗</a></div>{user === undefined ? <p>Loading…</p> : result ? <section className="nb-entry nb-finished"><span className="nb-eyebrow">ENTRY READY</span><h1>{result.title}</h1><p>{result.slides.length} editable page(s), saved on this device. {user ? "Your notebook and responses are saved automatically to your cloud account." : "Sign in before submitting to store responses in your account; this entry is saved only on this device."}</p><p>Open the notebook editor to review the layout and insert 3D builds. Edits save automatically. If you sign in with another account, this draft is still available on this device.</p><div><a className="nb-primary" href={`/notebook?draft=${encodeURIComponent(result.id)}`}>Open in Notebook →</a><button onClick={() => downloadNotebook(result)}>Download notebook backup</button><button onClick={async () => { try { await localNotebook('delete', dailyDraftKey); setResult(null) } catch (e) { setError(e.message) } }}>Start another entry</button></div>{error && <p role="alert">{error}</p>}</section> : <DailyEntryForm onComplete={create} username={user?.displayName || ''} />}</main>
}
