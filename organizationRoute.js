import {stripVRPath} from './vrState.js'

export const organizationStorageKey=uid=>`vex-active-organization:${uid}`
export function readSavedOrganization(storage,uid){
 if(!uid)return ''
 try{return storage.getItem(organizationStorageKey(uid))||''}catch{return ''}
}
export function rememberOrganization(storage,uid,id){
 if(!uid||!id)return
 try{storage.setItem(organizationStorageKey(uid),id)}catch{/* Navigation still works without storage. */}
}
// Explicit links win. A saved selection never grants membership or changes a project ID.
export function organizationRoute(route,pathname,search,savedId,memberIds){
 const path=stripVRPath(pathname).replace(/\/+$/,'')||'/'
 if(path.startsWith('/testers'))return route
 if(path==='/chat'&&new URLSearchParams(search).has('channel'))return route
 if(route.classroomId)return route
 const explicit=new URLSearchParams(search).get('class')
 const id=explicit|| (memberIds.includes(savedId)?savedId:'')
 if(!id)return route
 if(route.page==='workspace')return {...route,classroomContext:id}
 if(path==='/classroom'||path==='/orgs')return route // Keep the organization switcher reachable.
 if(path.startsWith('/classroom/'))return {...route,classroomId:id}
 const tab=({'/':'chat','/build':'projects','/code':'code','/settings':'settings','/admin':'admin','/store':'store','/store/whistles':'store','/notebook':'notebook','/gantt':'plan','/plan':'plan','/work':'work','/exercises':'exercises','/chat':'chat','/whiteboard':'board','/call':'call','/gallery':'gallery','/gallery/project':'gallery'})[path]
 if(!tab)return route
 return {...route,page:'classroom',classroomId:id,classroomTab:tab,studioTab:tab,...(path.startsWith('/gallery')?{galleryProjectId:new URLSearchParams(search).get('id')||''}:{})}
}
