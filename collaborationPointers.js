export function viewportPoint(x,y,rect){
 if(!rect.width||!rect.height)return null
 const u=(x-rect.left)/rect.width,v=(y-rect.top)/rect.height
 return u>=0&&u<=1&&v>=0&&v<=1?[u,v,0]:null
}
export function remotePeers(documents,uid,session,now=Date.now()){
 const users=new Map()
 for(const peer of documents){
  if(peer.uid===uid||peer.id===session||!peer.uid||now-(peer.updatedAt?.toMillis()||0)>=30000)continue
  if(!users.has(peer.uid)||peer.updatedAt.toMillis()>users.get(peer.uid).updatedAt.toMillis())users.set(peer.uid,peer)
 }
 return [...users.values()]
}
export function viewportCursor(peer,mode){return peer.pointerSpace==='viewport'&&peer.mode===mode&&Array.isArray(peer.point)&&peer.point.length===3&&peer.point.slice(0,2).every(v=>Number.isFinite(v)&&v>=0&&v<=1)}
