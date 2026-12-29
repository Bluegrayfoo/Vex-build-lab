import {openBrainSerialPort,closeBrainSerialPort} from './brainSerialLifecycle.js'
import {packet,decode,responseLength} from './brainProtocol.js'
import {registerBrain,forgetBrain} from './brainConnections.js'
// IDs from the installed VEX Robotics extension's IQ2 device definitions.
export const IQ2_USB={usbVendorId:0x2888,usbProductId:0x0200}
export async function connectBrainUsb(serial=globalThis.navigator?.serial,{signal,timeoutMs=10000}={}){
 if(!globalThis.isSecureContext)throw new Error('USB requires an HTTPS page.')
 if(!serial?.requestPort)throw new Error('Open Build Lab in Chrome or Edge with USB serial support.')
 const port=await serial.requestPort({filters:[IQ2_USB]})
 const info=port.getInfo();if(info.usbVendorId!==IQ2_USB.usbVendorId||info.usbProductId!==IQ2_USB.usbProductId)throw new Error('Select a VEX IQ 2nd-generation Brain.')
 let reader,writer,pending,opened=false,closing=false,closed=false,closePromise
 const device=new EventTarget();device.name='IQ2 Brain (USB)'
 const check=()=>{if(signal?.aborted||closing)throw new Error('USB connection cancelled.')}
 const disconnect=()=>{if(closing)return closePromise;closing=true;forgetBrain(device);pending?.reject(new Error('USB disconnected.'));pending=null;device.dispatchEvent(new Event('disconnect'));serial.removeEventListener('disconnect',lost);closePromise=closeBrainSerialPort(port,async()=>{try{await reader?.cancel()}catch{}try{writer?.releaseLock()}catch{}try{reader?.releaseLock()}catch{}if(opened)try{await port.close()}catch{}closed=true});return closePromise}
 const lost=e=>{if(e.target===port||e.port===port)void disconnect()}
 const abort=()=>void disconnect()
 const request=(command,data,raw=false)=>{
  if(pending||closing)return Promise.reject(new Error('USB connection is unavailable or busy.'))
  return new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>{pending=null;reject(new Error('Brain response timed out. Select the communications port (lower ID on Mac).'));void disconnect()},timeoutMs)
   pending={command,raw,bytes:new Uint8Array(),resolve:value=>{clearTimeout(timer);pending=null;resolve(value)},reject:error=>{clearTimeout(timer);pending=null;reject(error)}}
   writer.write(raw?Uint8Array.of(0xc9,0x36,0xb8,0x47,command):packet(command,data)).catch(e=>{pending?.reject(e);void disconnect()})
  })
 }
 try{
  check();await openBrainSerialPort(port,{signal,label:'Communications Port'});opened=true;check()
  reader=port.readable.getReader();writer=port.writable.getWriter();serial.addEventListener('disconnect',lost);signal?.addEventListener('abort',abort,{once:true})
  void (async()=>{try{while(!closing){const {value,done}=await reader.read();if(done)break;if(!pending)continue;const p=pending,joined=new Uint8Array(p.bytes.length+value.length);joined.set(p.bytes);joined.set(value,p.bytes.length);p.bytes=joined;if(joined.length>4096)throw new Error('Unexpected USB response size.');const size=p.raw?(joined.length>=4?4+joined[3]:null):responseLength(joined);if(size!==null&&joined.length>=size){if(joined.length!==size)throw new Error('Unexpected USB response data.');if(p.raw){if(size!==12||joined[0]!==0xaa||joined[1]!==0x55||joined[2]!==0xa4)throw new Error('Not a supported Brain system response.');p.resolve(joined.subarray(4))}else {try{p.resolve(decode(joined,p.command))}catch(error){if(error.code==='brain/command-rejected')p.reject(error);else throw error}}}}}catch(error){pending?.reject(error)}finally{void disconnect()}})()
  await request(0xa4,undefined,true);check()
  return registerBrain(device,{kind:'usb',port,connected:()=>opened&&!closing&&!closed&&!!port.readable,disconnect,request,watch:callback=>{device.addEventListener('disconnect',callback);return()=>device.removeEventListener('disconnect',callback)}})
 }catch(error){await disconnect();throw error}finally{signal?.removeEventListener('abort',abort)}
}
