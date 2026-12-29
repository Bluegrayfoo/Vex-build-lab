// All writes in one commit, with preconditions: no partial or stale removals.
export function quarantineWrites(root,path,documents){
 const base=`${root}/${path}`
 if(!documents.length||documents.length>450)throw Error('Quarantine requires 1–450 documents.')
 if(!documents.some(d=>d.name===base))throw Error('The source record is missing.')
 if(new Set(documents.map(d=>d.name)).size!==documents.length)throw Error('Duplicate source records.')
 return documents.map(d=>{
  if((d.name!==base&&!d.name.startsWith(base+'/'))||!d.updateTime)throw Error('Invalid quarantine scope or version.')
  return {delete:d.name,currentDocument:{updateTime:d.updateTime}}
 })
}
export function restoreWrites(root,path,documents){
 // Validate scope and document count before generating any restoration writes.
 quarantineWrites(root,path,documents)
 return documents.map(d=>({update:{name:d.name,fields:d.fields},currentDocument:{exists:false}}))
}
