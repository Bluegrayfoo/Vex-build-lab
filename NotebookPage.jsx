import { lazy, Suspense, useState } from "react"
import { pageSize } from "./notebookModel"
const ModelView = lazy(() => import("./NotebookModelView"))

export function ObjectContent({ object: e, editing, onChange, live, onLive, onClose, miniature = false }) {
  const style = { fontSize: e.fontSize, fontWeight: e.bold ? 700 : 400, fontStyle: e.italic ? 'italic' : 'normal', textAlign: e.align, color: e.color, lineHeight: e.lineHeight || 1.4, background: e.background }
  if (e.type === 'text') return editing ? <textarea aria-label="Text box" className="nb-text-content" style={style} value={e.text || ''} onChange={event => onChange({ text: event.target.value })} spellCheck /> : <div className="nb-text-content" style={style}>{e.text}</div>
  if (e.type === 'shape') return <div className={`nb-shape ${e.shape || 'rectangle'}`} style={{ background: e.background === 'transparent' ? '#dce5fa' : e.background, border: `${e.borderWidth ?? 2}px solid ${e.color}`, borderRadius: e.shape === 'ellipse' ? '50%' : 0 }} />
  if (e.type === 'image') return <img className="nb-image-content" src={e.src} alt={e.alt || 'Notebook image'} style={{ objectFit: e.fit || 'contain' }} draggable={false} />
  if (e.type === 'table') return <table className="nb-table-content" style={style}><colgroup>{e.cells[0].map((_, i) => <col key={i} style={{ width: e.columnWidths?.[i] ? `${e.columnWidths[i]}%` : undefined }} />)}</colgroup><tbody>{e.cells.map((row, r) => <tr key={r}>{row.map((cell, c) => <td key={c} style={{ background: r === 0 && e.headerRow !== false ? (e.headerBackground || '#e1e8f6') : c === 0 && e.firstColumnHeader ? '#d9d9d9' : 'transparent', fontWeight: (r === 0 && e.headerRow !== false || c === 0 && e.firstColumnBold) ? 700 : style.fontWeight }}>{editing ? <textarea aria-label={`Table row ${r + 1}, column ${c + 1}`} value={cell} onChange={event => onChange({ cells: e.cells.map((line, ri) => ri === r ? line.map((value, ci) => ci === c ? event.target.value : value) : line) })} /> : <span>{cell}</span>}</td>)}</tr>)}</tbody></table>
  if (e.type === 'model') return <div className="nb-model-content">{e.poster ? <img src={e.poster} alt={e.label || 'Saved 3D build'} draggable={false} /> : <div className="nb-model-placeholder"><b>◇</b><strong>{e.label || '3D build'}</strong><span>{e.items?.length || 0} parts</span></div>}{!miniature && !live && <button className="nb-explore" onClick={onLive}>Explore 3D ↗</button>}{live && <Suspense fallback={<div className="nb-model-placeholder">Loading 3D view…</div>}><ModelView object={e} onSave={editing ? onChange : undefined} onClose={onClose} /></Suspense>}</div>
  return null
}
export function StaticSlide({ slide, deck, miniature = false, interactive = false }) {
  const [live, setLive] = useState(''), [width, height] = pageSize(deck)
  return <div className="nb-page" style={{ width, height, background: slide.background }}>{slide.elements.map(e => <div className="nb-object" key={e.id} style={{ left: e.x, top: e.y, width: e.w, height: e.h }}><ObjectContent object={e} miniature={miniature || !interactive} live={live === e.id} onLive={() => setLive(e.id)} onClose={() => setLive('')} /></div>)}</div>
}
