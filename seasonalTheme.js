import {useSyncExternalStore} from 'react'
const subscribe=fn=>{window.addEventListener('seasonal-theme',fn);return()=>window.removeEventListener('seasonal-theme',fn)}
export const useHalloweenTheme=()=>useSyncExternalStore(subscribe,()=>document.documentElement.classList.contains('halloween'),()=>false)
export function isHalloweenSeason(date = new Date()) {
  return date.getMonth() === 9 && date.getDate() >= 25
}
let themeEnabled=true
function updateTheme(){
  const active=themeEnabled&&isHalloweenSeason()
  if(document.documentElement.classList.contains('halloween')!==active){document.documentElement.classList.toggle('halloween',active);window.dispatchEvent(new Event('seasonal-theme'))}
}
export function setHalloweenEnabled(enabled){themeEnabled=enabled;updateTheme()}
export function startSeasonalTheme() {
  const update = updateTheme
  update()
  const timer = setInterval(update, 60000)
  window.addEventListener('focus', update)
  return () => { clearInterval(timer); window.removeEventListener('focus', update) }
}
