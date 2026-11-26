export function newMessages(previous,items,uid){
 const ids=new Set(items.map(item=>item.id))
 const fresh=previous===null?[]:items.filter(item=>!previous.has(item.id)&&(item.senderUid||item.authorUid)!==uid&&(!item.channel||item.channel==='everyone'||item.channel.split(':').slice(1).includes(uid)))
 return {ids,fresh}
}
export function notificationPath(item){
 if(item.organizationId)return `/classroom/${item.type==='call'?'call':'chat'}?id=${encodeURIComponent(item.organizationId)}${item.meetingId?`&meeting=${encodeURIComponent(item.meetingId)}`:''}`
 return '/'
}
