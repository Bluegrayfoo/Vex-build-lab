import {newId} from './browserCompat'
const key=uid=>`vex-code-libraries:${uid}`
export function watchCodeLibraries(uid,onValue,onError) {
  const read=()=>{try{const items=JSON.parse(localStorage.getItem(key(uid))||'[]');onValue({docs:items.map(item=>({id:item.id,data:()=>item}))})}catch(e){onError(e)}}
  read();window.addEventListener('storage',read);window.addEventListener('vex-code-libraries',read)
  return()=>{window.removeEventListener('storage',read);window.removeEventListener('vex-code-libraries',read)}
}
export async function saveCodeLibrary(uid,id,data) {
  const items=JSON.parse(localStorage.getItem(key(uid))||'[]'),next={...data,id:id||newId()}
  localStorage.setItem(key(uid),JSON.stringify([...items.filter(item=>item.id!==next.id),next]))
  window.dispatchEvent(new Event('vex-code-libraries'));return next
}
