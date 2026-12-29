import {hasUpdateGuards,prepareUpdate} from './releaseSafety.js'
import {useSyncExternalStore} from 'react'
import {doc,onSnapshot,setDoc} from './moderatedFirestore'
import {auth,db,watchAuth} from './firebase'
import {betaKey,releaseUserKey,cachedAccount,eligibleRelease,pendingReleases,safeUpdatePage,validateReleases} from './releasePolicy'
let state={uid:null,ready:false,enabled:false,saving:false,checking:false,error:'',manifest:window.__VEX_RELEASE__?.manifest||null,currentId:window.__VEX_RELEASE__?.id||null}
const listeners=new Set()
const publish=patch=>{state={...state,...patch};for(const listener of listeners)listener()}
const subscribe=fn=>{listeners.add(fn);return()=>listeners.delete(fn)}
export const useReleaseUpdates=()=>useSyncExternalStore(subscribe,()=>state,()=>state)
let started=false,reloading=false,preparing=false,lastActivity=Date.now()
async function applyWhenSafe(identityTransition=false){
  if(!state.ready||state.saving||!state.currentId||!state.manifest||state.error||reloading||preparing||document.hidden)return
  const next=eligibleRelease(state.manifest,state.enabled)
  if(next.id===state.currentId)return
  if(document.querySelector('input:focus,textarea:focus,[contenteditable="true"]:focus,[role="dialog"],dialog[open]'))return
  if(!safeUpdatePage(location.pathname)){
    // Never replace a live call/VR/simulator session. Editors opt in through save guards.
    if(/(?:^|\/)(call|@vr|simulator)(?:\/|$)/.test(location.pathname)||!hasUpdateGuards()||Date.now()-lastActivity<30000)return
    const activity=lastActivity,route=location.href,uid=state.uid
    preparing=true
    try{if(!await prepareUpdate()||lastActivity!==activity||location.href!==route||state.uid!==uid||document.hidden)return}
    catch{return}finally{preparing=false}
  }
  if(next.channel==='beta'){
    let cached;try{cached=cachedAccount(localStorage)}catch{}
    if(cached?.uid!==state.uid||!cached.enabled){publish({error:'Your preference is saved to your account, but this browser cannot store the release choice. Allow site storage to activate beta versions.'});return}
  }
  reloading=true;location.reload()
}
export async function checkForUpdates(){
  if(state.checking)return
  publish({checking:true,error:''})
  try{
    const response=await fetch('/releases.json',{cache:'no-store'})
    if(!response.ok)throw new Error('Unable to check for updates. Try again when online.')
    publish({manifest:validateReleases(await response.json())})
  }catch(error){publish({error:error.message})}
  finally{publish({checking:false});applyWhenSafe()}
}
export async function setAutomaticBetaUpdates(enabled){
  const uid=state.uid
  if(!uid||auth.currentUser?.uid!==uid||!state.ready)throw new Error('Sign in before changing update preferences.')
  publish({saving:true,error:''})
  try{
    await setDoc(doc(db,'users',uid),{automaticBetaUpdates:!!enabled},{merge:true})
    // A different account may have signed in while the write was pending.
    if(state.uid===uid){try{localStorage.setItem(betaKey(uid),String(!!enabled))}catch{};publish({enabled:!!enabled})}
  }catch(error){if(state.uid===uid)publish({error:`Could not save your update preference: ${error.message}`});throw error}
  finally{if(state.uid===uid)publish({saving:false});applyWhenSafe()}
}
export function startReleaseUpdates(){
  if(started)return;started=true
  let stopProfile=()=>{},generation=0
  watchAuth(user=>{
    const token=++generation;stopProfile();const uid=user?.uid||null
    let identityChanged=window.__VEX_RELEASE__?.uid!==uid
    publish({uid,ready:!uid,enabled:false,saving:false,error:''})
    try{uid?localStorage.setItem(releaseUserKey,uid):localStorage.removeItem(releaseUserKey)}catch{}
    if(!uid){applyWhenSafe(identityChanged);return}
    stopProfile=onSnapshot(doc(db,'users',uid),{includeMetadataChanges:true},snapshot=>{
      if(token!==generation)return
      if(snapshot.metadata.hasPendingWrites||snapshot.metadata.fromCache)return
      const enabled=snapshot.data()?.automaticBetaUpdates===true
      try{localStorage.setItem(betaKey(uid),String(enabled))}catch{}
      publish({enabled,ready:true,error:''});applyWhenSafe(identityChanged);identityChanged=false
    },error=>{if(token===generation)publish({ready:false,enabled:false,error:`Could not load your update preference: ${error.message}`})})
  })
  if(!state.currentId)return // Development builds have no deployed release to switch.
  for(const event of ['pointerdown','pointermove','keydown','input','wheel'])window.addEventListener(event,()=>{lastActivity=Date.now()},{passive:true})
  window.addEventListener('focus',checkForUpdates)
  window.addEventListener('online',checkForUpdates)
  setInterval(checkForUpdates,30000)
  setInterval(applyWhenSafe,3000)
}
export function updateSummary(snapshot=state){
  const current=snapshot.manifest?.releases.find(r=>r.id===snapshot.currentId)
  return {current,pending:pendingReleases(snapshot.manifest,snapshot.currentId)}
}
