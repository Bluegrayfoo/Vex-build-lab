import {openBrainSerialPort,closeBrainSerialPort} from './brainSerialLifecycle.js'
import {IQ2_USB} from './brainUsb.js'
import {brainUsbPort} from './brainConnections.js'
// IQ2 program stdio uses its dedicated USB User Port, not CDC command 0x27.
// Both ports are acquired on the USB screen and retained through the test.
export async function connectBrainConsole(brain,{serial=globalThis.navigator?.serial,signal,timeoutMs=30000}={}){
 const communications=brainUsbPort(brain)
 if(!serial?.requestPort)throw new Error('USB requires Chrome or Edge.')
 const port=await serial.requestPort({filters:[IQ2_USB]})
 // Never open or close the already-owned communications connection.
 if(port===communications)throw new Error('That is the communications port already connected. Choose the other Brain port: User Port on Windows, or the higher-numbered port on Mac.')
 if(port.readable||port.writable)throw new Error('That port is already in use. Select the unused Brain User Port, or close the app using it.')
 const info=port.getInfo();if(info.usbVendorId!==IQ2_USB.usbVendorId||info.usbProductId!==IQ2_USB.usbProductId)throw new Error('Choose the IQ2 Brain User Port.')
 let reader,writer,opened=false,closed=false,pending=null,text='',closePromise;const events=new EventTarget()
 const disconnect=()=>{if(closed)return closePromise;closed=true;pending?.reject(new Error('Brain USB User Port disconnected.'));pending=null;events.dispatchEvent(new Event('disconnect'));serial.removeEventListener('disconnect',lost);signal?.removeEventListener('abort',abort);closePromise=closeBrainSerialPort(port,async()=>{try{await reader?.cancel()}catch{}try{writer?.releaseLock()}catch{}try{reader?.releaseLock()}catch{}if(opened)try{await port.close()}catch{}});return closePromise}
 const lost=e=>{if(e.target===port||e.port===port)void disconnect()},abort=()=>void disconnect()
 try{
  if(signal?.aborted)throw new Error('Connection cancelled.')
  await openBrainSerialPort(port,{signal,label:'User Port'});opened=true
  if(signal?.aborted)throw new Error('Connection cancelled.')
  reader=port.readable.getReader();writer=port.writable.getWriter();serial.addEventListener('disconnect',lost);signal?.addEventListener('abort',abort,{once:true})
  void(async()=>{const decoder=new TextDecoder();try{while(!closed){const {value,done}=await reader.read();if(done)break;text+=decoder.decode(value,{stream:true});if(text.length>4096)text=text.slice(-4096);let end;while((end=text.indexOf('\n'))>=0){const line=text.slice(0,end).trim();text=text.slice(end+1);const match=/^BLAB_CODE ([a-f0-9]{32}) ([A-HJ-NP-Z2-9]{8})$/.exec(line);if(match&&pending?.nonce===match[1])pending.resolve(match[2])}}}catch(error){pending?.reject(error)}finally{void disconnect()}})()
  return {connected:()=>!closed&&!!port.readable,disconnect,watch:callback=>{events.addEventListener('disconnect',callback);return()=>events.removeEventListener('disconnect',callback)},requestCode:()=>{
   if(closed||pending)return Promise.reject(new Error('The Brain USB User Port is disconnected or busy.'))
   const nonce=Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');text=''
   return new Promise((resolve,reject)=>{
    const bytes=new TextEncoder().encode(`BLAB1 ${nonce}\n`)
    const send=()=>{if(pending?.nonce===nonce)writer.write(bytes).catch(error=>pending?.reject(error))}
    const retry=setInterval(send,1000)
    const timer=setTimeout(()=>pending?.reject(new Error('No test code received from the Brain User Port. Run the test again.')),timeoutMs)
    const clear=()=>{clearTimeout(timer);clearInterval(retry);pending=null}
    pending={nonce,resolve:code=>{clear();resolve(code)},reject:error=>{clear();reject(error)}};send()
   })
  }}
 }catch(error){await disconnect();throw error}
}
