// Client feedback complements (and does not replace) Firestore write rules.
export * from 'firebase/firestore'
import * as firestore from 'firebase/firestore'
import { assertPublishable } from './contentBlocking.js'
import {isQuarantined,visibleSnapshot,visibleListener} from './quarantine.js'

export const getDoc = (...args)=>firestore.getDoc(...args).then(visibleSnapshot)
export const getDocFromServer = (...args)=>firestore.getDocFromServer(...args).then(visibleSnapshot)
export const getDocs = (...args)=>firestore.getDocs(...args).then(visibleSnapshot)
export const onSnapshot = (...args)=>visibleListener(firestore.onSnapshot,...args)

// Page through hidden entries too, without returning them to the caller.
export async function visiblePage(base, count, cursor) {
  const docs=[]
  while(docs.length<count) {
    const remaining=count-docs.length
    const page=await firestore.getDocs(firestore.query(base,...(cursor?[firestore.startAfter(cursor)]:[]),firestore.limit(remaining)))
    docs.push(...visibleSnapshot(page).docs)
    if(page.size<remaining) break
    cursor=page.docs.at(-1)
  }
  return docs
}

function check(ref, args) {
  // Covers object and field/value overloads, including dotted field updates.
  for (const value of args) assertPublishable(ref.path || '', value)
}
export function setDoc(ref, ...args) { try { check(ref,args); return firestore.setDoc(ref,...args) } catch(e) { return Promise.reject(e) } }
export function updateDoc(ref, ...args) { try { check(ref,args); return firestore.updateDoc(ref,...args) } catch(e) { return Promise.reject(e) } }
export function addDoc(ref, ...args) { try { check(ref,args); return firestore.addDoc(ref,...args) } catch(e) { return Promise.reject(e) } }
function wrapWriter(writer) {
  let proxy
  proxy=new Proxy(writer,{get(target,key){
    const method=target[key]
    if(key==='get')return async ref=>{
      const snapshot=await target.get(ref)
      // A read/modify/write must never mistake a hidden record for a new one.
      if(isQuarantined(snapshot))throw new Error('This item is unavailable.')
      return snapshot
    }
    if(['set','update'].includes(key))return(ref,...args)=>{check(ref,args);method.call(target,ref,...args);return proxy}
    if(key==='delete')return(...args)=>{method.apply(target,args);return proxy}
    return typeof method==='function'?method.bind(target):method
  }})
  return proxy
}
export const writeBatch=(...args)=>wrapWriter(firestore.writeBatch(...args))
export const runTransaction=(db,callback,...args)=>firestore.runTransaction(db,transaction=>callback(wrapWriter(transaction)),...args)
