import {useSyncExternalStore} from 'react'
import {doc,onSnapshot,setDoc} from './moderatedFirestore'
import {auth,db,watchAuth} from './firebase'
import {setHalloweenEnabled,isChristmasSeason} from './seasonalTheme'
const season=isChristmasSeason()?'christmas':'halloween'
const preferenceField=`${season}ThemeEnabled`
let state={season,uid:null,enabled:true,ready:false,saving:false,error:''},started=false
const listeners=new Set()
const publish=patch=>{state={...state,...patch};setHalloweenEnabled(state.enabled);for(const listener of listeners)listener()}
const subscribe=fn=>{listeners.add(fn);return()=>listeners.delete(fn)}
export const useThemePreference=()=>useSyncExternalStore(subscribe,()=>state,()=>state)
const key=uid=>`vex-${season}:${uid||'guest'}`
function cached(uid){try{return localStorage.getItem(key(uid))!=='false'}catch{return true}}
function cache(uid,enabled){try{localStorage.setItem(key(uid),String(enabled))}catch{}}
export function startThemePreferences(){
 if(started)return;started=true
 let generation=0,stop=()=>{}
 watchAuth(user=>{
  const token=++generation;stop();const uid=user?.uid||null
  publish({uid,enabled:cached(uid),ready:!uid,saving:false,error:''})
  if(!uid)return
  stop=onSnapshot(doc(db,'users',uid),{includeMetadataChanges:true},snapshot=>{
   if(token!==generation||snapshot.metadata.hasPendingWrites||state.saving)return
   const enabled=snapshot.data()?.[preferenceField]!==false
   cache(uid,enabled);publish({enabled,ready:true,error:''})
  },error=>{if(token===generation)publish({ready:false,error:`Could not load theme preference: ${error.message}`})})
 })
}
export async function setThemePreference(enabled){
 const {uid,enabled:previous}=state
 if(!state.ready||state.saving||uid!==(auth.currentUser?.uid||null))return
 publish({enabled:!!enabled,saving:true,error:''})
 try{
  if(uid)await setDoc(doc(db,'users',uid),{[preferenceField]:!!enabled},{merge:true})
  cache(uid,!!enabled)
 }catch(error){if(state.uid===uid)publish({enabled:previous,error:`Could not save theme preference: ${error.message}`})}
 finally{if(state.uid===uid)publish({saving:false})}
}
