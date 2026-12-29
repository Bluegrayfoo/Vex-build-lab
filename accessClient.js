import{doc,getDocFromServer,setDoc,serverTimestamp,Timestamp}from'./moderatedFirestore.js'
import{accessRequired,validAccessGrant,teamCodeHash}from'./accessPolicy.js'
import{brainSignInPresence}from'./brainSignInFlow.js'
export async function verifyAccess(db,user){
 const policySnap=await getDocFromServer(doc(db,'accessPolicy','current'))
 const policy=policySnap.data()
 if(!policy?.enabled)return
 const grant=(await getDocFromServer(doc(db,'accessGrants',user.uid))).data()
 if(!validAccessGrant(grant,policy))throw accessRequired()
 if(grant.method==='wishfish'){
  const code=(await getDocFromServer(doc(db,'accessCodes',grant.codeHash))).data()
  if(!code?.enabled||code.expiresAt.toMillis()<=Date.now())throw accessRequired()
 }
}
export async function completeAccess(db,user,options){
 const profile=(await getDocFromServer(doc(db,'users',user.uid))).data()
 if(!profile)throw Object.assign(new Error('This account no longer exists.'),{code:'account/deleted'})
 if(!options?.method)return verifyAccess(db,user)
 const policy=(await getDocFromServer(doc(db,'accessPolicy','current'))).data()||{version:1}
 const base={uid:user.uid,status:'active',policyVersion:policy.version,createdAt:serverTimestamp(),expiresAt:Timestamp.fromMillis(Date.now()+30*24*60*60*1000)}
 if(options.method==='wishfish'){
  const codeHash=await teamCodeHash(options.code),code=(await getDocFromServer(doc(db,'accessCodes',codeHash))).data()
  if(!code?.enabled||code.expiresAt.toMillis()<=Date.now())throw new Error('That WishFish code is invalid, expired, or revoked.')
  await setDoc(doc(db,'accessGrants',user.uid),{...base,method:'wishfish',codeHash})
 }else if(options.method==='brain'){
  const checked=brainSignInPresence(options.brain)
  await setDoc(doc(db,'accessGrants',user.uid),{...base,method:'brain',...checked})
 }else if(options.method==='approved'){
  const grant=(await getDocFromServer(doc(db,'accessGrants',user.uid))).data()
  if(grant?.method!=='exception')throw new Error('An administrator has not approved this account yet.')
 }else throw accessRequired()
 await verifyAccess(db,user)
}
