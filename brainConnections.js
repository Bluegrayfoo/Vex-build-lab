import {transferBrainTest} from './brainProtocol.js'
const connections=new WeakMap()
export function registerBrain(device,connection){connections.set(device,connection);return device}
export function forgetBrain(device){connections.delete(device)}
export function isBrainConnected(device){return !!device&&!!connections.get(device)?.connected()}
export function disconnectBrain(device){const c=device&&connections.get(device);connections.delete(device);if(c)return c.disconnect();else return device?.gatt?.disconnect()}
export function watchBrainDisconnect(device,callback){const c=connections.get(device);return c?.watch(callback)||(()=>{})}
export function brainPresence(device){const c=connections.get(device);if(!c?.connected())throw new Error('Connect and verify your VEX IQ 2nd-generation Brain first.');return {deviceName:String(device.name||'IQ2 Brain').slice(0,80),verification:c.kind==='usb'?'browser-usb-iq2':'browser-paired-iq2'}}
export async function downloadBrainTest(device,slot,confirmed,onProgress,fetcher=globalThis.fetch){
 brainPresence(device)
 if(!confirmed)throw new Error('Confirm the program-slot overwrite before downloading.')
 if(!Number.isInteger(slot)||slot<1||slot>8)throw new Error('Choose a program slot from 1 to 8.')
 const c=connections.get(device);if(c.busy)throw new Error('A test download is already in progress.')
 c.busy=true
 try{const response=await fetcher('/brain-test/build-lab-test.bin',{cache:'no-cache'});if(!response.ok)throw new Error('The test program could not be loaded.');const bytes=new Uint8Array(await response.arrayBuffer());await transferBrainTest(c.request,slot,bytes,onProgress)}finally{c.busy=false}
}

export function brainUsbPort(device){brainPresence(device);const connection=connections.get(device);if(connection.kind!=='usb'||!connection.port)throw new Error('Connect the Brain using USB.');return connection.port}
