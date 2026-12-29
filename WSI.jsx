import {createContext,useContext,useEffect,useRef,useState} from 'react'
import {doc,onSnapshot} from './moderatedFirestore'
import {watchAuth,loadAccount,checkAdmin,db} from './firebase'
import {MAX_SCAN_BYTES,validateScan} from './wsiModel'
import {scanStorage} from './wsiStorage'
import './WSI.css'

const WSIContext=createContext(null)
export function WSIProvider({children}) {
  const [access,setAccess]=useState({loading:true,user:null,admin:false})
  const [saved,setSaved]=useState(null),[preview,setPreview]=useState(''),[storageError,setStorageError]=useState('')
  const generation=useRef(0)
  const authorizedUID=useRef('')
  useEffect(()=>{
    let stopRole=()=>{},revision=0,alive=true
    const stop=watchAuth(user=>{
      const current=++revision
      stopRole();authorizedUID.current='';generation.current++;setSaved(null);setStorageError('')
      setAccess({loading:!!user,user,admin:false})
      if(!user)return
      let check=0
      stopRole=onSnapshot(doc(db,'admins','UmCuhyWNA94CA1PhAtta'),async()=>{
        const ticket=++check
        try{
          const account=await loadAccount(user.uid),admin=await checkAdmin(user,account)
          if(!alive||current!==revision||ticket!==check)return
          authorizedUID.current=admin?user.uid:''
          if(!admin){generation.current++;setSaved(null)}
          setAccess({loading:false,user,admin,username:account?.username||'Admin'})
        }catch{
          if(alive&&current===revision&&ticket===check){authorizedUID.current='';generation.current++;setSaved(null);setAccess({loading:false,user,admin:false})}
        }
      },()=>{if(alive&&current===revision){authorizedUID.current='';generation.current++;setSaved(null);setAccess({loading:false,user,admin:false})}})
    })
    return()=>{alive=false;revision++;authorizedUID.current='';stop();stopRole()}
  },[])
  useEffect(()=>{
    if(!access.admin)return
    let active=true
    const ticket=generation.current
    scanStorage(access.user.uid).then(record=>{if(active&&ticket===generation.current)setSaved(record||null)}).catch(error=>{if(active)setStorageError(error.message)})
    return()=>{active=false}
  },[access.admin,access.user?.uid])
  useEffect(()=>{
    if(!access.admin||!saved?.preview)return
    const url=URL.createObjectURL(saved.preview)
    // Publish the externally allocated URL; cleanup revokes that exact resource.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPreview(url)
    return()=>URL.revokeObjectURL(url)
  },[access.admin,saved?.preview])
  const enabled=access.admin&&saved?.enabled&&!!saved.preview
  useEffect(()=>{
    document.documentElement.classList.toggle('wsi-on',!!enabled)
    return()=>document.documentElement.classList.remove('wsi-on')
  },[enabled])
  async function save(record) {
    if(!access.admin||authorizedUID.current!==access.user?.uid)throw new Error('Administrator access is required.')
    const ticket=++generation.current
    await scanStorage(access.user.uid,record?'put':'delete',record)
    if(ticket===generation.current&&authorizedUID.current===access.user.uid){setSaved(record);setStorageError('')}
  }
  return <WSIContext.Provider value={{...access,saved,preview,save,storageError}}>
    {enabled&&<div className="wsi-surroundings" style={{backgroundImage:`url("${preview}")`}} aria-hidden="true"/>}
    {children}
    {enabled&&<button className="wsi-stop" onClick={()=>{setSaved(current=>({...current,enabled:false}));save({...saved,enabled:false}).catch(error=>setStorageError(error.message))}}>W-SI · Turn off</button>}
  </WSIContext.Provider>
}

export default function WSISettings() {
  const context=useContext(WSIContext)
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[eye,setEye]=useState(null)
  const operation=useRef(0)
  useEffect(()=>()=>{operation.current++},[])
  if(!context||context.loading)return <section className="wsi-settings"><p>Checking administrator access…</p></section>
  const {admin,saved,preview,save,storageError}=context
  if(!admin)return <section className="wsi-settings"><h1>Settings</h1><p>W-SI is an administrator-only experiment.</p><a href="/">Return to Build Lab to sign in</a></section>
  const currentEye=eye||saved?.eye||saved?.scan.eye||[0,0,.45]
  async function renderAndSave(scan,viewpoint) {
    const ticket=++operation.current
    setBusy(true);setError('');setNotice('Reconstructing the saved view…')
    try{
      const {renderSurroundings}=await import('./wsiRender')
      const picture=await renderSurroundings(scan,viewpoint)
      if(ticket!==operation.current)return
      await save({scan,eye:viewpoint,preview:picture,enabled:false})
      setEye(viewpoint);setNotice('View saved. Inspect the preview before enabling W-SI.')
    }catch(e){if(ticket===operation.current){setError(e.message);setNotice('')}}
    finally{if(ticket===operation.current)setBusy(false)}
  }
  async function importFile(event) {
    const file=event.target.files?.[0];event.target.value=''
    if(!file)return
    setError('');setBusy(true)
    try{
      if(file.size>MAX_SCAN_BYTES)throw new Error('Choose a scan smaller than 32 MB.')
      const scan=validateScan(JSON.parse(await file.text()))
      await renderAndSave(scan,scan.eye)
    }catch(e){setError(e.message)}finally{setBusy(false)}
  }
  async function enable() {
    try{await save({...saved,enabled:!saved.enabled})}catch(e){setError(e.message)}
  }
  return <section className="wsi-settings">
    <span className="wsi-tag">ADMIN EXPERIMENT</span><h1>Website–Surroundings Integration</h1>
    <p>Import a saved room scan and view Build Lab over a reconstructed, fixed perspective.</p>
    <div className="wsi-panel"><h2>1. Scan on your iPad</h2>
      <p>Run <strong>native.swift</strong> in an iOS Xcode project. Measure your screen and camera offsets, scan the area, return the iPad to its final position, and tap <strong>Done · Save scan</strong>.</p>
      <a href="/downloads/native.swift" download>Download native.swift</a>
      <p>In the generated app’s WindowGroup, use <code>NativeWSIView()</code>. Add <code>NSCameraUsageDescription</code> in the target’s Info settings. Requires a physical LiDAR-equipped iPad and iPadOS 16 or later.</p>
    </div>
    <div className="wsi-panel"><h2>2. Receive your scan</h2>
      <label className="wsi-file">Import .wsi.json from Files<input type="file" accept=".json,application/json" disabled={busy} onChange={importFile}/></label>
      <p>Up to 32 MB. Room images and depth stay in this browser’s local storage, separated by account. They are not published to the gallery or uploaded to Firebase. Importing replaces your previous local scan.</p>
    </div>
    {(error||storageError)&&<p role="alert">{error||storageError}</p>}
    {notice&&<p role="status">{notice}</p>}
    {saved&&<div className="wsi-panel"><h2>3. Preview and enable</h2>
      <p>{saved.scan.frames.length} captured views · screen {Math.round(saved.scan.screenWidth*1000)} × {Math.round(saved.scan.screenHeight*1000)} mm</p>
      {preview&&<img className="wsi-preview" src={preview} alt="Reconstructed room from the calibrated viewing position"/>}
      <p>Gray gaps are unobserved surfaces. This does not track device movement, your eyes, or changes in the room. Keep the same device position, orientation, and centered viewing position. Browser chrome and window size affect alignment. This is an approximation, not a seamless transparent display.</p>
      <div className="wsi-adjustments">{['Eye left/right','Eye down/up','Eye distance'].map((label,index)=><label key={label}>{label} · {Math.round(currentEye[index]*1000)} mm<input type="range" min={index===2?150:-300} max={index===2?1500:300} step="5" value={currentEye[index]*1000} disabled={busy} onChange={e=>setEye(currentEye.map((v,i)=>i===index?Number(e.target.value)/1000:v))}/></label>)}</div>
      <div className="wsi-actions"><button disabled={busy} onClick={()=>renderAndSave(saved.scan,currentEye)}>Rebuild preview</button>
        <button disabled={busy} onClick={enable}>{saved.enabled?'Disable W-SI':'Enable W-SI on all pages'}</button>
        <button disabled={busy} onClick={async()=>{try{await save(null);setEye(null);setNotice('Local scan deleted.')}catch(e){setError(e.message)}}}>Delete local scan</button></div>
      <p>Preview adjustments take effect after Rebuild preview. Captured textures preserve the recorded lighting; live light matching is not implemented.</p>
    </div>}
  </section>
}
