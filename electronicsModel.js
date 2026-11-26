import {Vector3,Euler,Quaternion} from 'three'
import catalog from './partsCatalog.js'
import {routeCable} from './cableRouting.js'
const names=new Map(catalog.map(p=>[p.model,p.name]))
// VEX IQ Smart Cable catalog, including the long-cable pack.
export const CABLE_LENGTHS=[200,300,400,600,800,1000,1200,1400,1600,2000]
// Socket outlines measured in the same centered CAD frame as rendered parts.
// Each frame is [center mm, outward normal, width direction, width mm, height mm].
export const DEVICE_PORT_FRAMES={
  'Smart Motor':[[-28.475,0,-12.5421],[-1,0,0],[0,-1,0],10.32,12.01],
  'Optical Sensor':[[.0829,-12.5,0],[0,-1,0],[0,0,1],9.9,12],
  'Distance Sensor':[[.0829,-12.5,0],[0,-1,0],[0,0,1],9.9,12],
  'Gyro Sensor':[[4.9747,0,-12.56],[0,0,-1],[0,1,0],9.9,11.8],
  'Touch LED':[[1.8,-.00134,-12.56],[0,0,-1],[0,1,0],9.9,12],
  'Bumper Switch':[[0,12.5878,-2.493],[0,1,0],[1,0,0],12.26,13],
}
export function electronicPorts(item){
  const name=names.get(item.model)||item.name,brain=/Robot Brain/.test(name)
  // Viewed from the screen (+Y), +Z is the top and -X is screen-right.
  // Ports 1–6 run left-to-right above the screen; 7–12 run below it.
  const frames=brain?[1,-1].flatMap((side,row)=>[35,21,7,-7,-21,-35].map((x,i)=>({frame:[[x,6.4294,side*38.1],[0,0,side],[side,0,0],9.9,12],port:row*6+i+1}))):DEVICE_PORT_FRAMES[name]?[{frame:DEVICE_PORT_FRAMES[name],port:0}]:[]
  const rotation=new Quaternion().setFromEuler(new Euler(...(item.rotation||[0,0,0]))),scale=item.scale||.025
  return frames.map(({frame:[center,normal,right,width,height],port})=>({key:`${item.id}:${port}`,itemId:item.id,name,brain,port,position:new Vector3(...center).multiplyScalar(scale).applyQuaternion(rotation).add(new Vector3(...item.position)),normal:new Vector3(...normal).applyQuaternion(rotation),right:new Vector3(...right).applyQuaternion(rotation),width:width*scale,height:height*scale}))
}
export function wiredConnections(items,config){
  const ports=items.filter(p=>!p.ghost).flatMap(electronicPorts)
  return ports.filter(p=>!p.brain).flatMap(device=>{
    const setting=config.devices?.[device.itemId],brain=ports.find(p=>p.brain&&p.itemId===setting?.brainId&&p.port===setting.port)
    return brain?[{device,brain,length:setting.cableLengthMm||CABLE_LENGTHS.find(n=>n>=device.position.distanceTo(brain.position)/.025+25)||2000}]:[]
  })
}
export function connectElectronicPorts(config,first,second,length,bounds={}){
  if(!first||!second||first.brain===second.brain)throw new Error('Choose one brain port and one motor or sensor port.')
  const brain=first.brain?first:second,device=first.brain?second:first
  if(!CABLE_LENGTHS.includes(length))throw new Error('Choose a cable length.')
  if(device.position.distanceTo(brain.position)/.025>length)throw new Error('That cable is too short. Choose a longer cable.')
  const route=routeCable({brain,device,length},bounds)
  if(route.error)throw new Error(route.error)
  if(Object.entries(config.devices||{}).some(([id,s])=>id!==device.itemId&&s.brainId===brain.itemId&&s.port===brain.port))throw new Error(`Brain port ${brain.port} is occupied. Disconnect its wire first.`)
  return {...config,devices:{...config.devices,[device.itemId]:{...config.devices?.[device.itemId],brainId:brain.itemId,port:brain.port,cableLengthMm:length}}}
}
