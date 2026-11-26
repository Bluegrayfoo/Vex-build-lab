export function sharedBuildItems(build){
 if(!build||!build.data||!Array.isArray(build.data.placed)||build.data.placed.length>1000)throw new Error('This is not a supported saved build (up to 1,000 parts).')
 return build.data.placed.filter(item=>!item.ghost).map(item=>{
  const rotation=item.rotation||[0,0,0],scale=item.scale??.025
  if(!/^\/models\/[a-zA-Z0-9_./-]+\.stl$/.test(item.model)||item.model.includes('..')||!Array.isArray(item.position)||item.position.length!==3||!item.position.every(Number.isFinite)||!Array.isArray(rotation)||rotation.length!==3||!rotation.every(Number.isFinite)||!Number.isFinite(scale)||scale<=0)throw new Error('This build contains invalid part geometry.')
  return {...item,rotation,scale}
 })
}
export function safeCardImage(value){return /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(value)||/^https:\/\//.test(value)?value:''}
