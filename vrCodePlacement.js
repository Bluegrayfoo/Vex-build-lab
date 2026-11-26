export function placeVRCodeBlock(blocks,block,beforeId=null){
 const contains=(rows,id)=>rows.some(b=>b.instanceId===id||contains(b.children||[],id)||contains(b.elseChildren||[],id))
 if(beforeId&&contains([block],beforeId))return blocks
 const remove=rows=>rows.filter(b=>b.instanceId!==block.instanceId).map(b=>({...b,...(b.children?{children:remove(b.children)}:{}),...(b.elseChildren?{elseChildren:remove(b.elseChildren)}:{})}))
 let inserted=false
 const insert=rows=>rows.flatMap(b=>{if(b.instanceId===beforeId){inserted=true;return [block,b]}return [{...b,...(b.children?{children:insert(b.children)}:{}),...(b.elseChildren?{elseChildren:insert(b.elseChildren)}:{})}]})
 const result=insert(remove(blocks))
 return inserted?result:[...result,block]
}
