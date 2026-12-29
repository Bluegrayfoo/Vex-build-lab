export const releaseUserKey='vex-release-user'
export const betaKey=uid=>`vex-beta-updates:${uid}`
export function cachedAccount(storage){
  try {const uid=storage.getItem(releaseUserKey);return {uid,enabled:!!uid&&storage.getItem(betaKey(uid))==='true'}}catch{return {uid:null,enabled:false}}
}
export function validateReleases(data){
  if(data?.schema!==1||!Array.isArray(data.releases)||!data.releases.length)throw new Error('Invalid release list.')
  const ids=new Set()
  for(const r of data.releases){
    if(!/^[a-zA-Z0-9_-]+$/.test(r.id)||ids.has(r.id)||!['stable','beta'].includes(r.channel)||!Number.isSafeInteger(r.sequence)||!r.title?.trim()||!r.description?.trim()||!Array.isArray(r.scripts)||!r.scripts.length||!Array.isArray(r.styles))throw new Error('Invalid release details.')
    if([...r.scripts,...r.styles].some(path=>!/^\/assets\/[a-zA-Z0-9_.-]+\.(js|css)$/.test(path)))throw new Error('Invalid release asset path.')
    ids.add(r.id)
  }
  if(!data.releases.some(r=>r.channel==='stable'))throw new Error('A stable release is required.')
  return data
}
export function eligibleRelease(data,beta=false){
  return [...data.releases].filter(r=>r.channel==='stable'||beta).sort((a,b)=>b.sequence-a.sequence)[0]
}
export function pendingReleases(data,currentId){
  const current=data?.releases.find(r=>r.id===currentId)
  return (data?.releases||[]).filter(r=>r.sequence>(current?.sequence??-1)).sort((a,b)=>b.sequence-a.sequence)
}
export function safeUpdatePage(path){
  // Keep editors, calls and forms running. The next safe page/open loads the update.
  return !/(?:^|\/)(build|simulator|code|docs|notebook|plan|board|whiteboard|chat|call|work|exercises|form|testers|@vr)(?:\/|$)/.test(path)
}
