// Client feedback complements (and does not replace) Firestore write rules.
export * from 'firebase/firestore'
import * as firestore from 'firebase/firestore'
import { assertPublishable } from './contentBlocking.js'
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
    if(['set','update'].includes(key))return(ref,...args)=>{check(ref,args);method.call(target,ref,...args);return proxy}
    if(key==='delete')return(...args)=>{method.apply(target,args);return proxy}
    return typeof method==='function'?method.bind(target):method
  }})
  return proxy
}
export const writeBatch=(...args)=>wrapWriter(firestore.writeBatch(...args))
export const runTransaction=(db,callback,...args)=>firestore.runTransaction(db,transaction=>callback(wrapWriter(transaction)),...args)
