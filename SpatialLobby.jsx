import {Suspense,useEffect,useMemo,useRef,useState} from 'react'
import {Box3,CanvasTexture,Vector3,VideoTexture} from 'three'
import {useFrame} from '@react-three/fiber'
import {SpatialStage} from './SpatialStage'
import {Sign} from './SpatialWorkshop'
import {useVR,stripVRPath} from './vrState'
import {watchClassItems,addClassItem,updateClassItem} from './classroomFirebase'
import {listNotebooks,loadNotebook} from './notebookStorage'
import {galleryPage,galleryProject} from './galleryFirebase'
import {PartModel} from './Builder3D'
import catalog from './partsCatalog'
import {createMeeting,watchOrganizationMembers,watchOrganizationMeetings} from './firebase'
import {classroomPath} from './classroomModel'
import SpatialNotebookPage from './SpatialNotebookPage'
import SpatialBoard from './SpatialBoard'

export function Tile({title,text='',position,action}){
 const texture=useMemo(()=>{
  const c=document.createElement('canvas');c.width=768;c.height=480;const x=c.getContext('2d');x.fillStyle='#eeeade';x.beginPath();x.roundRect(0,0,768,480,36);x.fill();x.fillStyle='#23282c';x.font='bold 34px sans-serif'
  const wrap=(s,y,max)=>{let line='',rows=0;for(const word of String(s).split(/\s+/)){if(x.measureText(line+' '+word).width>688){x.fillText(line,40,y+rows*42);line=word;if(++rows>=max)return}else line+=(line?' ':'')+word}x.fillText(line,40,y+rows*42)}
  wrap(title,64,2);x.font='28px sans-serif';wrap(text,170,7);return new CanvasTexture(c)
 },[title,text])
 useEffect(()=>()=>texture.dispose(),[texture])
 return <mesh name={title} position={position} userData={{action}}><planeGeometry args={[.54,.34]}/><meshBasicMaterial map={texture} transparent toneMapped={false}/></mesh>
}
function CallVideo({stream,position}){
 const video=useMemo(()=>{const v=document.createElement('video');v.muted=true;v.autoplay=true;v.playsInline=true;return v},[])
 const texture=useMemo(()=>new VideoTexture(video),[video])
 useEffect(()=>{video.srcObject=stream;video.play().catch(()=>{});return()=>{video.pause();video.srcObject=null}},[video,stream])
 useEffect(()=>()=>texture.dispose(),[texture])
 return <mesh position={position}><planeGeometry args={[.65,.37]}/><meshBasicMaterial map={texture} toneMapped={false}/></mesh>
}
function Model({parts,position=[0,1.15,-.85],action}){
 const root=useRef(),content=useRef(),fitted=useRef(false)
 useEffect(()=>{fitted.current=false},[parts])
 useFrame(()=>{if(fitted.current||!content.current)return;let loaded=0;content.current.children.forEach(child=>{let found=false;child.traverse(o=>{if(o.isMesh)found=true});if(found)loaded++});if(loaded!==parts.length||!loaded)return
  content.current.position.set(0,0,0);content.current.scale.setScalar(1);root.current.updateWorldMatrix(true,true)
  const box=new Box3().setFromObject(content.current).applyMatrix4(root.current.matrixWorld.clone().invert()),size=box.getSize(new Vector3()),center=box.getCenter(new Vector3()),scale=.35/Math.max(size.x,size.y,size.z,.001)
  content.current.scale.setScalar(scale);content.current.position.copy(center.multiplyScalar(-scale));fitted.current=true
 })
 return <group ref={root} position={position} userData={{action}}><group ref={content}>{parts.map((p,i)=><group key={p.id||i} position={p.position||[0,0,0]} rotation={p.rotation||[0,0,0]}><Suspense fallback={null}><PartModel {...p} interactive={false} opacity={1}/></Suspense></group>)}</group></group>
}
export default function SpatialLobby(props){
 const state=useVR(),shell=state.shell||{},[screen,setScreen]=useState(()=>{const tab=stripVRPath(location.pathname).split('/').filter(Boolean).at(-1);return ({gallery:'Gallery',notebook:'Notebook',plan:'Plan',chat:'Chat',call:'Call',settings:'Settings',admin:'Admin',store:'Store',exercises:'Exercises',work:'Work',board:'Board',classroom:'Classrooms'})[tab]||'Projects'}),[room,setRoom]=useState(null),[items,setItems]=useState([]),[page,setPage]=useState(0),[detail,setDetail]=useState(null),[error,setError]=useState(''),[draft,setDraft]=useState(''),[speaking,setSpeaking]=useState(false),[deck,setDeck]=useState(null),[slide,setSlide]=useState(0)
 const speech=useRef(),request=useRef(0),[members,setMembers]=useState([]),[meetings,setMeetings]=useState([]),[invitees,setInvitees]=useState([])
 useEffect(()=>{if(!room)return;const a=watchOrganizationMembers(room.id,setMembers,e=>setError(e.message)),b=watchOrganizationMeetings(room.id,setMeetings,e=>setError(e.message));return()=>{a();b()}},[room?.id])
 useEffect(()=>{if(state.call)setScreen('Call')},[state.call?.meetingId])
 useEffect(()=>{const id=shell.route?.classroomId;if(id){setRoom(shell.organizations?.find(o=>o.id===id)||null);const tab=shell.route?.classroomTab||'chat';setScreen(tab[0].toUpperCase()+tab.slice(1))}},[shell.route?.classroomId,shell.route?.classroomTab,shell.organizations])
 const go=name=>{request.current++;setScreen(name);setPage(0);setDetail(null);setDeck(null);setDraft('');setError('')}
 useEffect(()=>()=>speech.current?.abort(),[])
 useEffect(()=>{
  setItems([]);setError('');let live=true
  const receive=rows=>{if(live)setItems(rows)},fail=e=>{if(live)setError(e.message)}
  const types={Chat:'classPosts',Plan:'classTasks',Work:'classWork',Board:'whiteboard'}
  if(types[screen]&&room){const unsub=watchClassItems(room.id,types[screen],receive,fail);return()=>{live=false;unsub()}}
  if(screen==='Notebook'&&shell.user)listNotebooks(shell.user.uid,room?.id||'').then(r=>{receive(r.entries);if(r.error)fail(new Error(r.error))}).catch(fail)
  if(screen==='Gallery')galleryPage().then(r=>receive(r.entries)).catch(fail)
  return()=>{live=false}
 },[screen,room?.id,shell.user?.uid])
 const dictate=()=>{
  const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition
  if(!Recognition){setError('This browser does not provide dictation. Existing content is still available.');return}
  speech.current?.abort();const recognition=new Recognition();speech.current=recognition;recognition.lang='en-US';recognition.onresult=e=>setDraft(e.results[0][0].transcript);recognition.onerror=e=>{setError(e.error);setSpeaking(false)};recognition.onend=()=>setSpeaking(false);setSpeaking(true);recognition.start()
 }
 const send=async()=>{if(!draft.trim()||!room||!shell.user)return;try{
  await addClassItem(room.id,screen==='Chat'?'classPosts':'classTasks',screen==='Chat'?{text:draft,attachments:[],authorUid:shell.user.uid,authorName:shell.username,announcement:false}:{title:draft,status:'todo',dueDate:'',assigneeUid:shell.user.uid,authorUid:shell.user.uid,authorName:shell.username});setDraft('')
 }catch(e){setError(e.message)}}
 const open=async item=>{setDetail(item);setError('');const token=++request.current
  try{if(screen==='Notebook'){const row=await loadNotebook(shell.user.uid,item.id,room?.id||'');if(request.current===token){setDeck(row?.deck);setSlide(0)}}
   if(screen==='Gallery'){const project=await galleryProject(item.id);if(request.current===token)setDetail(project)}
  }catch(e){if(request.current===token)setError(e.message)}
 }
 let rows=items
 if(screen==='Projects')rows=shell.projects||[]
 if(screen==='Classrooms')rows=shell.organizations||[]
 if(screen==='Store')rows=catalog
 if(screen==='Exercises')rows=shell.assignedExercises||[]
 if(screen==='Admin')rows=shell.isAdmin?shell.issues||[]:[]
 if(screen==='Notifications')rows=state.alerts||shell.notifications||[]
 if(screen==='Code')rows=state.workspace?.programs||[]
 if(screen==='Call'||screen==='Board')rows=[]
 const pageSize=screen==='Projects'?3:6
 const menus=['Projects','Classrooms','Gallery','Notebook','Store','Settings','Notifications',...(room?['Chat','Board','Plan','Work','Exercises','Call']:[]),...(shell.isAdmin?['Admin']:[])]
 const choose=item=>{
  if(screen==='Projects'){shell.openProject?.(item);return}
  if(screen==='Classrooms'){setRoom(item);go('Chat');return}
  open(item)
 }
 return <SpatialStage {...props} title={room?`${room.name} · ${screen}`:`Build Lab · ${screen}`}>
  {state.tutorial?<><Tile title={state.tutorial.lesson?.title||'Opening workspace'} text={state.tutorial.error||state.tutorial.lesson?.body||'Checking your tutorial assignment…'} position={[0,1.55,-1]}/><Tile title="Required tutorial" text={state.tutorial.lesson?.instructions?.join(' · ')||''} position={[0,1.15,-1]}/><Sign text={state.tutorial.busy?'Saving…':state.tutorial.loading?'Retry':'Next lesson'} position={[0,.87,-.8]} action={()=>{if(state.tutorial.busy)return;(state.tutorial.next||state.tutorial.retry)?.()}}/></>:<>
  {!shell.user&&<Tile title={shell.user===undefined?'Loading account…':'Sign in before entering VR'} text="Exit the immersive session to sign in securely in the browser. Your password is never displayed in the VR scene." position={[0,1.4,-1]} />}
  {shell.user&&<>
   <group position={[.97,1.65,-.8]} rotation={[0,-.6,0]}>{menus.map((name,i)=><Sign key={name} text={name} color={name===screen?'#b05f31':['#397e86','#7956a6','#55864a','#a47b30'][i%4]} position={[0,-i*.085,0]} width={.34} action={()=>go(name)}/>)}</group>
   <group>
   {!detail&&rows.slice(page*pageSize,page*pageSize+pageSize).map((item,i)=>screen==='Projects'?<group key={item.id}>
    <Model parts={item.data?.placed||[]} position={[(i-1)*.58,1.3,-1.05]} action={()=>choose(item)}/><mesh position={[(i-1)*.58,1.05,-1.05]} userData={{action:()=>choose(item)}}><cylinderGeometry args={[.22,.22,.006,64]}/><meshStandardMaterial color="#aab8bb" transparent opacity={.25}/></mesh><Sign text={item.name} position={[(i-1)*.58,.96,-.82]} width={.5} action={()=>choose(item)}/>
   </group>:<Tile key={item.id||i} title={item.name||item.title||item.authorName||item.projectName||item.goal||'Item'} text={item.text||item.description||item.instructions||item.message||item.report||item.status||''} position={[(i%2-.5)*.59,1.55-Math.floor(i/2)*.39,-1.05]} action={()=>choose(item)}/>)}
   {!detail&&rows.length>pageSize&&<><Sign text="Previous" position={[-.3,.63,-1.05]} action={()=>setPage(p=>Math.max(0,p-1))}/><Sign text={`${page+1} / ${Math.ceil(rows.length/pageSize)}`} position={[0,.63,-1.05]} width={.18}/><Sign text="Next" position={[.3,.63,-1.05]} action={()=>setPage(p=>Math.min(Math.ceil(rows.length/pageSize)-1,p+1))}/></>}
   {detail&&<>{deck?<SpatialNotebookPage deck={deck} index={slide}/>:<Tile title={detail.name||detail.title||detail.authorName||'Details'} text={detail.text||detail.instructions||detail.description||detail.report||detail.message||''} position={[0,1.55,-1]}/>}<Sign text="Back" position={[-.3,deck?.78:1.27,-.85]} action={()=>{setDetail(null);setDeck(null)}}/>
    {deck&&<><Sign text="Previous page" position={[0,.78,-.85]} width={.25} action={()=>setSlide(v=>Math.max(0,v-1))}/><Sign text="Next page" position={[.3,.78,-.85]} width={.25} action={()=>setSlide(v=>Math.min(deck.slides.length-1,v+1))}/></>}
    {screen==='Plan'&&<Sign text={`Status: ${detail.status||'todo'}`} position={[.2,1.27,-.85]} action={async()=>{try{const status={todo:'doing',doing:'done',done:'todo'}[detail.status||'todo'];await updateClassItem(room.id,'classTasks',detail.id,{status});setDetail({...detail,status})}catch(e){setError(e.message)}}}/ >}
    {screen==='Store'&&<Model parts={[detail]}/>}
    {screen==='Gallery'&&detail.data&&<Model parts={detail.data.placed||[]}/>}
   </>}
   {screen==='Board'&&room&&<SpatialBoard room={room} items={items} user={shell.user} username={shell.username} onError={setError}/>}
   {screen==='Projects'&&!detail&&<Sign text="New build" position={[.7,1.55,-.8]} width={.25} action={()=>shell.createProject?.('VR build')}/>}
   {['Chat','Plan'].includes(screen)&&room&&<><Sign text={speaking?'Listening…':'Dictate'} position={[.7,1.55,-.8]} width={.25} action={dictate}/>{draft&&<><Tile title="Review before sending" text={draft} position={[.72,1.25,-.8]}/><Sign text="Send" position={[.6,1,-.8]} width={.18} action={send}/><Sign text="Discard" position={[.85,1,-.8]} width={.18} action={()=>setDraft('')}/></>}</>}
   {screen==='Settings'&&<><Sign text={`Drag to snap: ${props.snap?'On':'Off'}`} position={[0,1.5,-.85]} width={.5} action={props.toggleSnap}/><Tile title="Move the whole robot" text="Hold both grips. Turn your hands to rotate, move them together to reposition, or spread them to enlarge the view. Saved parts keep their actual sizes." position={[0,1.15,-.85]}/></>}
   {screen==='Call'&&(state.call?<>
    {Object.entries(state.call.streams).map(([uid,stream],i)=><group key={uid}><CallVideo stream={stream} position={[(i%2-.5)*.75,1.5-Math.floor(i/2)*.5,-1]}/><Sign text={state.call.participants[uid]?.username||'Participant'} position={[(i%2-.5)*.75,1.26-Math.floor(i/2)*.5,-1]} width={.65}/></group>)}
    <Sign text={state.call.muted?'Unmute':'Mute'} position={[-.2,.7,-.8]} action={state.call.toggleMute}/><Sign text="Leave call" position={[.2,.7,-.8]} action={state.call.leave}/>{state.call.error&&<Sign text={state.call.error} position={[0,.6,-.8]} width={1.1}/>}
   </>:<>
    {members.filter(m=>m.uid!==shell.user.uid).slice(0,6).map((m,i)=><Sign key={m.uid} text={`${invitees.includes(m.uid)?'✓ ':''}${m.username}`} position={[0,1.6-i*.1,-.9]} width={.6} action={()=>setInvitees(ids=>ids.includes(m.uid)?ids.filter(id=>id!==m.uid):[...ids,m.uid])}/>)}
    <Sign text="Call selected people" position={[0,.85,-.8]} width={.6} action={async()=>{if(!invitees.length)return;try{const id=await createMeeting(room.id,{uid:shell.user.uid,username:shell.username},members.filter(m=>invitees.includes(m.uid)));shell.navigate(classroomPath(room.id,'call',id))}catch(e){setError(e.message)}}}/>
    {meetings.filter(m=>m.status!=='ended'&&m.attendeeUids?.includes(shell.user.uid)).slice(0,2).map((m,i)=><Sign key={m.id} text={`Join ${m.hostUsername}'s call`} position={[.65,1.5-i*.12,-.9]} width={.45} action={()=>shell.navigate(classroomPath(room.id,'call',m.id))}/>)}
   </>)}
   {!rows.length&&!detail&&!['Settings','Call','Board'].includes(screen)&&<Sign text={error||'Nothing here yet'} position={[0,1.4,-.9]} width={.7}/ >}
   </group>
  </>}
  {(error||shell.error)&&<Sign text={error||shell.error} position={[0,.5,-.8]} width={1.3}/ >}
  </>}
 </SpatialStage>
}
