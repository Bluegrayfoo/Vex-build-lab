// A previous request can be the first snapshot delivered from Firestore's cache.
// Only an authoritative server snapshot can establish replacement by another tab.
export function coachSnapshotState(snapshot,requestId){
 const data=snapshot.data()
 if(!data)return 'ignore'
 if(data.requestId===requestId)return 'current'
 return snapshot.metadata?.fromCache||snapshot.metadata?.hasPendingWrites?'ignore':'replaced'
}

export function watchCoachRequest({requestId,subscribe,signal,cancel,timeoutMs=240000}){
 return new Promise((resolve,reject)=>{
  let stop=()=>{},settled=false
  const finish=(error,result)=>{if(settled)return;settled=true;clearTimeout(timer);stop();signal.removeEventListener('abort',abort);error?reject(error):resolve(result)}
  const abort=()=>{cancel();finish(new DOMException('Cancelled','AbortError'))}
  const timer=setTimeout(()=>{cancel();finish(new Error('The worker timed out. No actions were applied.'))},timeoutMs)
  signal.addEventListener('abort',abort,{once:true})
  stop=subscribe(snapshot=>{
   const state=coachSnapshotState(snapshot,requestId)
   if(state==='ignore')return
   if(state==='replaced'){finish(new Error('This request was replaced in another window.'));return}
   const data=snapshot.data()
   if(data.status==='done'){try{finish(null,JSON.parse(data.result))}catch{finish(new Error('Invalid worker response.'))}}
   if(data.status==='error')finish(new Error(data.error||'The planner stopped.'))
   if(data.status==='cancelled')finish(new DOMException('Cancelled','AbortError'))
  },error=>finish(error))
  if(settled)stop()
  if(signal.aborted&&!settled)abort()
 })
}
