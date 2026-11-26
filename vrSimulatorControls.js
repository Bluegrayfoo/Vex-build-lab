export function nextVRDevicePort(config,deviceId,brainId){
 const devices=config.devices||{},current=devices[deviceId]||{}
 const used=new Set(Object.entries(devices).filter(([id,d])=>id!==deviceId&&d.brainId===brainId).map(([,d])=>d.port))
 const start=current.brainId===brainId?(current.port||0):0
 for(let offset=1;offset<=13;offset++){
  const port=(start+offset)%13
  if(!port||!used.has(port))return {...config,devices:{...devices,[deviceId]:{...current,brainId,port}}}
 }
 return config
}
