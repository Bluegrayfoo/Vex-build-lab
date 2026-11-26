import {useEffect,useRef,useState} from 'react'
export default function PythonRuntimePanel({getRun}){
  const [,refresh]=useState(0),[answer,setAnswer]=useState(''),canvas=useRef(null),images=useRef(new Map())
  useEffect(()=>{const timer=setInterval(()=>refresh(n=>n+1),100);return()=>clearInterval(timer)},[])
  const run=getRun()
  useEffect(()=>{
    const context=canvas.current?.getContext('2d');if(!context||!run)return
    context.fillStyle=String(run.screenBackground||'BLACK').toLowerCase();context.fillRect(0,0,160,108)
    for(const command of run.screen||[]){
      const {method,args:a,state:s}=command,transparent=s.fill==='TRANSPARENT'
      context.save()
      if(s.clip){context.beginPath();context.rect(...s.clip);context.clip()}
      if(s.origin)context.translate(...s.origin)
      context.strokeStyle=String(s.pen).toLowerCase();context.fillStyle=String(s.fill).toLowerCase();context.lineWidth=s.width
      const fontSize=Number(s.font?.match(/\d+/)?.[0])||20;context.font=`${fontSize}px monospace`;context.textBaseline='top'
      if(method==='print'||method==='print_at'){context.fillStyle=String(s.pen).toLowerCase();context.fillText(String(a[0]),method==='print_at'?a[1]:(s.column-1)*fontSize*.6,method==='print_at'?a[2]:(s.row-1)*fontSize)}
      if(method==='clear_row'){context.fillStyle=String(run.screenBackground||'BLACK').toLowerCase();context.fillRect(0,(Number(a[0])-1)*fontSize,160,fontSize)}
      if(method==='draw_pixel'){context.fillStyle=context.strokeStyle;context.fillRect(a[0],a[1],s.width,s.width)}
      if(method==='draw_line'){context.beginPath();context.moveTo(a[0],a[1]);context.lineTo(a[2],a[3]);context.stroke()}
      if(method==='draw_rectangle'){if(a[4])context.fillStyle=String(a[4]).toLowerCase();if(!transparent||a[4])context.fillRect(...a.slice(0,4));context.strokeRect(...a.slice(0,4))}
      if(method==='image'){let image=images.current.get(a[0]);if(!image){image=new Image();image.src=`data:${a[3]};base64,${a[0]}`;images.current.set(a[0],image)}if(image.complete&&image.naturalWidth)context.drawImage(image,a[1],a[2])}
      if(method==='draw_circle'){context.beginPath();context.arc(a[0],a[1],Math.max(0,a[2]),0,Math.PI*2);if(a[3])context.fillStyle=String(a[3]).toLowerCase();if(!transparent||a[3])context.fill();context.stroke()}
      context.restore()
    }
  })
  if(!run)return null
  const input=(key,value)=>{run.inputs[key]=value;refresh(n=>n+1)}
  const sensor=(id,key,value)=>{(run.sensorValues[id]??={})[key]=value;refresh(n=>n+1)}
  return <section className="python-runtime-panel">
    <details open><summary>Python output · {run.status}</summary><div className="python-runtime-output"><canvas ref={canvas} width="160" height="108" aria-label="Simulated brain screen"/><pre role={run.error?'alert':undefined}>{[...run.output,run.error].filter(Boolean).join('\n')||'Console output appears here.'}</pre></div>
      {run.pendingInput&&<form onSubmit={e=>{e.preventDefault();run.pendingInput.answer(answer);run.status='Running';setAnswer('')}}><label>{run.pendingInput.prompt||'Python input'}<input autoFocus value={answer} onChange={e=>setAnswer(e.target.value)}/></label><button>Send</button></form>}
    </details>
    <details><summary>Runtime inputs</summary><p>Buttons and controller values are simulated inputs. Gyro and motor position follow physics. Optical color, electrical telemetry, and other fields below are explicit test readings with editable defaults; they are not measured electrical or optical physics. <a href="/python-runtime/README.md" target="_blank" rel="noreferrer">Runtime support and limitations</a></p>
      <div className="python-input-grid">{['brain:Left','brain:Right','brain:Check',...['EUp','EDown','FUp','FDown','L3','R3'].map(n=>`controller:${n}`)].map(key=><label key={key}><input type="checkbox" checked={!!run.inputs[key]} onChange={e=>input(key,e.target.checked)}/>{key.replace(':',' ')}</label>)}
      {['A','B','C','D'].map(axis=><label key={axis}>Controller axis {axis}<input type="range" min="-100" max="100" value={run.inputs[`controller:${axis}`]||0} onChange={e=>input(`controller:${axis}`,Number(e.target.value))}/></label>)}</div>
      {[...run.ports].map(([port,device])=><fieldset key={port}><legend>Port {port} · {device.kind}</legend>
        {['Bumper','Touchled'].includes(device.kind)&&<label><input type="checkbox" checked={!!run.inputs[`port:${port}`]} onChange={e=>input(`port:${port}`,e.target.checked)}/>Pressed</label>}
        {(device.kind==='Motor'?['current','power','torque','efficiency','temperature']:device.kind==='Distance'?['object_distance','object_velocity']:['Optical','ColorSensor'].includes(device.kind)?['object_distance','brightness','hue']:[]).map(key=><label key={key}>{key.replaceAll('_',' ')}<input type="number" value={run.sensorValues[device.id]?.[key]??''} placeholder="Not supplied" onChange={e=>sensor(device.id,key,e.target.value===''?undefined:Number(e.target.value))}/></label>)}
        {['Optical','ColorSensor'].includes(device.kind)&&<label>Color<select value={run.sensorValues[device.id]?.color||''} onChange={e=>sensor(device.id,'color',e.target.value)}><option value="">Choose test reading</option>{['RED','GREEN','BLUE','YELLOW','ORANGE','PURPLE','CYAN','WHITE','BLACK'].map(c=><option key={c}>{c}</option>)}</select></label>}
        {device.kind==='Distance'&&<label>Object size<select value={run.sensorValues[device.id]?.object_size||''} onChange={e=>sensor(device.id,'object_size',e.target.value)}><option value="">Choose test reading</option>{['SMALL','MEDIUM','LARGE'].map(c=><option key={c}>{c}</option>)}</select></label>}
        {['Vision','AiVision'].includes(device.kind)&&<label>Test detections (JSON array)<textarea defaultValue={JSON.stringify(run.sensorValues[device.id]?.objects||[])} onBlur={e=>{try{const objects=JSON.parse(e.target.value);if(!Array.isArray(objects))throw Error('Use an array');sensor(device.id,'objects',objects);e.target.setCustomValidity('')}catch{e.target.setCustomValidity('Enter a JSON array of detected objects');e.target.reportValidity()}}}/></label>}
        {['Pneumatic','Touchled','Optical'].includes(device.kind)&&<pre>{JSON.stringify(Object.fromEntries(Object.entries(run.sensorValues[device.id]||{}).filter(([key])=>['pump','CYLINDER1','CYLINDER2','CYLINDERALL','light','light_power','color','fade'].includes(key))),null,2)}</pre>}
      </fieldset>)}
    </details>
  </section>
}
