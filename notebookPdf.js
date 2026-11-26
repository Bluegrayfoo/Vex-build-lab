import {pageSize} from './notebookModel'
export async function exportNotebookPdf(deck,source){
 if(!source)throw new Error('Notebook pages are not ready yet.')
 const [{jsPDF},{default:html2canvas}]=await Promise.all([import('jspdf'),import('html2canvas')])
 await document.fonts.ready
 const [width,height]=pageSize(deck),pdf=new jsPDF({orientation:width>height?'landscape':'portrait',unit:'pt',format:[width*.75,height*.75],compress:true})
 pdf.setProperties({title:deck.title,creator:'VEX Build Lab'})
 const root=document.createElement('div');root.className='nb-pdf-export';root.style.cssText=`position:absolute;left:-100000px;top:0;width:${width}px;background:white;pointer-events:none;`
 document.body.append(root)
 try{
  const pages=Array.from(source.querySelectorAll('.nb-print-sheet'))
  for(let i=0;i<pages.length;i++){
   const node=pages[i].cloneNode(true);node.style.cssText=`position:relative;width:${width}px;height:${height}px;background:white;`;root.replaceChildren(node)
   await Promise.all(Array.from(node.querySelectorAll('img')).map(img=>img.decode().catch(()=>{throw new Error('An image could not be loaded.')})))
   const canvas=await html2canvas(node,{scale:2,backgroundColor:'#ffffff',logging:false,width,height,windowWidth:Math.max(window.innerWidth,width)})
   if(i)pdf.addPage([width*.75,height*.75],width>height?'landscape':'portrait')
   pdf.addImage(canvas.toDataURL('image/jpeg',.94),'JPEG',0,0,width*.75,height*.75)
   for(const item of deck.slides[i].elements){if(!item.targetSlideId)continue;const target=deck.slides.findIndex(s=>s.id===item.targetSlideId);if(target>=0)pdf.link(item.x*.75,item.y*.75,item.w*.75,item.h*.75,{pageNumber:target+1})}
   canvas.width=0;canvas.height=0
  }
  pdf.save(`${deck.title.replace(/[^a-zA-Z0-9 _-]/g,'').trim()||'Notebook'}.pdf`)
 }finally{root.remove()}
}
