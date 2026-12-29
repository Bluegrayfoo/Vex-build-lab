import { collection, doc, getDoc, visiblePage, onSnapshot, limit, orderBy, query, serverTimestamp, writeBatch } from './moderatedFirestore'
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
export function watchGallery(count, receive, fail) {
  let unsubscribe
  function listen(max) {
    unsubscribe=onSnapshot(query(collection(db,'gallery'),orderBy('updatedAt','desc'),limit(max)), snapshot=>{
      const hidden=snapshot.quarantinedIds.size
      if(snapshot.size+hidden===max && snapshot.size<count+1) {
        unsubscribe()
        listen(count+1+hidden)
        return
      }
      receive(snapshot.docs.slice(0,count).map(item=>({id:item.id,...item.data()})),snapshot.size>count)
    },fail)
  }
  listen(count+1)
  return ()=>unsubscribe()
}

export async function galleryPage(cursor) {
  const docs = await visiblePage(query(collection(db, 'gallery'), orderBy('updatedAt','desc')), 24, cursor)
  return { entries: docs.map(doc => ({ id: doc.id, ...doc.data() })), cursor: docs.at(-1), more: docs.length === 24 }
}
export async function galleryProject(id) {
  const metadata = await getDoc(doc(db, 'gallery', id))
  if (!metadata.exists()) throw new Error('This project is no longer in the gallery.')
  const snapshot = await getDoc(doc(db, 'gallery', id, 'snapshots', 'build'))
  if (!snapshot.exists()) throw new Error('This project is no longer in the gallery.')
  return { id, ...metadata.data(), data: galleryBuild(JSON.parse(snapshot.data().build)) }
}
export async function removeGallery(id) {
  const batch = writeBatch(db)
  batch.delete(doc(db, 'gallery', id, 'snapshots', 'build'))
  batch.delete(doc(db, 'gallery', id))
  await batch.commit()
}
