// getUserMedia is not abortable. Dispose of streams that arrive after timeout/leave.
export function requestMeetingMedia(devices,constraints,{timeout=20000,signal}={}){
 return new Promise((resolve,reject)=>{
  let settled=false
  const finish=(error,stream)=>{if(settled){stream?.getTracks().forEach(t=>t.stop());return}settled=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);error?reject(error):resolve(stream)}
  const abort=()=>finish(Object.assign(new Error('Media request cancelled'),{name:'AbortError'}))
  const timer=setTimeout(()=>finish(new Error('Camera or microphone permission timed out.')),timeout)
  if(signal?.aborted){abort();return}
  signal?.addEventListener('abort',abort,{once:true})
  Promise.resolve().then(()=>devices.getUserMedia(constraints)).then(stream=>finish(null,stream),error=>finish(error))
 })
}
export function collectRemoteTrack(stream,track){
 if(!stream.getTracks().some(item=>item.id===track.id))stream.addTrack(track)
 return stream
}
