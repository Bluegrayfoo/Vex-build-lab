import {doc,getDoc,onSnapshot,runTransaction,serverTimestamp} from './moderatedFirestore'
import {db} from './firebase'
import {watchCoachRequest} from './roboCoachRequestWatch.js'
export async function requestCoachPlan({user,tokens,assembly,signal,conversation=[]}){
 if(!user)throw new Error('Sign in to use RoboCoach.')
 if(signal.aborted)throw new DOMException('Cancelled','AbortError')
 const worker=(await getDoc(doc(db,'roboCoachWorker','status'))).data()
 if(!worker?.online||worker.lastSeen?.toMillis()<Date.now()-65000)throw new Error('The RoboCoach worker is offline. Start or restart the local testers worker on your computer.')
 const payload=JSON.stringify({tokens,assembly,conversation})
 if(payload.length>500000)throw new Error('This assembly is too large for a single RoboCoach request.')
 const ref=doc(db,'roboCoachRequests',user.uid),requestId=crypto.randomUUID()
 await runTransaction(db,async tx=>{
  const previous=(await tx.get(ref)).data()
  if(['queued','processing'].includes(previous?.status)&&previous.createdAt?.toMillis()>Date.now()-300000)throw new Error('You already have a RoboCoach request running.')
  tx.set(ref,{ownerUid:user.uid,requestId,status:'queued',payload,createdAt:serverTimestamp()})
 })
 const cancel=()=>runTransaction(db,async tx=>{const d=(await tx.get(ref)).data();if(d?.requestId===requestId&&['queued','processing'].includes(d.status))tx.update(ref,{status:'cancelled'})}).catch(()=>{})
 return watchCoachRequest({requestId,signal,cancel,subscribe:(next,error)=>onSnapshot(ref,{includeMetadataChanges:true},next,error)})
}
