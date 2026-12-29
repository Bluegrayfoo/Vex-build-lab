import {useEffect,useRef,useState} from 'react'
import {connectBrain} from './brainAccess'
import {connectBrainConsole} from './brainConsole'
import {connectBrainUsb} from './brainUsb'
import {disconnectBrain,watchBrainDisconnect} from './brainConnections'
import {startBrainSignIn,attachBrainUsb,attachBrainConsole,runBrainSignInTest,confirmBrainSignIn} from './brainSignInFlow'
export default function BrainSignIn({onChange,onPendingChange}){
 const [screen,setScreen]=useState('bluetooth'),[busy,setBusy]=useState(false),[status,setStatus]=useState(''),[pairing,setPairing]=useState(false),[code,setCode]=useState(''),[slot,setSlot]=useState(''),[overwrite,setOverwrite]=useState(false),[downloaded,setDownloaded]=useState(false),[confirmed,setConfirmed]=useState(false),[brainName,setBrainName]=useState('VEX_IQ'),[consoleReady,setConsoleReady]=useState(false),[displayCode,setDisplayCode]=useState(''),[usbReady,setUsbReady]=useState(false)
 const active=useRef(null),pin=useRef(null),token=useRef(null),usb=useRef(null),stopWatch=useRef(()=>{}),live=useRef(true),consoleLink=useRef(null),stopConsole=useRef(()=>{})
 const clearResult=()=>onChange(current=>({...current,brain:null}))
 useEffect(()=>{onPendingChange?.(busy);return()=>onPendingChange?.(false)},[busy,onPendingChange])
 useEffect(()=>{live.current=true;return()=>{live.current=false;active.current?.abort();pin.current?.(null);stopWatch.current();stopConsole.current();void consoleLink.current?.disconnect();disconnectBrain(usb.current)}},[])
 const finishPin=value=>{pin.current?.(value);pin.current=null;setPairing(false);setCode('')}
 const perform=async work=>{setBusy(true);setStatus('');try{await work()}catch(error){if(live.current)setStatus(error.name==='NotFoundError'?'No Brain selected.':error.message)}finally{if(live.current){setBusy(false);setPairing(false);setCode('')}}}
 const pair=()=>perform(async()=>{
  clearResult();const controller=new AbortController();active.current=controller
  const brain=await connectBrain(undefined,()=>new Promise(resolve=>{pin.current=resolve;setCode('');setPairing(true)}),{signal:controller.signal,name:brainName})
  try{if(!live.current)return;token.current=startBrainSignIn(brain);setScreen('usb')}finally{disconnectBrain(brain)}
 })
 const connectUsb=()=>perform(async()=>{
  clearResult();const controller=new AbortController();active.current=controller
  const brain=await connectBrainUsb(undefined,{signal:controller.signal})
  if(!live.current){disconnectBrain(brain);return}
  try{attachBrainUsb(token.current,brain)}catch(error){disconnectBrain(brain);setScreen('bluetooth');throw error}
  usb.current=brain;stopWatch.current=watchBrainDisconnect(brain,()=>{if(!live.current)return;usb.current=null;setUsbReady(false);clearResult();setDownloaded(false);setConfirmed(false);stopConsole.current();void consoleLink.current?.disconnect();consoleLink.current=null;setConsoleReady(false);setDisplayCode('');setScreen('usb');setStatus('USB disconnected. Connect again to repeat the test.')})
  setSlot('');setOverwrite(false);setDownloaded(false);setConfirmed(false);setUsbReady(true)
 })
 const connectResponse=()=>perform(async()=>{
  const controller=new AbortController();active.current=controller
  const console=await connectBrainConsole(usb.current,{signal:controller.signal})
  if(!live.current){void console.disconnect();return}
  try{attachBrainConsole(token.current,console)}catch(error){void console.disconnect();throw error}
  consoleLink.current=console;setConsoleReady(true);setScreen('program');setStatus('')
  stopConsole.current=console.watch(()=>{if(!live.current)return;clearResult();consoleLink.current=null;setConsoleReady(false);setDownloaded(false);setConfirmed(false);setDisplayCode('');setScreen('usb');setStatus('The Brain User Port disconnected. Reconnect that port to continue.')})
 })
 const back=()=>perform(async()=>{clearResult();stopWatch.current();stopConsole.current();await Promise.all([consoleLink.current?.disconnect(),disconnectBrain(usb.current)]);consoleLink.current=null;setConsoleReady(false);setDisplayCode('');usb.current=null;setUsbReady(false);setDownloaded(false);setConfirmed(false);setScreen(screen==='program'?'usb':'bluetooth');if(screen==='usb')token.current=null})
 return <section className="brain-signin" aria-live="polite">
 {screen==='bluetooth'&&<><p>Power on your IQ 2nd-generation Brain. Pair over Bluetooth to continue.</p><label>Brain name<input value={brainName} disabled={busy} onChange={e=>setBrainName(e.target.value)} autoComplete="off" placeholder="Name shown on your Brain"/></label><button type="button" disabled={busy||!brainName.trim()} onClick={pair}>{busy?'Connecting…':'Connect Brain via Bluetooth'}</button>
 {pairing&&<div role="dialog" aria-modal="true" aria-label="Pair your Brain" className="brain-pairing"><p>Enter the four-digit code displayed on the Brain.</p><label>Bluetooth code<input autoFocus value={code} onChange={e=>setCode(e.target.value.replace(/[^0-9]/g,'').slice(0,4))} inputMode="numeric" autoComplete="off" maxLength={4} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();if(code.length===4)finishPin(code)}if(e.key==='Escape'){e.preventDefault();finishPin(null)}}}/></label><button type="button" disabled={code.length!==4} onClick={()=>finishPin(code)}>Pair</button><button type="button" onClick={()=>finishPin(null)}>Cancel</button></div>}</>}
 {screen==='usb'&&<><p>Connect that Brain with a data-capable USB-C cable. It exposes two USB ports; both stay connected for the program test.</p>{!usbReady?<><p>Select the Communications Port on Windows, or the lower-numbered Brain port on Mac.</p><button type="button" disabled={busy} onClick={connectUsb}>{busy?'Connecting…':'Connect Brain via USB'}</button></>:<><p>Communications port connected. Now choose the other port: User Port on Windows, or the higher-numbered Brain port on Mac.</p><button type="button" disabled={busy} onClick={connectResponse}>{busy?'Connecting…':'Connect Brain User Port'}</button></>}</>}

 {screen==='program'&&<div className="brain-test"><p>The test generates an alphanumeric code on your Brain, displays it, and sends it back through USB. No motors are commanded.</p>
 {consoleReady&&!downloaded&&<><label>Program slot<select value={slot} disabled={busy} onChange={e=>{setSlot(e.target.value);setOverwrite(false)}}><option value="">Choose a slot</option>{Array.from({length:8},(_,i)=><option key={i} value={i+1}>Slot {i+1}</option>)}</select></label><label><input type="checkbox" checked={overwrite} disabled={!slot||busy} onChange={e=>setOverwrite(e.target.checked)}/>Stop the current program and replace all saved program contents in slot {slot||'…'}.</label><button type="button" disabled={!slot||!overwrite||busy} onClick={()=>perform(async()=>{await runBrainSignInTest(token.current,Number(slot),overwrite,percent=>{if(live.current)setStatus(`Downloading test: ${percent}%`)});if(live.current){setDownloaded(true);setOverwrite(false);setDisplayCode('');setStatus('Enter the code on the Brain screen. It expires in five minutes.')}})}>{busy?'Downloading…':'Download and run test'}</button></>}
 {downloaded&&!confirmed&&<><label>Code on the Brain<input autoFocus value={displayCode} onChange={e=>setDisplayCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,8))} autoComplete="off" spellCheck={false} maxLength={8} onKeyDown={e=>{if(e.key==='Enter')e.preventDefault()}} placeholder="XXXXXXXX"/></label><button type="button" disabled={displayCode.length!==8} onClick={()=>{try{const brain=confirmBrainSignIn(token.current,displayCode);onChange(current=>({...current,brain}));setDisplayCode('');setConfirmed(true);setStatus('Code matched. You can now sign in.')}catch(error){setStatus(error.message);if(error.code==='brain/test-expired'){setDownloaded(false);setDisplayCode('');setOverwrite(false)}}}}>Verify code</button></>}

 {confirmed&&<p>Bluetooth, USB and the program test are complete.</p>}</div>}
 {screen!=='bluetooth'&&<button type="button" disabled={busy} onClick={back}>Back</button>}
 {status&&<p role="status">{status}</p>}
 <small>These browser-side checks do not prove manufacturer identity.</small>
 </section>
}
