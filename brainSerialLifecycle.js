// A retry must not race stream cancellation or close() from an earlier attempt.
const closingPorts=new WeakMap()
export function closeBrainSerialPort(port,cleanup){
 if(closingPorts.has(port))return closingPorts.get(port)
 const closing=Promise.resolve().then(cleanup).finally(()=>{if(closingPorts.get(port)===closing)closingPorts.delete(port)})
 closingPorts.set(port,closing)
 return closing
}
export async function openBrainSerialPort(port,{signal,label='Communications Port'}={}){
 await closingPorts.get(port)
 if(signal?.aborted)throw new Error('USB connection cancelled.')
 try{await port.open({baudRate:115200})}
 catch(cause){
  throw Object.assign(new Error(`Could not open the Brain ${label}. Close VEXcode, the VEX extension in VS Code, and any other tab or app connected to this Brain. Unplug and reconnect its USB cable, then try Connect again. If it still fails, try another data-capable cable or USB port.`,{cause}),{code:'brain/usb-open-failed'})
 }
}
