import {useMemo,useRef,useState} from 'react'
import {useFrame} from '@react-three/fiber'
import {Box3,Matrix4} from 'three'
import {electronicPorts,wiredConnections,connectElectronicPorts} from './electronicsModel'
import {PortHalo,Wire} from './ElectronicsLayer'
export default function SpatialElectronics({workspace:w,bench,models,picker,length,onStatus}){
 const [start,setStart]=useState(null),[bounds,setBounds]=useState({}),last=useRef(0)
 const ports=useMemo(()=>w.items.flatMap(electronicPorts),[w.items]),connections=useMemo(()=>wiredConnections(w.items,w.config),[w.items,w.config])
 useFrame(()=>{if(performance.now()-last.current<400||!bench.current)return;last.current=performance.now();const inverse=new Matrix4().copy(bench.current.matrixWorld).invert(),next={};for(const root of models.current.children){const b=new Box3().setFromObject(root).applyMatrix4(inverse);if(!b.isEmpty())next[root.userData.partId]={min:b.min.toArray(),max:b.max.toArray()}}setBounds(next)})
 picker.current=tip=>{
  let chosen=null,distance=.055
  for(const port of ports){const d=bench.current.localToWorld(port.position.clone()).distanceTo(tip);if(d<distance){distance=d;chosen=port}}
  if(!chosen)return false
  if(!start){setStart(chosen);onStatus('Choose the other port.');return true}
  if(chosen.key===start.key){setStart(null);onStatus('Wire selection cancelled.');return true}
  try{const first=ports.find(p=>p.key===start.key);w.setConfig(connectElectronicPorts(w.config,first,chosen,length,bounds));setStart(null);onStatus('Cable connected.')}catch(e){onStatus(e.message)}
  return true
 }
 return <group>{connections.map((c,i)=><Wire native key={c.device.key} connection={c} bounds={bounds} labels={false} index={i}/>)}{ports.map(port=><PortHalo native key={port.key} port={port} selected={start?.key===port.key} onPick={()=>{}}/>)}</group>
}
