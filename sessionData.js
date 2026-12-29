// Let the signed-in shell open as soon as account permissions are known.
// Large project downloads run independently and cannot delay other pages.
export function loadSessionData({loadAccount,ensureIdentity,checkAdmin,loadProjects,onAccount,onProjects,onError,onProjectsError,onProjectsSettled}) {
 let active=true
 const account=Promise.resolve().then(loadAccount).then(async value=>{
   const [identity,admin]=await Promise.all([ensureIdentity(value),checkAdmin(value)])
   if(active)onAccount(identity,admin)
 }).catch(error=>{if(active)onError(error)})
 const projects=Promise.resolve().then(loadProjects).then(value=>{if(active)onProjects(value)})
   .catch(error=>{if(active)onProjectsError(error)})
   .finally(()=>{if(active)onProjectsSettled()})
 return {done:Promise.all([account,projects]),cancel(){active=false}}
}
