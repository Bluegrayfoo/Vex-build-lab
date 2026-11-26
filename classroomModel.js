export const CLASSROOM_TABS=['chat','gallery','board','notebook','plan','call','work','projects','code','store','exercises','admin','settings','people']
export const classroomPath=(id='',tab='chat',meeting='')=>`/classroom${id?`${tab==='chat'?'':`/${CLASSROOM_TABS.includes(tab)?tab:'chat'}`}?id=${encodeURIComponent(id)}${meeting?`&meeting=${encodeURIComponent(meeting)}`:''}`:''}`
export const projectPath=(id,mode='build',owner='')=>`/${['build','electronics','analysis','simulator','code'].includes(mode)?mode:'build'}?id=${encodeURIComponent(id)}${owner?`&owner=${encodeURIComponent(owner)}`:''}`
export const isClassTeacher=(room,uid)=>!!uid&&(room.ownerUid===uid||(room.teacherUids||[]).includes(uid))
export function resourceUrl(value){const text=value.trim();if(text.startsWith('/')&&!text.startsWith('//'))return text;try{const url=new URL(text);return ['https:','http:'].includes(url.protocol)?url.href:''}catch{return ''}}
export function submissionPayload(user,username,answer,project){
 const payload={uid:user.uid,username,answer:answer.trim(),projectId:project?.id||'',projectName:project?.name||'',projectData:project?.data||null,status:'submitted'}
 if(!payload.answer&&!project)throw new Error('Write a response or attach a saved project.')
 if(payload.answer.length>12000)throw new Error('Keep your response under 12,000 characters.')
 if(new TextEncoder().encode(JSON.stringify(payload)).length>750000)throw new Error('This build is too large to attach. Submit a smaller build or a written response.')
 return payload
}
