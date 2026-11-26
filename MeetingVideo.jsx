import {useEffect,useRef,useState} from 'react'
export default function MeetingVideo({stream,muted=false,label,self,screen=false,cameraOff=false,onRetry}){
 const video=useRef(null),[blocked,setBlocked]=useState(false),[unavailable,setUnavailable]=useState(false)
 const play=()=>video.current?.play()?.then(()=>setBlocked(false)).catch(()=>setBlocked(true))
 useEffect(()=>{
  const element=video.current;let live=true
  element.muted=muted;element.srcObject=stream
  const update=()=>{if(live)setUnavailable(!stream?.getVideoTracks().some(t=>t.readyState==='live'&&t.enabled&&!t.muted))}
  const tracks=stream?.getTracks()||[]
  tracks.forEach(t=>{t.addEventListener('ended',update);t.addEventListener('mute',update);t.addEventListener('unmute',update)})
  stream?.addEventListener('addtrack',update);stream?.addEventListener('removetrack',update)
  update();element.play()?.then(()=>{if(live)setBlocked(false)}).catch(()=>{if(live)setBlocked(true)})
  return()=>{live=false;tracks.forEach(t=>{t.removeEventListener('ended',update);t.removeEventListener('mute',update);t.removeEventListener('unmute',update)});stream?.removeEventListener('addtrack',update);stream?.removeEventListener('removetrack',update);element.srcObject=null}
 },[stream,muted,cameraOff])
 return <article className={`meeting-tile ${screen?'screen-share-tile':''}`}>
  <video ref={video} autoPlay playsInline muted={muted}/>
  {(cameraOff||unavailable||blocked)&&<section className="meeting-media-status"><span>{cameraOff?'Camera off':unavailable?'Camera video unavailable':'Playback paused by your browser'}</span>{blocked&&<button onClick={play}>Play audio / video</button>}{self&&onRetry&&(cameraOff||unavailable)&&<button onClick={onRetry}>Start camera</button>}</section>}
  <div><i>{screen?'□':label?.slice(0,1).toUpperCase()}</i><span>{label}{self&&!screen?' (you)':''}</span></div>
 </article>
}
