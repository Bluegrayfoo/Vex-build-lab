import {useSyncExternalStore} from 'react'
let state={active:false,workspace:null,alerts:[]}
const listeners=new Set()
export function updateVR(patch){state={...state,...patch};for(const fn of listeners)fn()}
export const getVR=()=>state
export const subscribeVR=fn=>{listeners.add(fn);return()=>listeners.delete(fn)}
export const useVR=()=>useSyncExternalStore(subscribeVR,getVR,getVR)
export const isVRPath=path=>/^\/@vr(?:\/|$)/.test(path)
export const stripVRPath=path=>isVRPath(path)?path.slice(4)||'/':path
export const vrPath=path=>isVRPath(path)?path:`/@vr${path==='/'?'':path}`
