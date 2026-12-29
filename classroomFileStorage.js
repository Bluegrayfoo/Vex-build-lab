import {collection,doc,getDocs,setDoc,writeBatch} from './moderatedFirestore'
import {db} from './firebase'
import {newId} from './browserCompat'
export const FILE_LIMIT=10*1024*1024
export async function uploadClassFile(roomId,user,file){
 if(file.size>FILE_LIMIT)throw new Error('Each file can be up to 10 MB.')
 const bytes=new Uint8Array(await file.arrayBuffer());let base64=''
 for(let i=0;i<bytes.length;i+=24000)base64+=btoa(String.fromCharCode(...bytes.subarray(i,i+24000)))
 const id=newId(),chunks=Math.max(1,Math.ceil(base64.length/500000)),ref=doc(db,'organizations',roomId,'classFiles',id)
 const meta={name:file.name.slice(0,180),type:file.type||'application/octet-stream',size:file.size,chunks,authorUid:user.uid}
 await setDoc(ref,meta)
 for(let offset=0;offset<chunks;offset+=8){const batch=writeBatch(db);for(let index=offset;index<Math.min(chunks,offset+8);index++)batch.set(doc(ref,'chunks',String(index)),{index,text:base64.slice(index*500000,(index+1)*500000)});await batch.commit()}
 return {id,...meta}
}
export async function loadClassFile(roomId,file){
 const snapshot=await getDocs(collection(db,'organizations',roomId,'classFiles',file.id,'chunks'))
 const chunks=snapshot.docs.map(d=>d.data()).sort((a,b)=>a.index-b.index)
 if(chunks.length!==file.chunks)throw new Error('This upload is incomplete. Ask its author to upload it again.')
 const binary=atob(chunks.map(c=>c.text).join(''))
 return new Blob([Uint8Array.from(binary,c=>c.charCodeAt(0))],{type:file.type})
}
