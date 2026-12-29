// A missing flag (including older records) and false both mean visible.
export const isQuarantined = snapshot => snapshot.get('quarantined') === true

export function visibleSnapshot(snapshot) {
  if (!('docs' in snapshot)) {
    if (!isQuarantined(snapshot)) return snapshot
    const {id, ref, metadata} = snapshot
    return {id, ref, metadata, quarantined:true, exists:()=>false, data:()=>undefined, get:()=>undefined}
  }
  const quarantinedIds = new Set()
  const docs = snapshot.docs.filter(doc=>{
    if (!isQuarantined(doc)) return true
    quarantinedIds.add(doc.id)
    return false
  })
  return {
    docs, quarantinedIds, size:docs.length, empty:!docs.length, metadata:snapshot.metadata, query:snapshot.query,
    forEach(callback, context) { docs.forEach(doc=>callback.call(context,doc)) },
    docChanges(options) {
      return snapshot.docChanges(options).filter(change=>!isQuarantined(change.doc))
    }
  }
}

// Preserve callback, options + callback, and observer forms of onSnapshot.
export function visibleListener(subscribe, ref, ...args) {
  const index = args.findIndex(arg=>typeof arg==='function' || typeof arg?.next==='function')
  const listener = args[index]
  if (typeof listener==='function') args[index]=snapshot=>listener(visibleSnapshot(snapshot))
  else if (listener) args[index]={
    next:snapshot=>listener.next(visibleSnapshot(snapshot)),
    error:listener.error?.bind(listener), complete:listener.complete?.bind(listener)
  }
  return subscribe(ref,...args)
}
