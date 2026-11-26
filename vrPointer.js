// Browser pointer capture requires a physical DOM pointer. XR rays instead
// keep capture locally while delivering bubbling events to the same controls.
export function createVRPointer(root,id=91){
 let down=null,captured=null,last=null,moved=false
 const at=(x,y)=>document.elementFromPoint(x,y)
 const dispatch=(target,type,x,y)=>{
  if(!target)return
  const restore=[]
  for(let el=target;el;el=el.parentElement){
   for(const [name,fn] of Object.entries({setPointerCapture:()=>{captured=el},releasePointerCapture:()=>{captured=null},hasPointerCapture:()=>captured===el})){
    const own=Object.getOwnPropertyDescriptor(el,name);Object.defineProperty(el,name,{configurable:true,value:fn});restore.push(()=>own?Object.defineProperty(el,name,own):delete el[name])
   }
   if(el===root)break
  }
  try{target.dispatchEvent(new PointerEvent(type,{bubbles:true,clientX:x,clientY:y,pointerId:id,pointerType:'mouse',button:0,buttons:type==='pointerup'?0:1,isPrimary:true}))}finally{restore.reverse().forEach(fn=>fn())}
 }
 const click=target=>{
  if(target?.matches('input,textarea'))target.focus()
  if(target instanceof HTMLSelectElement){target.selectedIndex=(target.selectedIndex+1)%target.options.length;target.dispatchEvent(new Event('change',{bubbles:true}))}
  else target?.click?.()
 }
 return {
  start(x,y){down=at(x,y);last={x,y,startX:x,startY:y};moved=false;dispatch(down,'pointerdown',x,y)},
  move(x,y){if(!down)return;moved ||= Math.hypot(x-last.startX,y-last.startY)>5;last={...last,x,y};dispatch(captured||at(x,y)||down,'pointermove',x,y)},
  end(cancel=false){if(!down)return;const target=down;dispatch(captured||down,cancel?'pointercancel':'pointerup',last.x,last.y);if(!cancel&&!moved)click(target);down=null;captured=null},
  click(x,y){click(at(x,y))},
  get active(){return Boolean(down)},
 }
}
