import {stateEqual as equal} from './stateEqual.js'
const object=x=>x&&typeof x==='object'&&!Array.isArray(x)
// A block's id identifies its library command; instanceId identifies this copy.
const key=v=>typeof v?.instanceId==='string'?v.instanceId:typeof v?.id==='string'?v.id:Array.isArray(v?.ids)?`group:${[...v.ids].sort().join('|')}`:null
const keyed=x=>Array.isArray(x)&&x.every(v=>key(v)!==null)&&new Set(x.map(key)).size===x.length
// A transaction applies only what this editor changed, never its stale snapshot.
export function projectDelta(before,after){
  if(equal(before,after))return null
  if(keyed(before)&&keyed(after)){
    const previous=new Map(before.map(v=>[key(v),v])),next=new Map(after.map(v=>[key(v),v]))
    const appendedOrder=[...before.filter(v=>next.has(key(v))).map(key),...after.filter(v=>!previous.has(key(v))).map(key)]
    const reordered=!equal(appendedOrder,after.map(key))
    return {kind:'list',order:reordered?after.map(key):null,removed:before.filter(v=>!next.has(key(v))).map(key),changes:after.flatMap(v=>{
      const old=previous.get(key(v)),delta=projectDelta(old,v)
      return delta?[{id:key(v),add:!old,delta}]:[]
    })}
  }
  if(object(before)&&object(after))return {kind:'object',removed:Object.keys(before).filter(k=>!(k in after)),changes:Object.fromEntries(Object.keys(after).flatMap(k=>{const d=projectDelta(before[k],after[k]);return d?[[k,d]]:[]}))}
  return {kind:'value',value:after}
}
export function applyProjectDelta(current,delta){
  if(!delta)return current
  if(delta.kind==='value')return delta.value
  if(delta.kind==='list'){
    const result=(Array.isArray(current)?current:[]).filter(v=>!delta.removed.includes(key(v)))
    for(const change of delta.changes){const i=result.findIndex(v=>key(v)===change.id);if(i>=0)result[i]=applyProjectDelta(result[i],change.delta);else if(change.add)result.push(applyProjectDelta(undefined,change.delta))}
    if(delta.order){const ranks=new Map(delta.order.map((id,i)=>[id,i]));result.sort((a,b)=>(ranks.get(key(a))??Infinity)-(ranks.get(key(b))??Infinity))}
    return result
  }
  const result={...(object(current)?current:{})}
  for(const k of delta.removed)delete result[k]
  for(const [k,d] of Object.entries(delta.changes))result[k]=applyProjectDelta(result[k],d)
  return result
}
export function peerColor(id){let hash=0;for(const c of id)hash=(hash*31+c.charCodeAt(0))|0;return `hsl(${Math.abs(hash)%360} 75% 55%)`}
