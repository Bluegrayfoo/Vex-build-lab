import {useSyncExternalStore} from 'react'
const subscribe=fn=>{window.addEventListener('seasonal-theme',fn);return()=>window.removeEventListener('seasonal-theme',fn)}
export const useHalloweenTheme=()=>useSyncExternalStore(subscribe,()=>document.documentElement.classList.contains('halloween'),()=>false)
export const useSeasonalTheme=()=>useSyncExternalStore(subscribe,()=>document.documentElement.classList.contains('halloween')||document.documentElement.classList.contains('christmas'),()=>false)
export function isChristmasSeason(date=new Date()){return date.getMonth()===11||(date.getMonth()===0&&date.getDate()<=5)}
export function isHalloweenSeason(date = new Date()) {
  return date.getMonth() === 9 && date.getDate() >= 25
}
let themeEnabled=true
function updateTheme(){
  let changed=false
  for(const [theme,inSeason] of [['halloween',isHalloweenSeason()],['christmas',isChristmasSeason()]]){
    const active=themeEnabled&&inSeason
    if(document.documentElement.classList.contains(theme)!==active){document.documentElement.classList.toggle(theme,active);changed=true}
  }
  if(changed)window.dispatchEvent(new Event('seasonal-theme'))
}
export function setHalloweenEnabled(enabled){themeEnabled=enabled;updateTheme()}
export function startSeasonalTheme() {
  const update = updateTheme
  update()
  const timer = setInterval(update, 60000)
  window.addEventListener('focus', update)
  return () => { clearInterval(timer); window.removeEventListener('focus', update) }
}
