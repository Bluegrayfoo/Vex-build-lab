import { collection, doc, getDoc, getDocs, limit, orderBy, query, serverTimestamp, startAfter, writeBatch } from './moderatedFirestore'
import { db } from './firebase'
import { galleryBuild } from './galleryModel'
import { renderGalleryPreview } from './galleryPreview'

export async function publishGallery({ user, username, project, title, description, data }) {
  if (!user) throw new Error('Sign in to export to the gallery.')
  const snapshot = galleryBuild(data)
  const build = JSON.stringify(snapshot)
  if (new TextEncoder().encode(build).length > 850000) throw new Error('This build is too large for one gallery entry.')
  const preview = await renderGalleryPreview(snapshot.placed)
  const id = `${user.uid}_${project.id}`, ref = doc(db, 'gallery', id), previous = await getDoc(ref)
  const batch = writeBatch(db)
  batch.set(ref, { ownerUid: user.uid, authorName: username || 'Builder', title: title.trim().slice(0,100), description: description.trim().slice(0,2000), preview, partCount: data.placed.length, createdAt: previous.data()?.createdAt || serverTimestamp(), updatedAt: serverTimestamp() })
  batch.set(doc(ref, 'snapshots', 'build'), { ownerUid: user.uid, build })
  await batch.commit()
  return id
}
export async function galleryPage(cursor) {
  const snapshot = await getDocs(query(collection(db, 'gallery'), orderBy('updatedAt','desc'), ...(cursor ? [startAfter(cursor)] : []), limit(24)))
  return { entries: snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })), cursor: snapshot.docs.at(-1), more: snapshot.size === 24 }
}
export async function galleryProject(id) {
  const metadata = await getDoc(doc(db, 'gallery', id))
  if (!metadata.exists()) throw new Error('This project is no longer in the gallery.')
  const snapshot = await getDoc(doc(db, 'gallery', id, 'snapshots', 'build'))
  return { id, ...metadata.data(), data: galleryBuild(JSON.parse(snapshot.data().build)) }
}
export async function removeGallery(id) {
  const batch = writeBatch(db)
  batch.delete(doc(db, 'gallery', id, 'snapshots', 'build'))
  batch.delete(doc(db, 'gallery', id))
  await batch.commit()
}
