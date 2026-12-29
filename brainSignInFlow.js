import {brainPresence,downloadBrainTest} from './brainConnections.js'
// Browser-side workflow ordering and screen-code comparison, not hardware attestation.
const flows=new WeakMap(),completed=new WeakMap()
const MAX_AGE=30*60*1000,CODE_AGE=5*60*1000
function read(token){const flow=token&&flows.get(token);if(!flow||Date.now()-flow.startedAt>MAX_AGE)throw new Error('Start again with Bluetooth pairing.');return flow}
function expired(){return Object.assign(new Error('The code expired or has too many incorrect attempts. Run the test again.'),{code:'brain/test-expired'})}
export function startBrainSignIn(bluetooth){if(brainPresence(bluetooth).verification!=='browser-paired-iq2')throw new Error('Pair the Brain over Bluetooth first.');const token={};flows.set(token,{startedAt:Date.now(),usb:null,downloaded:false});return token}
export function attachBrainUsb(token,usb){const flow=read(token);if(brainPresence(usb).verification!=='browser-usb-iq2')throw new Error('Connect the Brain using USB next.');if(flow.usb)completed.delete(flow.usb);Object.assign(flow,{usb,downloaded:false,console:null,expected:null,verifiedUntil:0});return usb}
export function attachBrainConsole(token,console){const flow=read(token);if(!flow.usb||!console.connected())throw new Error('Connect both Brain USB ports first.');completed.delete(flow.usb);Object.assign(flow,{console,downloaded:false,expected:null,verifiedUntil:0})}
export async function runBrainSignInTest(token,slot,confirmed,onProgress,fetcher){
 const flow=read(token),usb=flow.usb,console=flow.console
 if(!usb||!console?.connected())throw new Error('Connect the Brain communications and User Ports before downloading.')
 completed.delete(usb);Object.assign(flow,{downloaded:false,expected:null,verifiedUntil:0,attempts:0})
 await downloadBrainTest(usb,slot,confirmed,onProgress,fetcher)
 // Send a fresh request ID only after the new program has started; old output cannot match it.
 const code=await console.requestCode()
 if(read(token).usb!==usb||read(token).console!==console)throw new Error('The connection changed. Repeat the USB check.')
 brainPresence(usb);if(!console.connected()||!/^([A-HJ-NP-Z2-9]){8}$/.test(code))throw new Error('No valid code was received from the Brain.')
 Object.assign(flow,{downloaded:true,expected:code,expiresAt:Date.now()+CODE_AGE})
}
export function confirmBrainSignIn(token,entered){
 const flow=read(token)
 if(!flow.downloaded)throw new Error('Download and run the test before continuing.')
 brainPresence(flow.usb)
 if(!flow.console?.connected())throw new Error('Reconnect the Brain USB User Port and repeat the test.')
 if(!flow.expected||Date.now()>=flow.expiresAt||flow.attempts>=5){flow.expected=null;throw expired()}
 const normalized=String(entered||'').trim().toUpperCase().replace(/[\s-]/g,'')
 if(normalized!==flow.expected){flow.attempts++;if(flow.attempts>=5){flow.expected=null;throw expired()}throw new Error('That code does not match the Brain screen. Try again.')}
 flow.expected=null;flow.verifiedUntil=flow.expiresAt;completed.set(flow.usb,token);return flow.usb
}
export function brainSignInPresence(usb){const flow=read(usb&&completed.get(usb));if(flow.usb!==usb||!flow.downloaded||Date.now()>=flow.verifiedUntil||!flow.console?.connected())throw new Error('Complete Bluetooth, USB and the program code before signing in.');brainPresence(usb);return {deviceName:String(usb.name||'IQ2 Brain').slice(0,80),verification:'browser-sequence-code'}}
