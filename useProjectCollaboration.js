import {registerUpdateGuard} from './releaseSafety.js'
import {writeAutosaveVersions} from './projectVersions.js'
import {useCallback,useEffect,useRef,useState} from 'react'
import {collection,deleteDoc,doc,onSnapshot,runTransaction,serverTimestamp,setDoc} from './moderatedFirestore'
import {db} from './firebase'
import {newId} from './browserCompat'
import {projectSaveData} from './projectSaveData'
import {applyProjectDelta,projectDelta} from './projectCollaborationModel'
import {remotePeers} from './collaborationPointers'
const sharedState=value=>Object.fromEntries(['placed','attachments','steps','simulator','coding','groups'].filter(k=>value[k]!==undefined).map(k=>[k,value[k]]))

export default function useProjectCollaboration({project,user,username,value,onRemote,onSaved,disabled,mode}){
  const [status,setStatus]=useState('CONNECTING…'),[peers,setPeers]=useState([])
  const session=useRef(newId()),engine=useRef(null),callbacks=useRef({onRemote,onSaved}),latest=useRef(value)
  const currentMode=useRef(mode);currentMode.current=mode
  callbacks.current={onRemote,onSaved};latest.current=sharedState(value)
  const owner=project.ownerUid||user?.uid
  useEffect(()=>{
    if(disabled||!owner||!user?.uid)return
    let alive=true
    const ref=doc(db,'users',owner,'projects',project.id),presence=collection(ref,'presence'),self=doc(presence,session.current)
    const state={rendered:latest.current,remote:latest.current,revision:0,queue:[],sending:[],promise:null,ready:false,pointer:null,mode:currentMode.current,lastPointer:0,retryAt:0}
    const report=e=>{if(alive)setStatus(`SYNC ERROR: ${e.message}`)}
    const publish=()=>{const merged=[...state.sending,...state.queue].reduce(applyProjectDelta,state.remote);const delta=projectDelta(state.rendered,merged);state.rendered=merged;latest.current=merged;if(alive&&delta)callbacks.current.onRemote(merged,delta)}
    state.capture=()=>{const delta=projectDelta(state.rendered,latest.current);if(delta){state.queue.push(delta);state.rendered=latest.current;if(alive)setStatus('SYNCING…')}}
    state.flush=async()=>{
      state.capture()
      if(state.promise){const ok=await state.promise;if(!ok)return false;if(state.queue.length)return state.flush();return true}
      if(!state.ready)return false
      if(!state.queue.length)return true
      state.sending=state.queue;state.queue=[]
      state.promise=runTransaction(db,async transaction=>{
        const snap=await transaction.get(ref)
        if(!snap.exists())throw new Error('This project was deleted.')
        const merged=state.sending.reduce(applyProjectDelta,snap.data().data||{})
        const saved=projectSaveData(merged)
        if(saved.sizeBytes>1048576)throw new Error('Project exceeds the 1 MB save limit.')
        const revision=(snap.data().revision||0)+1
        writeAutosaveVersions(transaction,ref,snap.data(),saved.data,{uid:user.uid,revision})
        transaction.update(ref,{...saved,revision,updatedAt:serverTimestamp(),historyAt:serverTimestamp()})
        return {...saved,revision}
      }).then(saved=>{
        state.capture();if(saved.revision>=state.revision){state.remote=sharedState(saved.data);state.revision=saved.revision}state.sending=[];publish()
        if(alive){setStatus(state.queue.length?'SYNCING…':'LIVE · SAVED');callbacks.current.onSaved?.(saved)}
        return true
      }).catch(e=>{state.queue=[...state.sending,...state.queue];state.sending=[];state.retryAt=Date.now()+5000;report(e);return false}).finally(()=>{state.promise=null})
      return state.promise
    }
    state.presence=()=>setDoc(self,{uid:user.uid,name:String(username||'Builder').slice(0,100),point:state.pointer,pointerSpace:'viewport',mode:state.mode,updatedAt:serverTimestamp()}).catch(report)
    engine.current=state
    const unsubscribe=onSnapshot(ref,{includeMetadataChanges:true},snap=>{
      if(snap.metadata.hasPendingWrites)return
      if(!snap.exists()){report(new Error('Project no longer exists.'));return}
      state.capture();state.remote=sharedState(snap.data().data||{});state.revision=snap.data().revision||0;state.ready=true;publish()
      if(alive&&!state.queue.length&&!state.sending.length)setStatus(snap.metadata.fromCache?'OFFLINE · WAITING FOR CONNECTION':'LIVE · SAVED')
    },report)
    let documents=[]
    const showPeers=()=>{if(alive)setPeers(remotePeers(documents,user.uid,session.current))}
    const unsubscribePeers=onSnapshot(presence,snap=>{documents=snap.docs.map(d=>({id:d.id,...d.data()}));showPeers()},report)
    state.presence()
    const heartbeat=setInterval(()=>{state.presence();showPeers()},10000)
    const timer=setInterval(()=>{if(state.ready&&Date.now()>state.retryAt&&(state.queue.length||projectDelta(state.rendered,latest.current)))void state.flush()},150)
    const beforeUnload=e=>{state.capture();if(state.queue.length||state.sending.length){e.preventDefault();e.returnValue=''}}
    window.addEventListener('beforeunload',beforeUnload)
    return ()=>{alive=false;clearInterval(timer);clearInterval(heartbeat);window.removeEventListener('beforeunload',beforeUnload);unsubscribe();unsubscribePeers();void state.flush();void deleteDoc(self).catch(()=>{});if(engine.current===state)engine.current=null}
  },[owner,project.id,user?.uid,username,disabled])
  useEffect(()=>{const state=engine.current;if(state){state.mode=mode;state.pointer=null;void state.presence()}},[mode])
  useEffect(()=>{engine.current?.capture()},[value])
  useEffect(()=>registerUpdateGuard(`project:${owner}:${project.id}`,async()=>{
    if(['simulator','code-running'].includes(currentMode.current))return false
    if(disabled)return true
    const state=engine.current;if(!state)return false
    do{if(!await state.flush())return false}while(state.queue.length)
    return !state.sending.length
  }),[owner,project.id,disabled])
  const pointer=useCallback(point=>{
    const state=engine.current;if(!state)return
    state.pointer=point
    if(Date.now()-state.lastPointer>100||point===null){state.lastPointer=Date.now();void state.presence()}
  },[])
  return {status:disabled?'REVIEW':status,peers,flush:async()=>{
    if(disabled)return true
    const state=engine.current;if(!state)return false
    do{if(!await state.flush())return false}while(state.queue.length)
    return true
  },pointer}
}
