import {useEffect,useMemo} from 'react'
import {CanvasTexture} from 'three'
import {pageSize} from './notebookModel'
export default function SpatialNotebookPage({deck,index,scale=1}){
 const slide=deck.slides[index],[width,height]=pageSize(deck)
 const texture=useMemo(()=>new CanvasTexture(document.createElement('canvas')),[])
 useEffect(()=>{
  let live=true;const canvas=texture.image;canvas.width=width;canvas.height=height;const ctx=canvas.getContext('2d')
  const wrap=(text,x,y,w,font,lineHeight)=>{ctx.font=font;let line='',row=0;for(const paragraph of String(text||'').split('\n')){for(const word of paragraph.split(/\s+/)){if(ctx.measureText(line+' '+word).width>w&&line){ctx.fillText(line,x,y+row++*lineHeight);line=word}else line+=(line?' ':'')+word}ctx.fillText(line,x,y+row++*lineHeight);line=''}}
  const images=new Map()
  const paint=()=>{if(!live)return;ctx.fillStyle=slide.background||'#fff';ctx.fillRect(0,0,width,height)
   for(const e of slide.elements){ctx.save();ctx.beginPath();ctx.rect(e.x,e.y,e.w,e.h);ctx.clip();ctx.fillStyle=e.background||'transparent';if(e.background&&e.background!=='transparent')ctx.fillRect(e.x,e.y,e.w,e.h);ctx.fillStyle=e.color||'#222';const font=`${e.bold?'bold ':''}${e.fontSize||20}px sans-serif`,lineHeight=(e.fontSize||20)*(e.lineHeight||1.4)
    if(e.type==='text')wrap(e.text,e.x,e.y+(e.fontSize||20),e.w,font,lineHeight)
    if(e.type==='shape'){ctx.fillStyle=e.background==='transparent'?'#dce5fa':e.background||'#dce5fa';if(e.shape==='ellipse'){ctx.beginPath();ctx.ellipse(e.x+e.w/2,e.y+e.h/2,e.w/2,e.h/2,0,0,Math.PI*2);ctx.fill()}else ctx.fillRect(e.x,e.y,e.w,e.h)}
    if(e.type==='table'){const cells=e.cells||[],rh=e.h/Math.max(1,cells.length);cells.forEach((row,r)=>{let x=e.x;row.forEach((cell,c)=>{const cw=e.w*(e.columnWidths?.[c]?e.columnWidths[c]/100:1/row.length);ctx.strokeStyle='#555';ctx.strokeRect(x,e.y+r*rh,cw,rh);ctx.save();ctx.beginPath();ctx.rect(x,e.y+r*rh,cw,rh);ctx.clip();wrap(cell,x+5,e.y+r*rh+(e.fontSize||20),cw-10,font,lineHeight);ctx.restore();x+=cw})})}
    if(e.type==='image'||e.type==='model'){const img=images.get(e.src||e.poster);if(img){const s=Math.min(e.w/img.width,e.h/img.height);ctx.drawImage(img,e.x+(e.w-img.width*s)/2,e.y+(e.h-img.height*s)/2,img.width*s,img.height*s)}else if(e.type==='model')wrap(e.label||'Saved 3D build',e.x,e.y+30,e.w,font,lineHeight)}
    ctx.restore()
   }texture.needsUpdate=true
  }
  paint();for(const e of slide.elements){const src=e.src||e.poster;if(!src)continue;const img=new Image();img.crossOrigin='anonymous';img.onload=()=>{images.set(src,img);paint()};img.src=src}
  return()=>{live=false}
 },[slide,width,height,texture])
 useEffect(()=>()=>texture.dispose(),[texture])
 return <mesh position={[0,1.4,-1.1]} scale={scale}><planeGeometry args={[.75,.75*height/width]}/><meshBasicMaterial map={texture} toneMapped={false}/></mesh>
}
