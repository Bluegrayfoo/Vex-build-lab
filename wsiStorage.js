export async function scanStorage(uid, action='get', value) {
  if(!uid)throw new Error('Sign in before using W-SI.')
  const db=await new Promise((resolve,reject)=>{
    const request=indexedDB.open('vex-wsi',1)
    request.onupgradeneeded=()=>request.result.createObjectStore('scans')
    request.onsuccess=()=>resolve(request.result)
    request.onerror=()=>reject(request.error)
  })
  try{return await new Promise((resolve,reject)=>{
    const tx=db.transaction('scans',action==='get'?'readonly':'readwrite'),store=tx.objectStore('scans')
    const request=action==='get'?store.get(uid):action==='delete'?store.delete(uid):store.put(value,uid)
    tx.oncomplete=()=>resolve(request.result)
    tx.onerror=()=>reject(tx.error||request.error)
    tx.onabort=()=>reject(tx.error||new Error('Scan storage was interrupted.'))
  })}finally{db.close()}
}
