import { newId } from './browserCompat'

export const PAGE_SIZES = { portrait: [816, 1056], widescreen: [1280, 720] }
export const TASKS = ['Team Meeting', 'Brainstorm', 'Design', 'Research', 'Prototype', 'Build Log', 'Programming', 'Testing', 'Driver Practice', 'Scrimmage', 'Competition']
export const SUBSYSTEMS = ['All', 'Drive train', 'Intake / Manipulator', 'Launch', 'Arm', 'Claw', 'Electronics', 'Other']
export const clone = value => JSON.parse(JSON.stringify(value))
export const pageSize = deck => PAGE_SIZES[deck.format] || PAGE_SIZES.portrait
export function element(type, patch = {}) {
  return { id: newId(), type, x: 60, y: 100, w: 360, h: 180, fontSize: 20, color: '#17243b', background: 'transparent', align: 'left', ...patch }
}
export function blankSlide(title = 'Untitled page') {
  return { id: newId(), title, background: '#ffffff', notes: '', elements: [] }
}
export function newNotebook(title = 'Engineering notebook', format = 'portrait') {
  const [w, h] = PAGE_SIZES[format] || PAGE_SIZES.portrait
  const slide = blankSlide('Cover')
  slide.elements = [element('shape', { x: 0, y: 0, w, h: 24, background: '#3159d8' }), element('text', { x: 64, y: h * .3, w: w - 128, h: 170, text: title, fontSize: 48, bold: true }), element('text', { x: 64, y: h * .6, w: w - 128, h: 100, text: 'Team name · Season\nAn engineering journey', fontSize: 24 })]
  return { schema: 1, id: newId(), title, format, slides: [slide], updatedAt: Date.now() }
}
export function duplicateSlide(slide) {
  return { ...clone(slide), id: newId(), title: `${slide.title} (copy)`, elements: slide.elements.map(e => ({ ...clone(e), id: newId() })) }
}
export function moveItem(items, from, to) {
  if (from < 0 || from >= items.length || to < 0 || to >= items.length) return items
  const next = [...items], [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}
export function clampBox(box, width, height) {
  const w = Math.min(width, Math.max(40, box.w)), h = Math.min(height, Math.max(32, box.h))
  return { x: Math.max(0, Math.min(width - w, box.x)), y: Math.max(0, Math.min(height - h, box.y)), w, h }
}
// Wrap by a conservative character budget. Entry answers continue on another page,
// rather than being shrunk into unreadable type or silently cut off.
export function wrapText(text, width = 72) {
  return String(text || '').split('\n').flatMap(line => {
    if (!line) return ['']
    const result = []
    let remaining = line
    while (remaining.length > width) {
      let end = remaining.lastIndexOf(' ', width)
      if (end < width / 3) end = width
      result.push(remaining.slice(0, end)); remaining = remaining.slice(end).replace(/^ /, '')
    }
    result.push(remaining)
    return result
  })
}
export function entrySections(entry) {
  const paragraph = (...parts) => [...new Set(parts.map(p => p?.trim()).filter(Boolean))]
    .map(p => /[.!?:;]$/.test(p) ? p : `${p}.`).join(' ')
  const observations = (entry.observationGroups || []).map(group => {
    const body = paragraph(group.observed, group.evidence, group.meaning, group.change)
    return body ? `${group.subject?.trim() ? `${group.subject.trim()}: ` : ''}${body}` : ''
  }).filter(Boolean)
  const prose = entry.prose || {}
  return [
    ['', entry.participants],
    ['Objectives', prose.objectives ?? paragraph(entry.objectives, entry.successCriteria, entry.constraints)],
    ['Observations', prose.observations ?? [paragraph(entry.actions, entry.ideas, entry.tradeoffs, entry.observations, entry.reasoning, entry.decisions), ...observations].filter(Boolean).join('\n\n')],
    ['Next steps', prose.nextSteps ?? paragraph(entry.nextSteps, entry.followUpTest)],
    ['Sources', entry.sources],
  ].filter(([, answer]) => answer?.trim())
}
export function entrySlides(entry, format = 'portrait', layout = null) {
  // Fit the complete session before permitting a continuation. The wizard
  // refuses insertion if even the smallest readable layout exceeds one page.
  if (!layout) {
    let slides
    for (const fontSize of [15, 14, 13]) {
      slides = entrySlides(entry, format, { fontSize })
      if (slides.length === 1) return slides
    }
    return slides
  }
  const [width, height] = PAGE_SIZES[format] || PAGE_SIZES.portrait
  const margin = 64, contentWidth = width - margin * 2, top = 64, bodyTop = 126
  const signatureWidth = Math.floor((contentWidth / 2 - 16) / 8)
  const signatures = [`Entry by: ${entry.author || '—'}`, `Checked by: ${entry.checkedBy || 'Not yet reviewed'}`].map(text => wrapText(text, signatureWidth))
  const signatureHeight = Math.max(48, ...signatures.map(lines => lines.length * 18 + 16))
  const bottom = height - Math.max(112, signatureHeight + 40)
  const fontSize = layout.fontSize, lineHeight = fontSize * 1.2, slides = []
  let page, y, frame
  const add = (type, props) => page.elements.push(element(type, { color: '#111111', fontSize, ...props }))
  const finish = () => {
    if (!page) return
    frame.h = y - bodyTop + 8
    const fy = y + 8
    add('text', { x: margin, y: fy, w: contentWidth / 2, h: signatureHeight, text: signatures[0].join('\n'), bold: true, background: '#dbe4f2', lineHeight: 1.2 })
    add('text', { x: width / 2, y: fy, w: contentWidth / 2, h: signatureHeight, text: signatures[1].join('\n'), bold: true, background: '#dbe4f2', lineHeight: 1.2 })
  }
  const start = () => {
    finish()
    page = blankSlide(`${entry.title || entry.task || 'Notebook entry'}${slides.length ? ` · continued ${slides.length + 1}` : ''}`)
    page.entry = { date: entry.date || '', author: entry.author || '', checkedBy: entry.checkedBy || '', task: entry.task || '', subsystem: entry.subsystem || '', version: entry.version || '1.0' }
    slides.push(page)
    const date = /^\d{4}-\d{2}-\d{2}$/.test(entry.date || '') ? new Date(`${entry.date}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : entry.date || '—'
    const columns = [contentWidth * .39, contentWidth * .38, contentWidth * .23]
    const values = [`Date: ${date}\nSubsystem: ${entry.subsystem || 'All'}`, `Task: ${entry.task || '—'}`, `Version: ${entry.version || '1.0'}`]
    let x = margin
    columns.forEach((w, i) => { add('text', { x, y: top, w, h: bodyTop - top, text: values[i], bold: true, background: '#dbe4f2', lineHeight: 1.25 }); x += w })
    frame = element('shape', { x: margin, y: bodyTop, w: contentWidth, h: 1, background: '#ffffff', color: '#aaaaaa', borderWidth: 1 })
    page.elements.push(frame); y = bodyTop + 4
  }
  const textBlock = (text, { bold = false, indent = 0, gap = 0, keep = 0 } = {}) => {
    if (!text?.trim()) return
    const w = contentWidth - indent - 4
    const lines = wrapText(text.trim(), Math.floor((w - 16) / (fontSize * (bold ? .54 : .5))))
    if (bottom - y < 16 + lineHeight + keep) start()
    while (lines.length) {
      const count = Math.floor((bottom - y - 16) / lineHeight)
      if (count < 1) { start(); continue }
      const chunk = lines.splice(0, count), h = chunk.length * lineHeight + 16
      add('text', { x: margin + 2 + indent, y, w, h, text: chunk.join('\n'), bold, lineHeight: lineHeight / fontSize, entryBody: true })
      y += h
      if (lines.length) start()
    }
    y += gap
  }
  const heading = title => textBlock(`${title}:`, { bold: true, gap: -8, keep: 40 })
  const sections = entrySections(entry)
  start()
  for (const [title, text] of sections.filter(([title]) => title !== 'Next steps' && title !== 'Sources')) {
    if (title) heading(title)
    textBlock(text)
  }
  const rows = (entry.results || []).slice(1).filter(row => row.some(cell => cell.trim()))
  if (rows.length) {
    textBlock(entry.comparisonIntro || 'Comparisons recorded during this session:')
    const columns = entry.results[0].length
    const columnWidths = entry.comparisonStyle === 'strategies' && columns === 2 ? [30, 70] : Array(columns).fill(100 / columns)
    const wrapRow = row => row.map((cell, i) => wrapText(cell, Math.max(8, Math.floor((contentWidth * columnWidths[i] / 100 - 18) / (fontSize * .5)))))
    const header = wrapRow(entry.results[0]), headerHeight = Math.max(...header.map(c => c.length)) * lineHeight + 18
    let cells = [], used = 0
    const flush = () => {
      if (!cells.length) return
      add('table', { x: margin, y, w: contentWidth, h: used, cells, columnWidths, fontSize, lineHeight: 1.2, headerRow: entry.comparisonStyle !== 'strategies', headerBackground: '#d9d9d9', firstColumnHeader: entry.comparisonStyle === 'matrix', firstColumnBold: entry.comparisonStyle === 'strategies' })
      y += used + 8; cells = []; used = 0
    }
    const begin = () => {
      if (entry.comparisonStyle !== 'strategies') { cells = [header.map(c => c.join('\n'))]; used = headerHeight }
    }
    if (bottom - y < headerHeight + 58) start()
    begin()
    for (const row of rows) {
      const lines = wrapRow(row)
      while (lines.some(c => c.length)) {
        let available = Math.floor((bottom - y - used - 18) / lineHeight)
        const needed = Math.max(...lines.map(c => c.length))
        // Keep a complete row together whenever it fits on a fresh page.
        if (available < 1 || needed > available && needed * lineHeight + headerHeight + 18 <= bottom - bodyTop - 4) {
          flush(); start(); begin(); available = Math.floor((bottom - y - used - 18) / lineHeight)
        }
        const take = Math.min(needed, Math.max(1, available))
        cells.push(lines.map(c => c.splice(0, take).join('\n'))); used += take * lineHeight + 18
        if (lines.some(c => c.length)) { flush(); start(); begin() }
        if (cells.length >= 29) { flush(); start(); begin() }
      }
    }
    flush()
  }
  for (const image of entry.images || []) {
    const captionLines = wrapText(image.caption || '', Math.floor((contentWidth - 20) / 7.5))
    const imageHeight = Math.min(160, bottom - bodyTop - 120)
    if (bottom - y < imageHeight + Math.min(80, captionLines.length * lineHeight + 16)) start()
    add('image', { x: margin + 8, y, w: contentWidth - 16, h: imageHeight, src: image.src, alt: image.caption || 'Entry evidence', fit: 'contain' }); y += imageHeight
    textBlock(image.caption || '', { gap: 8 })
  }
  for (const [title, text] of sections.filter(([title]) => title === 'Next steps' || title === 'Sources')) {
    if (y > bodyTop + 4 && bottom - y >= 80) { add('shape', { x: margin, y, w: contentWidth, h: 1, color: '#aaaaaa', background: '#aaaaaa', borderWidth: 0 }); y += 4 }
    heading(title); textBlock(text)
  }
  finish()
  return slides
}

export function validateNotebook(value) {
  if (!value || typeof value.title !== 'string' || value.title.length > 100 || typeof value.id !== 'string' || !/^[a-zA-Z0-9-]{1,64}$/.test(value.id) || value.schema !== 1 || !PAGE_SIZES[value.format] || !Array.isArray(value.slides) || !value.slides.length || value.slides.length > 500) throw new Error('Choose a Build Lab notebook (.vnb) with 1–500 pages.')
  const allowed = new Set(['text', 'image', 'shape', 'table', 'model'])
  const safeImage = src => !src || /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(src)
  const slideIds = new Set()
  for (const slide of value.slides) {
    if (typeof slide.title !== 'string' || (slide.notes != null && typeof slide.notes !== 'string') || typeof slide.background !== 'string' || typeof slide.id !== 'string' || slideIds.has(slide.id) || !Array.isArray(slide.elements) || slide.elements.length > 200) throw new Error('This notebook contains an invalid page.')
    slideIds.add(slide.id)
    const ids = new Set()
    for (const e of slide.elements) {
      if (!allowed.has(e.type) || typeof e.id !== 'string' || ids.has(e.id) || ![e.x, e.y, e.w, e.h].every(Number.isFinite) || e.w <= 0 || e.h <= 0) throw new Error('This notebook contains an invalid object.')
      ids.add(e.id)
      if (e.type === 'text' && typeof e.text !== 'string') throw new Error('Invalid text box.')
      if (!Number.isFinite(e.fontSize) || e.fontSize < 1 || e.fontSize > 200) throw new Error('Invalid font size.')
      if (e.view && (!Array.isArray(e.view.position) || !Array.isArray(e.view.target) || e.view.position.length !== 3 || e.view.target.length !== 3 || ![...e.view.position, ...e.view.target].every(Number.isFinite))) throw new Error('Invalid 3D camera.')
      if (!safeImage(e.src) || !safeImage(e.poster)) throw new Error('Images must be embedded PNG, JPEG, or WebP files.')
      if (e.type === 'table' && (!Array.isArray(e.cells) || !e.cells.length || e.cells.length > 30 || e.cells.some(row => !Array.isArray(row) || row.length < 1 || row.length > 12 || row.some(cell => typeof cell !== 'string')))) throw new Error('Invalid table.')
      if (e.type === 'model' && (!Array.isArray(e.items) || e.items.length > 1000 || e.items.some(item => !/^\/models\/[a-zA-Z0-9_./-]+\.stl$/.test(item.model) || item.model.includes('..') || !Array.isArray(item.position) || item.position.length !== 3 || !item.position.every(Number.isFinite) || !Array.isArray(item.rotation) || item.rotation.length !== 3 || !item.rotation.every(Number.isFinite) || !Number.isFinite(item.scale) || item.scale <= 0))) throw new Error('Invalid saved 3D build.')
    }
  }
  return value
}
export function splitNotebook(deck, size = 180000) {
  const json = JSON.stringify(validateNotebook(deck))
  if (new TextEncoder().encode(json).length > 24 * 1024 * 1024) throw new Error('This notebook exceeds 24 MB. Split it into another notebook or remove some images.')
  const chunks = []
  // Array.from keeps surrogate pairs together and fits even four-byte characters
  // comfortably below Firestore’s one-megabyte document limit.
  const chars = Array.from(json)
  for (let i = 0; i < chars.length; i += size) chunks.push(chars.slice(i, i + size).join(''))
  return chunks
}

export function cleanedEntry(entry) {
  const rows = (entry.results || []).slice(1).filter(row => row.some(cell => cell.trim()))
  return { ...entry, results: rows.length ? [entry.results[0], ...rows] : [] }
}

// Contents pages are derived from stable page IDs, never stored page numbers.
export function syncNotebookContents(deck) {
  const content=deck.slides.filter(s=>s.generated!=='contents')
  if(!deck.autoContents)return content.length===deck.slides.length?deck:{...deck,slides:content.length?content:deck.slides}
  if(!content.length)return {...deck,autoContents:false,slides:[blankSlide('Page 1')]}
  const [width,height]=pageSize(deck),lineHeight=28,capacity=Math.floor((height-190)/lineHeight),chars=Math.max(24,Math.floor((width-210)/11))
  const groups=[[]];let used=0
  for(const slide of content){
    const lines=wrapText(slide.title.trim()||'Untitled page',chars)
    for(let offset=0;offset<lines.length;){
      if(used>=capacity){groups.push([]);used=0}
      const take=Math.min(lines.length-offset,capacity-used)
      groups.at(-1).push({target:slide.id,text:lines.slice(offset,offset+take).join('\n'),lines:take});used+=take+1;offset+=take
    }
  }
  const count=groups.length,contents=groups.map((rows,index)=>{
    const id=`${deck.id}-contents-${index}`,elements=[element('text',{id:`${id}-title`,x:60,y:45,w:width-120,h:58,fontSize:30,bold:true,text:index?'Contents (continued)':'Table of contents',color:'#202327'})]
    let y=126
    rows.forEach((row,i)=>{const n=content.findIndex(s=>s.id===row.target),page=n===0?1:n+count+1,h=row.lines*lineHeight
      elements.push(element('text',{id:`${id}-row-${i}`,x:60,y,w:width-190,h,fontSize:20,lineHeight:1.4,text:row.text,targetSlideId:row.target,color:'#202327'}),element('text',{id:`${id}-number-${i}`,x:width-112,y,w:52,h:lineHeight,fontSize:20,align:'right',text:String(page),targetSlideId:row.target,color:'#202327'}));y+=h+lineHeight
    })
    return {id,title:index?'Contents (continued)':'Table of contents',generated:'contents',background:'#ffffff',notes:'Automatically updated from page titles and order.',elements}
  })
  return {...deck,slides:[content[0],...contents,...content.slice(1)]}
}
