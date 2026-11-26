import {useSyncExternalStore} from 'react'
const key='vex-viewcube'
const event='vex-view-preferences'
const read=()=>{try{return localStorage.getItem(key)==='true'}catch{return false}}
function subscribe(notify){window.addEventListener(event,notify);window.addEventListener('storage',notify);return()=>{window.removeEventListener(event,notify);window.removeEventListener('storage',notify)}}
export function useViewCube(){return useSyncExternalStore(subscribe,read,()=>false)}
export function setViewCube(enabled){localStorage.setItem(key,String(enabled));window.dispatchEvent(new Event(event))}
export function inViewCube(x,y){return x>=0&&y>=0&&x<140&&y<140}
