const radians=Math.PI/180
const limit=(n,min,max,label)=>{n=Number(n);if(!Number.isFinite(n)||n<min||n>max)throw Error(`${label} must be ${min}–${max}`);return n}
const speed=(value=50,unit='PERCENT')=>limit(value,0,{PERCENT:100,RPM:120,DPS:720}[unit]??100,'Velocity')/({PERCENT:100,RPM:120,DPS:720}[unit]??100)
const distance=(n,unit)=>Number(n)*(unit==='INCHES'?.0254:unit==='CM'?.01:.001)
export function createPythonState(ports=new Map(),options={}){
  return {python:true,running:true,status:'Loading Python…',ports,virtual:!!options.virtual,commands:new Map(),stops:new Map(),torques:new Map(),motors:new Map(),motions:new Map(),positions:new Map(),velocities:new Map(),output:[],screen:[],screenBackground:'BLACK',screenState:{row:1,column:1,pen:'WHITE',fill:'TRANSPARENT',width:1,font:'MONO12',origin:[0,0],clip:[0,0,160,108]},sensorValues:structuredClone(options.sensorValues||{}),inputs:{...options.inputs},time:0,pose:{x:0,z:0,heading:0},drive:null,driveSettings:{speed:.5,turnSpeed:.5,timeout:0,stopping:'BRAKE'},timers:new Set(),pendingInput:null,options}
}
export function finishPython(run,status='Stopped'){
  if(!run)return
  run.running=false;run.status=status;run.worker?.terminate();run.worker=null
  for(const timer of run.timers??[])clearTimeout(timer)
  run.timers?.clear();run.commands.clear();if(status!=='Finished')run.stops.clear();run.motions?.clear();run.drive=null;run.pendingInput=null
  if(run.audio){
    const close=()=>run.audio.close?.().catch(()=>{})
    if(status==='Finished'){const timer=setTimeout(()=>{run.timers.delete(timer);close()},Math.max(0,(run.audioUntil||0)-run.audio.currentTime)*1000+100);run.timers.add(timer)}
    else close()
  }
}
function motor(run,port){
  const device=run.ports.get(Number(port))
  if(!device||device.kind!=='Motor')throw Error(`Port ${port} must have a Motor assigned in Devices.`)
  if(!run.motors.has(port))run.motors.set(port,{id:device.id,reversed:!!device.reversed,offset:-(run.positions.get(device.id)||0),speed:.5,stopping:'BRAKE',timeout:0,torque:1})
  return run.motors.get(port)
}
const position=(run,m)=>((run.positions.get(m.id)||0)*(m.reversed?-1:1)+m.offset)/radians
function stopMotor(run,m,mode=m.stopping){if(!['COAST','BRAKE','HOLD'].includes(mode))throw Error('Stopping mode must be COAST, BRAKE, or HOLD');run.commands.delete(m.id);run.motions.delete(m.id);run.stops.set(m.id,mode)}
export function pythonRequest(run,request){
  if(!run.running)throw Error('Program stopped')
  const {op,method,args=[],port}=request
  if(op==='device'){
    let device=run.ports.get(Number(port))
    if(!device&&run.virtual){device={id:`virtual-${port}`,kind:request.kind};run.ports.set(Number(port),device)}
    if(!device||device.kind!==request.kind)throw Error(`Port ${port} must have a ${request.kind} assigned in Devices.`)
    run.sensorValues[device.id]??={current:0,power:0,torque:0,efficiency:100,temperature:25,object_distance:2000,object_velocity:0,object_size:'SMALL',color:'BLACK',hue:0,brightness:0,rgb:{red:0,green:0,blue:0,clear:0},objects:[]}
    if(request.kind==='Motor'){const m=motor(run,port);m.reversed=!!request.reversed;m.offset=-(run.positions.get(m.id)||0)*(m.reversed?-1:1)}
    return device.id
  }
  if(op==='time')return run.time
  if(op==='motor'){
    const m=motor(run,port),sign=m.reversed?-1:1
    if(method==='set_velocity'){m.speed=speed(...args);if(run.commands.has(m.id))run.commands.set(m.id,Math.sign(run.commands.get(m.id))*m.speed);return}
    if(method==='set_stopping'){if(!['COAST','BRAKE','HOLD'].includes(args[0]))throw Error('Unknown stopping mode');m.stopping=args[0];return}
    if(method==='set_timeout'){m.timeout=limit(args[0],0,3600000,'Timeout')*(args[1]==='MSEC'?.001:1);return}
    if(method==='set_reversed'){m.reversed=!!args[0];return}
    if(method==='set_max_torque'){m.torque=limit(args[0],0,args[1]==='NM'?.4:100,'Maximum torque')/(args[1]==='NM'?.4:100);run.torques.set(m.id,m.torque);return}
    if(method==='set_position'||method==='reset_position'){m.offset=(method==='reset_position'?0:Number(args[0])*(args[1]==='TURNS'?360:1))*radians-(run.positions.get(m.id)||0)*sign;return}
    if(method==='stop'){stopMotor(run,m,args[0]??m.stopping);return}
    if(['spin','spin_for','spin_to_position'].includes(method)){
      let direction=1,amount=null,units='DEGREES',velocity=null,velocityUnits='PERCENT'
      if(method==='spin'){[direction,velocity,velocityUnits='PERCENT']=args;direction=direction==='REVERSE'?-1:1}
      else if(method==='spin_for'){[direction,amount,units='DEGREES',velocity,velocityUnits='PERCENT']=args;direction=direction==='REVERSE'?-1:1}
      else {[amount,units='DEGREES',velocity,velocityUnits='PERCENT']=args;amount=Number(amount)*(units==='TURNS'?360:1)-position(run,m);direction=Math.sign(amount)||1;amount=Math.abs(amount);units='DEGREES'}
      const rate=velocity==null?m.speed:speed(velocity,velocityUnits)
      if(amount!==null&&!Number.isFinite(Number(amount)))throw Error('Movement amount must be finite')
      if(amount<0){amount=-amount;direction=-direction}
      run.motions.delete(m.id);run.stops.delete(m.id);run.commands.set(m.id,direction*sign*rate)
      if(amount!==null){
        if(rate===0&&amount!==0)throw Error('A finite movement needs nonzero velocity')
        const timed=units==='SECONDS'||units==='MSEC'
        run.motions.set(m.id,{start:run.positions.get(m.id)||0,angle:Number(amount)*(units==='TURNS'?360:1)*radians,direction:direction*sign,until:timed?run.time+Number(amount)*(units==='MSEC'?.001:1):null,deadline:m.timeout?run.time+m.timeout:Infinity,mode:m.stopping})
      }
      return
    }
    if(method==='position')return position(run,m)/(args[0]==='TURNS'?360:1)
    if(method==='velocity')return (run.velocities.get(m.id)||0)*sign/({PERCENT:Math.PI*4/100,RPM:Math.PI/30,DPS:radians}[args[0]??'PERCENT']??1)
    if(method==='is_done')return !run.motions.has(m.id)
    if(method==='is_spinning')return Math.abs(run.velocities.get(m.id)||0)>.001
    if(method==='direction')return (run.commands.get(m.id)||0)*sign<0?'REVERSE':'FORWARD'
    if(method==='get_timeout')return m.timeout*(args[0]==='MSEC'?1000:1)
    if(method==='count')return 1
    // Electrical and thermal telemetry is not fabricated from commanded speed.
    if(['current','power','torque','efficiency','temperature'].includes(method)){
      const value=run.sensorValues[m.id]?.[method];if(value!==undefined)return value
      throw Error(`Motor ${method} requires a simulated telemetry input; set it in Runtime inputs.`)
    }
  }
  if(op==='drivetrain'){
    const d=run.driveSettings
    if(method==='set_drive_velocity'){d.speed=speed(...args);return}
    if(method==='set_turn_velocity'){d.turnSpeed=speed(...args);return}
    if(method==='set_timeout'){d.timeout=Number(args[0])*(args[1]==='MSEC'?.001:1);return}
    if(method==='set_stopping'){d.stopping=args[0];return}
    if(method==='set_heading'||method==='set_rotation'){d.headingOffset=Number(args[0])-run.pose.heading/radians;return}
    if(method==='heading')return ((run.pose.heading/radians+(d.headingOffset||0))%360+360)%360
    if(method==='rotation')return run.pose.heading/radians+(d.headingOffset||0)
    if(method==='is_done')return !run.drive?.target
    if(method==='is_moving')return !!run.drive
    if(method==='stop'){run.drive=null;run.driveStopped=d.stopping;return}
    if(method==='velocity')return Math.hypot(run.pose.vx||0,run.pose.vz||0)*(args[0]==='PERCENT'?100:1)
    if(method==='current')return [...run.ports.values()].filter(device=>device.kind==='Motor').reduce((sum,device)=>sum+Number(run.sensorValues[device.id]?.current||0),0)
    if(['drive','drive_for','turn','turn_for','turn_to_heading','turn_to_rotation'].includes(method)){
      const turning=method.startsWith('turn'),absolute=method.startsWith('turn_to'),direction=args[0]
      let sign=['REVERSE','RIGHT'].includes(direction)?-1:1
      let amount=Number(args[1]),unit=args[2],velocity=args[3],velocityUnit=args[4]
      if(method==='drive'||method==='turn'){velocity=args[1];velocityUnit=args[2]}
      if(absolute){amount=Number(args[0])-(run.pose.heading/radians+(d.headingOffset||0));if(method==='turn_to_heading')amount=((amount+180)%360+360)%360-180;sign=-(Math.sign(amount)||1);amount=Math.abs(amount);unit='DEGREES';velocity=args[2];velocityUnit=args[3]}
      if(amount<0){sign=-sign;amount=-amount}
      const rate=velocity==null?(turning?d.turnSpeed:d.speed):speed(velocity,velocityUnit)
      run.drive={drive:turning?0:sign*rate,turn:turning?sign*rate:0,start:{...run.pose},travel:0,last:{...run.pose},target:method==='drive'||method==='turn'?null:turning?amount*radians:distance(amount,unit),turning,sign,deadline:d.timeout?run.time+d.timeout:Infinity}
      return
    }
  }
  if(op==='input_value')return run.inputs[request.key]??request.fallback??false
  if(op==='sensor'){
    const device=run.ports.get(Number(port)),key=device?.id??'inertial',state=run.sensorValues[key]??={}
    if(method==='set_heading'||method==='set_rotation'){state[method.slice(4)]=Number(args[0])-run.pose.heading/radians;return}
    if(method.startsWith('set_')){state[method.slice(4)]=args[0];return}
    if(method==='calibrate'){state.calibratingUntil=run.time+(Number(args[0])||2);state.headingOffset=-run.pose.heading/radians;return}
    if(method==='is_calibrating')return run.time<(state.calibratingUntil||0)
    if(method==='heading')return ((run.pose.heading/radians+(state.heading??state.headingOffset??0))%360+360)%360
    if(method==='rotation')return run.pose.heading/radians+(state.rotation??state.headingOffset??0)
    if(method==='acceleration')return (run.pose.acceleration?.[args[0]]??(args[0]==='ZAXIS'?1:0))
    if(method==='gyro_rate')return args[0]==='ZAXIS'?(run.pose.angularVelocity||0)/radians:0
    if(method==='orientation')return args[0]==='YAW'?run.pose.heading/radians:run.pose[args[0]?.toLowerCase()]||0
    if(method==='pressing')return !!run.inputs[`port:${port}`]
    if(method==='installed')return !!device||key==='inertial'
    if(state[method]!==undefined)return state[method]
    if(method==='is_object_detected'||method==='is_near_object')return Number(state.object_distance??Infinity)<(method==='is_near_object'?200:2000)
    if(method==='object_distance')return Number(state.object_distance??2000)/(args[0]==='INCHES'?25.4:args[0]==='CM'?10:1)
    throw Error(`${device?.kind||'Inertial'}.${method} needs a simulated reading. Set it in Runtime inputs.`)
  }
  if(op==='screen'){
    const s=run.screenState
    if(method==='row'||method==='column')return s[method]
    if(method==='set_cursor'){s.row=Math.max(1,Number(args[0]));s.column=Math.max(1,Number(args[1]));return}
    if(method==='next_row'){s.row++;s.column=1;return}
    if(method==='set_font'){s.font=args[0];return}
    if(method==='set_pen_color'){s.pen=args[0];return}
    if(method==='set_fill_color'){s.fill=args[0];return}
    if(method==='set_pen_width'){s.width=Number(args[0]);return}
    if(method==='set_origin'){s.origin=args.map(Number);return}
    if(method==='set_clip_region'){s.clip=args.map(Number);return}
    if(method==='get_string_width'||method==='get_string_height'){
      const size=Number(s.font.match(/\d+/)?.[0])||12
      if(method==='get_string_height')return size
      if(globalThis.OffscreenCanvas){const context=new OffscreenCanvas(1,1).getContext('2d');context.font=`${size}px monospace`;return context.measureText(String(args[0])).width}
      return String(args[0]).length*size*.6
    }
    if(method==='render')return true
    if(method==='clear_screen'){run.screen=[];run.screenBackground=args[0]||'BLACK'}
    else{run.screen.push({method,args,state:{...s}});if(method==='print')s.column+=String(args[0]).length}
    if(run.screen.length>2000)run.screen.splice(0,run.screen.length-2000)
    return
  }
  if(op==='sound'){
    run.sound=request
    run.audioNodes??=new Set()
    if(request.stop){for(const node of run.audioNodes){try{node.stop()}catch{/* Already ended. */}}run.audioNodes.clear();return}
    if(request.data&&run.audio){const bytes=Uint8Array.from(atob(request.data),c=>c.charCodeAt(0));run.audioUntil=run.audio.currentTime+10;run.audio.decodeAudioData(bytes.buffer).then(buffer=>{if(!run.running&&run.status!=='Finished')return;const node=run.audio.createBufferSource();node.buffer=buffer;node.connect(run.audio.destination);run.audioNodes.add(node);node.onended=()=>run.audioNodes.delete(node);node.start()}).catch(e=>run.output.push(`Audio: ${e.message}`));return}
    if(run.audio){
      const pattern=request.name?({TADA:[523,659,784],SIREN:[440,880,440,880],SIREN2:[600,1000,600,1000],WRONG_WAY:[660,330],WRONG_WAY_SLOW:[660,440,330],POWER_DOWN:[660,440,220],FILLUP:[220,330,440,550,660]}[request.name]||[440,550,440]):[Number(request.frequency)||440]
      const duration=Math.min(10,Number(request.seconds)||.2),start=run.audio.currentTime
      pattern.forEach((frequency,index)=>{const osc=run.audio.createOscillator(),gain=run.audio.createGain();osc.frequency.value=frequency;gain.gain.value=.07;osc.connect(gain);gain.connect(run.audio.destination);run.audioNodes.add(osc);osc.onended=()=>run.audioNodes.delete(osc);osc.start(start+index*duration);osc.stop(start+(index+1)*duration)})
      run.audioUntil=start+pattern.length*duration
    }
    return
  }
  if(op==='battery')return run.inputs[`battery:${method}`]??({capacity:100,voltage:7.2,current:0,temperature:25}[method])
  throw Error(`VEX ${op}.${method||''} is not modeled by this simulator yet.`)
}
export function tickPython(run,dt,positions,pose){
  if(!run?.running)return
  run.time+=dt
  if(positions){for(const [id,value]of positions)run.velocities.set(id,(value-(run.positions.get(id)??value))/dt);run.positions=new Map(positions)}
  else if(run.virtual){for(const [id,command]of run.commands){run.velocities.set(id,command*Math.PI*4);run.positions.set(id,(run.positions.get(id)||0)+command*Math.PI*4*dt)}}
  if(pose)run.pose=pose
  else if(run.virtual&&run.drive){run.pose.heading-=run.drive.turn*2*dt;run.pose.vx=Math.sin(run.pose.heading)*run.drive.drive*.4;run.pose.vz=Math.cos(run.pose.heading)*run.drive.drive*.4;run.pose.x+=run.pose.vx*dt;run.pose.z+=run.pose.vz*dt}
  for(const [id,m]of run.motions){if(run.time>=m.deadline||(m.until!==null?run.time>=m.until:((run.positions.get(id)||0)-m.start)*m.direction>=m.angle-1e-5)){run.motions.delete(id);run.commands.delete(id);run.stops.set(id,m.mode)}}
  const d=run.drive
  if(d?.target!=null){d.travel+=Math.hypot(run.pose.x-d.last.x,run.pose.z-d.last.z);d.last={...run.pose};if(run.time>=d.deadline||(d.turning?(run.pose.heading-d.start.heading)*-d.sign>=d.target:d.travel>=d.target)){run.drive=null;run.driveStopped=run.driveSettings.stopping}}
  if(run.sourceFinished&&!run.commands.size&&!run.drive)finishPython(run,'Finished')
}
export function startPython(source,ports=new Map(),options={}){
  if(typeof SharedArrayBuffer==='undefined'||!globalThis.crossOriginIsolated)throw Error('Python requires an isolated browser context. Reload the page after the update; use a browser that supports cross-origin isolation.')
  const run=createPythonState(ports,options),mailbox=new SharedArrayBuffer(1024*1024),header=new Int32Array(mailbox,0,4),bytes=new Uint8Array(mailbox,16),encoder=new TextEncoder()
  const worker=run.worker=new Worker('/python-runtime/worker.mjs',{type:'module'})
  const reply=value=>{if(!run.running)return;let data=encoder.encode(JSON.stringify(value));if(data.length>bytes.length)data=encoder.encode(JSON.stringify({error:'Response exceeds the runtime mailbox size'}));bytes.set(data);Atomics.store(header,1,data.length);Atomics.store(header,0,1);Atomics.notify(header,0)}
  worker.onmessage=({data})=>{
    if(!run.running)return
    if(data.type==='status')run.status=data.status
    else if(data.type==='output'){run.output.push(data.text);if(run.output.length>200)run.output.shift()}
    else if(data.type==='output_batch'){run.output.push(...data.lines);run.output=run.output.slice(-200)}
    else if(data.type==='error'){
      run.error=data.message
      const line=[...data.message.matchAll(/File "<(?:program|blocks)>", line (\d+)/g)].at(-1)?.[1]
      finishPython(run,line?`Python error · line ${line}`:'Python error')
    }
    else if(data.type==='finished'){
      run.sourceFinished=true
      if(run.commands.size||run.drive){run.status='Program complete · motors running';run.worker?.terminate();run.worker=null}
      else finishPython(run,'Finished')
    }
    else if(data.type==='rpc'){
      const request=data.request
      try{
        if(request.op==='wait'){const ms=limit(request.seconds,0,86400,'Wait')*1000;const timer=setTimeout(()=>{run.timers.delete(timer);reply({value:null})},ms);run.timers.add(timer)}
        else if(request.op==='input'){run.pendingInput={prompt:request.prompt,answer:text=>{run.pendingInput=null;reply({value:text})}};run.status='Waiting for input'}
        else reply({value:pythonRequest(run,request)??null})
      }catch(e){reply({error:e.message})}
    }
  }
  worker.onerror=e=>{run.error=e.message||'Python worker failed to load';finishPython(run,'Python worker error')}
  try{const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;if(Audio)run.audio=new Audio()}catch{/* Sound remains visible in output state if audio is unavailable. */}
  worker.postMessage({source,mailbox})
  return run
}
