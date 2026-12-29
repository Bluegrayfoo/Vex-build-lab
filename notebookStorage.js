import { collection, doc, getDoc, getDocs, runTransaction, serverTimestamp, writeBatch } from './moderatedFirestore'
import { db } from './firebase'
import { newId } from './browserCompat'
import { splitNotebook, validateNotebook } from './notebookModel'

let database
function localDatabase() {
  if (!database) database = new Promise((resolve, reject) => {
    const request = indexedDB.open('vex-notebooks', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('documents', { keyPath: 'key' })
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => { database = null; reject(request.error) }
  })
  return database
}
export async function localNotebook(action, key, value) {
  const database = await localDatabase()
  return new Promise((resolve, reject) => {
    const transaction = database.transaction('documents', action === 'get' || action === 'list' ? 'readonly' : 'readwrite')
    const store = transaction.objectStore('documents')
    const request = action === 'list' ? store.getAll() : action === 'get' ? store.get(key) : action === 'delete' ? store.delete(key) : store.put({ ...value, key })
    transaction.oncomplete = () => resolve(request.result)
    transaction.onerror = () => reject(transaction.error)
    transaction.onabort = () => reject(transaction.error || new Error('Local save was interrupted.'))
  })
}
export const localKey = (uid, id, classroomId = '') => `notebook:${uid || 'guest'}:${classroomId ? `classroom:${classroomId}:` : ''}${id}`
export const notebookCollectionPath = (uid, classroomId = '') => classroomId ? ['organizations', classroomId, 'notebooks'] : ['users', uid, 'notebooks']
export async function listNotebooks(uid, classroomId = '') {
  const local = (await localNotebook('list')).filter(row => row.key.startsWith(localKey(uid, '', classroomId)) && (classroomId || !row.key.startsWith(`notebook:${uid || 'guest'}:classroom:`)))
  let cloud = [], error = '', hidden = new Set()
  if (uid) {
    try {
      const snapshot = await getDocs(collection(db, ...notebookCollectionPath(uid, classroomId)))
      hidden = snapshot.quarantinedIds
      cloud = snapshot.docs.map(s => ({ id: s.id, ...s.data() }))
    }
    catch (reason) { error = reason.message }
  }
  const deleted = new Set(cloud.filter(item => item.deletedAt).map(item => item.id))
  for (const row of local) if (deleted.has(row.deck.id)) await localNotebook('delete', row.key)
  const entries = new Map(cloud.filter(item => !deleted.has(item.id)).map(item => [item.id, item]))
  for (const row of local.filter(row => !hidden.has(row.deck.id) && !deleted.has(row.deck.id))) entries.set(row.deck.id, { ...entries.get(row.deck.id), id: row.deck.id, title: row.deck.title, pages: row.deck.slides.length, local: true, updated: row.deck.updatedAt })
  return { entries: [...entries.values()].sort((a, b) => (b.updated || 0) - (a.updated || 0)), error }
}
export async function loadNotebook(uid, id, classroomId = '') {
  const local = await localNotebook('get', localKey(uid, id, classroomId))
  if (!uid) return local
  try {
    const snapshot = await getDoc(doc(db, ...notebookCollectionPath(uid, classroomId), id))
    if (snapshot.quarantined) return null
    if (local?.dirty || !snapshot.exists()) return local
    const meta = snapshot.data()
    if (meta.deletedAt) { await localNotebook('delete', localKey(uid, id, classroomId)); return null }
    if (local?.revision === meta.revision) return local
    const chunks = await getDocs(collection(db, ...notebookCollectionPath(uid, classroomId), id, 'revisions', meta.revision, 'chunks'))
    if (chunks.quarantinedIds.size) return null
    const ordered = chunks.docs.map(s => s.data()).sort((a, b) => a.index - b.index)
    if (ordered.length !== meta.chunks || ordered.some((chunk, index) => chunk.index !== index)) throw new Error('This cloud notebook is incomplete. Your local copy is preserved.')
    const deck = validateNotebook(JSON.parse(ordered.map(c => c.text).join('')))
    const row = { deck, revision: meta.revision, dirty: false }
    await localNotebook('put', localKey(uid, id, classroomId), row)
    return row
  } catch (error) { if (local) return { ...local, cloudError: error.message }; throw error }
}
export async function saveCloudNotebook(uid, deck, expectedRevision = null, classroomId = '') {
  const chunks = splitNotebook(deck), revision = newId()
  const root = doc(db, ...notebookCollectionPath(uid, classroomId), deck.id)
  for (let start = 0; start < chunks.length; start += 8) {
    const batch = writeBatch(db)
    chunks.slice(start, start + 8).forEach((text, offset) => { const index = start + offset; batch.set(doc(root, 'revisions', revision, 'chunks', String(index)), { index, text }) })
    await batch.commit()
  }
  await runTransaction(db, async transaction => {
    const snapshot = await transaction.get(root)
    if (snapshot.data()?.deletedAt) throw Object.assign(new Error('This document was deleted. Save a copy to keep your edits.'), {code:'notebook/deleted'})
    if ((snapshot.data()?.revision || null) !== expectedRevision) throw Object.assign(new Error('This notebook changed on another device. Your edits are saved locally. Use “Save a copy” to preserve both versions.'), {code:'notebook/conflict'})
    transaction.set(root, { title: deck.title, pages: deck.slides.length, format: deck.format, revision, chunks: chunks.length, updated: deck.updatedAt, updatedAt: serverTimestamp() })
  })
  return revision
}
// A tombstone prevents an old open tab or another device from resurrecting a deletion.
export async function deleteNotebook(uid, id, classroomId = '') {
  if (uid) await runTransaction(db, async transaction => {
    const root = doc(db, ...notebookCollectionPath(uid, classroomId), id)
    const snapshot = await transaction.get(root)
    transaction.set(root, {
      ...(snapshot.exists() ? snapshot.data() : {title: 'Deleted document', pages: 1, format: 'portrait', chunks: 1}),
      revision: newId(), updated: Date.now(), updatedAt: serverTimestamp(), deletedAt: serverTimestamp(),
    })
  })
  await localNotebook('delete', localKey(uid, id, classroomId))
}
export function downloadNotebook(deck) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(deck)], { type: 'application/json' }))
  const link = document.createElement('a'); link.href = url; link.download = `${deck.title.replace(/[^a-zA-Z0-9 _-]/g, '').slice(0, 80) || 'notebook'}.vnb`; link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
export async function imageData(file) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) throw new Error('Choose a PNG, JPEG, or WebP image.')
  if (file.size > 20 * 1024 * 1024) throw new Error('Choose an image smaller than 20 MB.')
  const bitmap = await createImageBitmap(file)
  try {
    const factor = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas'); canvas.width = Math.round(bitmap.width * factor); canvas.height = Math.round(bitmap.height * factor)
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/webp', .82)
  } finally { bitmap.close() }
}
