import {collection,doc,getDoc,runTransaction,serverTimestamp} from './moderatedFirestore'
import {db} from './firebase'
import {projectSaveData} from './projectSaveData'

export function versionRecord(data,{label,uid,revision=0,createdAt}) {
 const saved=projectSaveData(data)
 return {...saved,label:String(label||'Saved version').slice(0,120),uid,revision,createdAt,partCount:saved.data.placed?.length??0}
}
export function writeProjectVersion(transaction,ref,data,options){
 const version=doc(collection(ref,'versions'))
 transaction.set(version,versionRecord(data,{...options,createdAt:serverTimestamp()}))
 return version.id
}
export function writeAutosaveVersions(transaction,ref,previous,data,{uid,revision}){
 if(!previous.historyAt)writeProjectVersion(transaction,ref,previous.data||{},{uid,revision:previous.revision||0,label:'Before automatic version history'})
 writeProjectVersion(transaction,ref,data,{uid,revision,label:'Autosaved version'})
}
export async function saveProjectVersion(ref,uid,label){
 return runTransaction(db,async transaction=>{
  const snap=await transaction.get(ref)
  if(!snap.exists())throw new Error('Project no longer exists.')
  return writeProjectVersion(transaction,ref,snap.data().data,{label,uid,revision:snap.data().revision||0})
 })
}
export async function restoreProjectVersion(ref,id,uid){
 const expected=await getDoc(ref)
 return runTransaction(db,async transaction=>{
  const current=await transaction.get(ref),version=await transaction.get(doc(ref,'versions',id))
  if(!current.exists()||!version.exists())throw new Error('Project or version no longer exists.')
  if(current.data().revision!==expected.data()?.revision)throw new Error('Someone edited this project during restore. Review the latest build and try again.')
  writeProjectVersion(transaction,ref,current.data().data,{label:'Backup before restore',uid,revision:current.data().revision||0})
  const saved=projectSaveData(version.data().data)
  transaction.update(ref,{...saved,revision:(current.data().revision||0)+1,updatedAt:serverTimestamp(),historyAt:serverTimestamp()})
 })
}
