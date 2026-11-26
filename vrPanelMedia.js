// HTMLMesh paints ordinary HTML. Add live call video and SVG artwork (board
// drawings, charts, and navigation icons) to the same headset panel texture.
export function paintPanelMedia(panel,element,cache){
 const canvas=panel.material.map.image,ctx=canvas.getContext('2d'),bounds=element.getBoundingClientRect()
 for(const node of element.querySelectorAll('video,svg')){
  const rect=node.getBoundingClientRect()
  if(!rect.width||!rect.height||rect.bottom<bounds.top||rect.top>bounds.bottom)continue
  let image=node
  if(node instanceof SVGElement){
   const color=getComputedStyle(node).color,key=node.outerHTML+color+rect.width+rect.height
   if(!cache.has(key)){
    const clone=node.cloneNode(true);clone.setAttribute('xmlns','http://www.w3.org/2000/svg');clone.setAttribute('width',String(rect.width));clone.setAttribute('height',String(rect.height));clone.style.color=color
    image=new Image();image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(clone));cache.set(key,image)
    if(cache.size>128)cache.delete(cache.keys().next().value)
   }else image=cache.get(key)
   if(!image.complete||!image.naturalWidth)continue
  }else if(node.readyState<2)continue
  try{ctx.drawImage(image,rect.left-bounds.left,rect.top-bounds.top,rect.width,rect.height)}catch{}
 }
 panel.material.map.needsUpdate=true
}
