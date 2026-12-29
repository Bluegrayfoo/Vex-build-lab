import {packet,decode,responseLength} from './brainProtocol.js'
import {registerBrain,forgetBrain} from './brainConnections.js'
export {brainPresence} from './brainConnections.js'
// IQ2 service/pairing exchange adapted from the owner's vex-iq-mcp/public/bluetooth.js.
// Protocol compatibility only: this is NOT manufacturer identity attestation.
export const IQ2_BLUETOOTH={advertisedService:0x0620,service:'08590f7e-db05-467e-8757-72f6faeb13d5',pin:'08590f7e-db05-467e-8757-72f6faeb13e5',tx:'08590f7e-db05-467e-8757-72f6faeb1306',rx:'08590f7e-db05-467e-8757-72f6faeb13f5',userTx:'08590f7e-db05-467e-8757-72f6faeb1316',userRx:'08590f7e-db05-467e-8757-72f6faeb1326'}

export async function connectBrain(bluetooth=globalThis.navigator?.bluetooth,getPin,{signal,timeoutMs=10000,pairingDelayMs=500,name}={}){
 if(!globalThis.isSecureContext)throw new Error('Brain connection requires an HTTPS page.')
 if(!bluetooth?.requestDevice)throw new Error('Open Build Lab in Chrome with Bluetooth support, or use WishFish affiliation.')
 if(typeof getPin!=='function')throw new Error('The Brain pairing-code prompt is unavailable.')
 const check=()=>{if(signal?.aborted)throw new Error('Brain pairing cancelled.')}
 check()
 // Keep the chooser directly in the click gesture. Names are not device identity.
 const filter={services:[IQ2_BLUETOOTH.advertisedService]};if(name!==undefined){filter.name=String(name).trim();if(!filter.name)throw new Error('Enter the name shown on your Brain.')}
 const device=await bluetooth.requestDevice({filters:[filter],optionalServices:[IQ2_BLUETOOTH.service]})
 let failed=false
 const disconnect=()=>{forgetBrain(device);device.gatt?.disconnect()}
 const operation=async promise=>{let timer;try{return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Brain connection timed out. Reconnect and try again.')),timeoutMs)})])}finally{clearTimeout(timer);check()}}
 signal?.addEventListener('abort',disconnect,{once:true})
 try{
  check()
  const gatt=await operation(device.gatt.connect().then(server=>{if(failed||signal?.aborted)disconnect();return server}))
  const service=await operation(gatt.getPrimaryService(IQ2_BLUETOOTH.service))
  const chars={}
  for(const key of ['pin','tx','rx','userTx','userRx'])chars[key]=await operation(service.getCharacteristic(IQ2_BLUETOOTH[key]))
  const write=bytes=>operation(chars.pin.writeValueWithResponse?chars.pin.writeValueWithResponse(bytes):chars.pin.writeValue(bytes))
  await write(Uint8Array.of(255,255,255,255)) // Ask the Brain to display its code.
  const code=await getPin();check()
  if(code===null)throw new Error('Brain pairing cancelled.')
  if(!/^\d{4}$/.test(code))throw new Error('Enter the four-digit code shown on the Brain.')
  const digits=Uint8Array.from(code,c=>Number(c))
  await write(digits)
  await new Promise(resolve=>setTimeout(resolve,pairingDelayMs));check()
  const reply=await operation(chars.pin.readValue())
  if(reply.byteLength!==4||!digits.every((n,i)=>reply.getUint8(i)===n))throw new Error('The Brain did not accept that code. Reconnect and enter the code shown on its screen.')
  if(!device.gatt.connected)throw new Error('The Brain disconnected before pairing completed.')
  device.addEventListener('gattserverdisconnected',()=>forgetBrain(device),{once:true})
  let pending=null
  const request=(command,data)=>new Promise((resolve,reject)=>{
   if(pending||!device.gatt.connected){reject(new Error('Bluetooth is unavailable or busy.'));return}
   const timer=setTimeout(()=>{pending=null;reject(new Error('Brain response timed out.'));disconnect()},timeoutMs)
   pending={command,bytes:new Uint8Array(),resolve:v=>{clearTimeout(timer);pending=null;resolve(v)},reject:e=>{clearTimeout(timer);pending=null;reject(e)}}
   operation(chars.rx.writeValueWithResponse?chars.rx.writeValueWithResponse(packet(command,data)):chars.rx.writeValue(packet(command,data))).catch(e=>{pending?.reject(e);disconnect()})
  })
  const receive=e=>{if(!pending)return;try{const p=pending,v=e.target.value,bytes=new Uint8Array(v.buffer,v.byteOffset,v.byteLength),joined=new Uint8Array(p.bytes.length+bytes.length);joined.set(p.bytes);joined.set(bytes,p.bytes.length);p.bytes=joined;if(joined.length>4096)throw new Error('Unexpected Bluetooth response size.');const size=responseLength(joined);if(size!==null&&joined.length>=size)p.resolve(decode(joined,p.command))}catch(error){pending?.reject(error);disconnect()}}
  chars.tx.addEventListener('characteristicvaluechanged',receive)
  device.addEventListener('gattserverdisconnected',()=>{chars.tx.removeEventListener('characteristicvaluechanged',receive);pending?.reject(new Error('Bluetooth disconnected.'))},{once:true})
  await operation(chars.tx.startNotifications())
  return registerBrain(device,{kind:'bluetooth',connected:()=>device.gatt.connected,disconnect,request,watch:callback=>{device.addEventListener('gattserverdisconnected',callback);return()=>device.removeEventListener('gattserverdisconnected',callback)}})
 }catch(error){failed=true;disconnect();throw error}
 finally{signal?.removeEventListener('abort',disconnect)}
}
