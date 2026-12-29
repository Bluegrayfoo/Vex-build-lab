import {addDoc,arrayUnion,arrayRemove,collection,deleteDoc,doc,onSnapshot,query,serverTimestamp,setDoc,updateDoc,where} from './moderatedFirestore'
import {db,createOrganization} from './firebase'
export const createClassroom=(name,user,username)=>createOrganization(name,user,username,{kind:'classroom',teacherUids:[]})
export const watchClassItems=(id,type,receive,onError)=>onSnapshot(collection(db,'organizations',id,type),s=>receive(s.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(b.createdAt?.seconds||0)-(a.createdAt?.seconds||0))),onError)
export const addClassItem=(id,type,data)=>addDoc(collection(db,'organizations',id,type),{...data,createdAt:serverTimestamp()})
export const updateClassItem=(id,type,key,data)=>updateDoc(doc(db,'organizations',id,type,key),data)
export const deleteClassItem=(id,type,key)=>deleteDoc(doc(db,'organizations',id,type,key))
export const setClassTeacher=(id,uid,enabled)=>updateDoc(doc(db,'organizations',id),{teacherUids:enabled?arrayUnion(uid):arrayRemove(uid)})
export const watchSubmissions=(id,assignment,user,teacher,receive,onError)=>{
 const ref=collection(db,'organizations',id,'classWork',assignment,'submissions')
 return onSnapshot(teacher?ref:query(ref,where('uid','==',user.uid)),s=>receive(s.docs.map(d=>({id:d.id,...d.data()}))),onError)
}
export const submitClassWork=(id,assignment,payload)=>setDoc(doc(db,'organizations',id,'classWork',assignment,'submissions',payload.uid),{...payload,submittedAt:serverTimestamp()},{merge:true})
export const reviewClassWork=(id,assignment,uid,feedback,score)=>updateDoc(doc(db,'organizations',id,'classWork',assignment,'submissions',uid),{feedback,score,status:'returned',reviewedAt:serverTimestamp()})
