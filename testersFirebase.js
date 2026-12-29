import { addDoc, collection, doc, limit, onSnapshot, orderBy, query, runTransaction, serverTimestamp, setDoc, where } from './moderatedFirestore'
import { db } from './firebase'
import { TESTER_SETTINGS_PATH } from './testerAccess'

export const watchTesterSettings = (callback, onError) => onSnapshot(doc(db, ...TESTER_SETTINGS_PATH), snap => callback(snap.data() ?? { testers: [] }), onError)
export const saveTesterSettings = testers => setDoc(doc(db, ...TESTER_SETTINGS_PATH), { testers, updatedAt: serverTimestamp() }, { merge: true })
export const watchEditableSettings = (callback, onError) => onSnapshot(doc(db, 'blsettings', 'set'), snap => callback(snap.data() ?? {}), onError)
export const saveEditableSettings = settings => setDoc(doc(db, 'blsettings', 'set'), settings, { merge: true })
export const watchTesterWorker = (callback, onError) => onSnapshot(doc(db, 'testerWorker', 'status'), snap => callback(snap.data() ?? null), onError)
export const watchTesterMessages = (uid, callback, onError) => onSnapshot(query(collection(db, 'testerMessages'), where('ownerUid', '==', uid), orderBy('createdAt', 'desc'), limit(100)), snap => callback(snap.docs.map(d => ({ id: d.id, ...d.data() })).reverse()), onError)
export const sendTesterMessage = (user, conversationId, text) => addDoc(collection(db, 'testerMessages'), {
  ownerUid: user.uid, loginName: user.email.split('@')[0].toLowerCase(), conversationId, text: text.trim(), status: 'queued', response: '', createdAt: serverTimestamp(),
})
export const watchTesterInteractions = (uid, callback, onError) => onSnapshot(query(collection(db, 'testerInteractions'), where('ownerUid', '==', uid), orderBy('createdAt', 'desc'), limit(100)), snap => callback(snap.docs.map(d => ({ id: d.id, ...d.data() }))), onError)
export const answerTesterInteraction = (id, answer) => runTransaction(db, async tx => {
  const ref = doc(db, 'testerInteractions', id), snapshot = await tx.get(ref), data = snapshot.data()
  if (data?.state !== 'pending' || data.expiresAt?.toMillis() <= Date.now()) throw new Error('This request has already been answered or expired.')
  tx.update(ref, { state: 'answered', answer: answer.trim(), answeredAt: serverTimestamp() })
})
