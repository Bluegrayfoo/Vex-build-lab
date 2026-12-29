import {useEffect,useRef,useState} from 'react'
import {db,markNotificationRead,watchAuth,watchNotifications,watchOrganizationMessages,watchOrganizations} from './firebase'
import {doc,onSnapshot} from './moderatedFirestore'
import {watchClassItems} from './classroomFirebase'
import {isVRPath,vrPath,updateVR} from './vrState'
import {newMessages,notificationPath} from './notificationModel'
import './GlobalNotifications.css'
export default function GlobalNotifications({CallCenter}){
 const [user,setUser]=useState(null),[account,setAccount]=useState(null),[organizations,setOrganizations]=useState([]),[notices,setNotices]=useState([]),[messages,setMessages]=useState([]),[open,setOpen]=useState(false),[toast,setToast]=useState(null),[error,setError]=useState(''),[permission,setPermission]=useState(()=>globalThis.Notification?.permission||'unsupported')
 useEffect(()=>{if(isVRPath(location.pathname))updateVR({alerts:[...messages,...notices].filter(n=>!n.read)})},[messages,notices])
 const notifyRef=useRef(),timer=useRef(),native=useRef(new Set()),uid=user?.uid
 const memberships=organizations.filter(o=>(account?.organizationIds||[]).includes(o.id)||o.ownerUid===uid),membershipKey=memberships.map(o=>o.id).sort().join(',')
 const navigate=path=>{const target=isVRPath(location.pathname)?vrPath(path):location.pathname.startsWith('/testers')?`/testers${path}`:path;window.history.pushState(null,'',target);window.dispatchEvent(new PopStateEvent('popstate'));setOpen(false);setToast(null)}
 notifyRef.current=item=>{
  setToast(item);clearTimeout(timer.current);timer.current=setTimeout(()=>setToast(null),8000)
  if(document.visibilityState==='hidden'&&globalThis.Notification?.permission==='granted'){
   try{const n=new Notification(item.title,{body:item.message,tag:item.id,icon:'/favicon.ico'});native.current.add(n);n.onclick=()=>{window.focus();navigate(notificationPath(item));n.close()};n.onclose=()=>native.current.delete(n);setTimeout(()=>n.close(),15000)}catch{/* In-app alerts remain available when native notifications are unsupported. */}
  }
 }
 useEffect(()=>watchAuth(next=>{setUser(next);setAccount(null);setNotices([]);setMessages([]);setToast(null)}),[])
 useEffect(()=>uid?onSnapshot(doc(db,'users',uid),snapshot=>setAccount(snapshot.data()),e=>setError(e.message)):undefined,[uid])
 useEffect(()=>uid?watchOrganizations(setOrganizations):undefined,[uid])
 useEffect(()=>{
  if(!uid)return
  let previous=null
  return watchNotifications(uid,items=>{setNotices(items);for(const item of items)if(previous&&!previous.has(item.id)&&!item.read)notifyRef.current(item);previous=new Set(items.map(x=>x.id))},e=>setError(e.message))
 },[uid])
 useEffect(()=>{
  if(!uid)return
  const stops=[],replyStops=new Map()
  for(const room of memberships)for(const kind of ['messages','classPosts']){
   let previous=null
   const receive=items=>{
    const next=newMessages(previous,items,uid);previous=next.ids
    for(const message of next.fresh){
     const item={id:`${room.id}/${kind}/${message.id}`,type:'message',organizationId:room.id,title:`${message.senderUsername||message.authorName||'Classmate'} · ${room.name}`,message:message.text||'Shared a file or project',read:false,local:true}
     setMessages(old=>[item,...old].slice(0,100));notifyRef.current(item)
    }
    if(kind==='classPosts'){
     const keep=new Set(items.map(p=>`${room.id}/${p.id}`))
     for(const [key,stop] of replyStops)if(key.startsWith(`${room.id}/`)&&!keep.has(key)){stop();replyStops.delete(key)}
     for(const post of items){const key=`${room.id}/${post.id}`;if(replyStops.has(key))continue;let seen=null
      replyStops.set(key,watchClassItems(room.id,`classPosts/${post.id}/replies`,replies=>{
       const changes=newMessages(seen,replies,uid);seen=changes.ids
       for(const reply of changes.fresh){const item={id:`${key}/replies/${reply.id}`,type:'message',organizationId:room.id,title:`${reply.authorName||'Classmate'} replied · ${room.name}`,message:reply.text||'New reply',read:false,local:true};setMessages(old=>[item,...old].slice(0,100));notifyRef.current(item)}
      },e=>setError(e.message)))
     }
    }
   }
   stops.push(kind==='messages'?watchOrganizationMessages(room.id,receive,e=>setError(e.message)):watchClassItems(room.id,kind,receive,e=>setError(e.message)))
  }
  return()=>{stops.forEach(stop=>stop());for(const stop of replyStops.values())stop()}
 },[uid,membershipKey])
 useEffect(()=>{const incoming=e=>notifyRef.current(e.detail);window.addEventListener('vex-incoming-call',incoming);return()=>{window.removeEventListener('vex-incoming-call',incoming);clearTimeout(timer.current);for(const n of native.current)n.close()}},[])
 if(!user)return null
 const unread=[...messages,...notices].filter(n=>!n.read)
 const dismiss=async item=>{if(item.local)setMessages(old=>old.map(n=>n.id===item.id?{...n,read:true}:n));else try{await markNotificationRead(uid,item.id)}catch(e){setError(e.message)}}
 const enable=async()=>{if(!globalThis.Notification)return;try{setPermission(await Notification.requestPermission())}catch(e){setError(e.message)}}
 return <><div className="global-notifications"><button aria-label={`Notifications, ${unread.length} unread`} aria-expanded={open} onClick={()=>setOpen(!open)}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M5 17h14l-2-3V9a5 5 0 0 0-10 0v5zM10 21h4"/></svg> Notifications {unread.length>0&&<b>{unread.length}</b>}</button>{open&&<section aria-label="Notifications"><h2>Notifications</h2><p>Messages and calls follow you across Build Lab, including VR.</p>{permission==='default'&&<button onClick={enable}>Enable browser notifications</button>}{permission==='denied'&&<p>Browser notifications are blocked. In-app alerts still work.</p>}{permission==='granted'&&<small>Browser notifications enabled while Build Lab is open.</small>}{error&&<p role="alert">{error}</p>}{unread.map(item=><article key={item.id}><strong>{item.title||'Build Lab'}</strong><p>{item.message}</p>{item.organizationId&&<button onClick={()=>{dismiss(item);navigate(notificationPath(item))}}>Open</button>}<button onClick={()=>dismiss(item)}>Dismiss</button></article>)}{!unread.length&&<p>You’re caught up.</p>}</section>}{toast&&!open&&<aside role="status"><strong>{toast.title}</strong><p>{toast.message}</p><button onClick={()=>navigate(notificationPath(toast))}>Open</button><button onClick={()=>setToast(null)}>Dismiss</button></aside>}</div><CallCenter organizations={memberships} user={user} username={account?.username||''} onJoin={m=>navigate(notificationPath({...m,type:'call'}))}/></>
}
