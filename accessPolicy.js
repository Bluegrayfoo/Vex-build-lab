export const ACCESS_METHODS=['wishfish','brain','exception']
export const accessRequired=()=>Object.assign(new Error('Complete the Brain checks, enter your WishFish team code, or use administrator-approved access.'),{code:'access/required'})
export function validAccessGrant(grant,policy,now=Date.now()){
 return !!grant&&grant.status==='active'&&ACCESS_METHODS.includes(grant.method)&&(grant.method!=='brain'||grant.verification==='browser-sequence-code')&&grant.policyVersion===policy.version&&Number(grant.expiresAt?.toMillis?.()??grant.expiresAt)>now
}
export function newTeamCode(random=crypto){
 const bytes=new Uint8Array(20);random.getRandomValues(bytes)
 const chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
 return [...bytes].map(v=>chars[v%chars.length]).join('').match(/.{1,5}/g).join('-')
}
export async function teamCodeHash(code){
 const clean=String(code).trim().toUpperCase().replace(/[\s-]/g,'')
 if(!/^[A-Z2-9]{20}$/.test(clean))throw new Error('Enter the complete WishFish code supplied by your team administrator.')
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(clean))
 return [...new Uint8Array(bytes)].map(v=>v.toString(16).padStart(2,'0')).join('')
}
