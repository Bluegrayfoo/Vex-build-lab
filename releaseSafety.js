const guards=new Map()
export function registerUpdateGuard(key,guard){guards.set(key,guard);return()=>{if(guards.get(key)===guard)guards.delete(key)}}
export function hasUpdateGuards(){return guards.size>0}
export async function prepareUpdate(){
 const snapshot=[...guards.entries()]
 if(!snapshot.length)return false
 for(const [key,guard] of snapshot){if(guards.get(key)!==guard||!await guard())return false}
 return snapshot.every(([key,guard])=>guards.get(key)===guard)
}
