export const invalidAccountError = error => ['auth/user-not-found','auth/user-disabled','auth/user-token-expired','auth/invalid-user-token','account/deleted','access/required'].includes(error?.code)
export function createSessionGuard({subscribeAuth,verify,observe,logout,onRejected=()=>{}}) {
  const listeners=new Set();let generation=0,current=null,verified=undefined,stopProfile=()=>{},checking=null,stopAuth
  const emit=user=>{verified=user;for(const callback of listeners)callback(user)}
  async function check() {
    const user=current,token=generation
    if(!user)return
    if(checking?.token===token)return checking.promise
    const promise=(async()=>{
      try{await verify(user);if(token===generation&&verified?.uid!==user.uid)emit(user)}
      catch(error){if(token!==generation)return;if(invalidAccountError(error)){onRejected(error);emit(null);current=null;generation++;stopProfile();await logout(user)} }
      finally{if(checking?.token===token)checking=null}
    })();checking={token,promise};return promise
  }
  function start(){stopAuth=subscribeAuth(user=>{
    // Token/profile refreshes are not sign-outs. Keep the verified identity and
    // its observers stable so consumers do not tear down the current page.
    if(user && current?.uid===user.uid)return
    generation++;current=user;stopProfile();stopProfile=()=>{}
    if(!user){if(verified!==null)emit(null);return}
    if(verified)emit(null) // A real account switch must clear the previous account.
    void check();stopProfile=observe(user,()=>void check())
  })}
  return {check,verifiedUser:()=>verified,subscribe(callback){listeners.add(callback);if(verified!==undefined)callback(verified);if(!stopAuth)start();return()=>listeners.delete(callback)}}
}
export async function requireVerifiedSession(guard,user){
 await guard.check()
 if(guard.verifiedUser()?.uid!==user.uid)throw new Error('Your sign-in could not be confirmed. Please try again.')
 return user
}
