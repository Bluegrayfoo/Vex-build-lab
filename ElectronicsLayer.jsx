import {useMemo,useState,useRef} from 'react'
import {useFrame,useThree} from '@react-three/fiber'
import {routeCable} from './cableRouting'
import {collectPartBounds} from './partBounds'
import {Html,Line} from '@react-three/drei'
import {Vector3,Matrix4,Quaternion,Shape} from 'three'
import {electronicPorts,wiredConnections} from './electronicsModel'

export function PortHalo({port,selected,onPick,native=false}){
  const [hover,setHover]=useState(false)
  const {shape,outline,q}=useMemo(()=>{
    const w=port.width/2,h=port.height/2,notch=port.height*.18
    const points=[[-w,-h],[w,-h],[w,h-notch],[w*.4,h-notch],[w*.4,h],[-w*.4,h],[-w*.4,h-notch],[-w,h-notch],[-w,-h]]
    const shape=new Shape();points.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y))
    const up=new Vector3().crossVectors(port.normal,port.right).normalize()
    return {shape,outline:points.map(([x,y])=>[x,y,0]),q:new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(port.right,up,port.normal))}
  },[port])
  return <group position={port.position.clone().addScaledVector(port.normal,.008)} quaternion={q}>
    <Line points={outline} color="#ffdb00" lineWidth={selected||hover?4:2}/>
    <mesh onPointerOver={e=>{e.stopPropagation();setHover(true)}} onPointerOut={()=>setHover(false)} onClick={e=>{e.stopPropagation();if(e.delta<4)onPick(port)}}>
      <shapeGeometry args={[shape]}/><meshBasicMaterial color="#ffdb00" transparent opacity={selected?.5:hover?.3:.07} depthWrite={false} side={2}/>
    </mesh>
    {!native&&(hover||selected)&&<Html center position={[0,port.height,.02]} style={{pointerEvents:'none'}}><span className="electronics-port-tip">{port.brain?`Brain · ${port.port}`:port.name}</span></Html>}
  </group>
}
function Callout({port,number,length,filled}){
  const direction=filled?-1:1
  return <Html position={port.position} style={{pointerEvents:'none'}} zIndexRange={[30,10]}><svg className="wire-callout" style={{left:direction<0?-180:-15,top:-64}} width="195" height="105" viewBox="0 0 195 105">
    <g transform={direction<0?'translate(195 0) scale(-1 1)':''}><circle cx="15" cy="64" r="11" fill="none" stroke="#f000a8" strokeWidth="5" strokeDasharray="14 5"/><path d="M15 64L124 35" stroke="#f000a8" strokeWidth="4"/><path d="M125 15h13V7h22v8h17v52h-52Z" fill={filled?'#f000a8':'#fff'} stroke="#f000a8" strokeWidth="4"/></g>
    <text x={direction<0?44:151} y="54" textAnchor="middle" fill={filled?'white':'#f000a8'} fontSize="33">{number}</text><text x={direction<0?44:151} y="88" textAnchor="middle" fill="#627180" fontSize="16" fontWeight="bold">{length}mm</text>
  </svg></Html>
}
function Plug({port}){
  const q=useMemo(()=>new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(port.right,new Vector3().crossVectors(port.normal,port.right).normalize(),port.normal)),[port])
  return <group position={port.position} quaternion={q}>
    <mesh position={[0,0,.075]}><boxGeometry args={[port.width*.78,port.height*.7,.23]}/><meshStandardMaterial color="#c7d2d4" transparent opacity={.7} roughness={.25}/></mesh>
    <mesh position={[0,port.height*.37,.08]} rotation={[.15,0,0]}><boxGeometry args={[port.width*.36,.025,.22]}/><meshStandardMaterial color="#d8dfe0"/></mesh>
    <mesh position={[0,0,.23]}><boxGeometry args={[.11,.1,.14]}/><meshStandardMaterial color="#282b2d"/></mesh>
    {[-.06,-.02,.02,.06].map(x=><mesh key={x} position={[x,-port.height*.28,.015]}><boxGeometry args={[.016,.012,.1]}/><meshStandardMaterial color="#c6a244" metalness={.8} roughness={.3}/></mesh>)}
  </group>
}
export function Wire({connection,labels,index,bounds,native=false}){
  const {brain,device,length}=connection
  const route=useMemo(()=>routeCable(connection,bounds),[connection,bounds])
  return <>{route.curve?<><mesh><tubeGeometry args={[route.curve,Math.max(128,route.points.length*4),.035,8,false]}/><meshStandardMaterial color="#25282a" roughness={.8}/></mesh><Plug port={brain}/><Plug port={device}/></>:native?null:<Html position={device.position} style={{pointerEvents:'none'}}><span className="wire-route-error" role="status">Port {brain.port}: {route.error}</span></Html>}
    {labels&&<><Callout port={brain} number={brain.port} length={length} filled index={index}/><Callout port={device} number={brain.port} length={length} index={index}/></>}
  </>
}
export default function ElectronicsLayer({items,config,wiring,selected,onPick,labels}){
  const {scene}=useThree(),[bounds,setBounds]=useState({}),signature=useRef(''),lastCheck=useRef(0)
  // Read the normalized, rendered geometry (not unrotated catalog dimensions).
  // Recheck after asynchronous model loads and while collaborators move parts.
  useFrame(({clock})=>{
    if(clock.elapsedTime-lastCheck.current<.25)return;lastCheck.current=clock.elapsedTime
    scene.updateMatrixWorld(true)
    const next=collectPartBounds(scene,new Set(items.filter(p=>!p.ghost).map(p=>p.id)))
    const key=JSON.stringify(next);if(key!==signature.current){signature.current=key;setBounds(next)}
  })
  const ports=useMemo(()=>items.filter(p=>!p.ghost).flatMap(electronicPorts),[items])
  const connections=useMemo(()=>wiredConnections(items,config),[items,config])
  return <group>{connections.map((c,i)=><Wire key={c.device.key} connection={c} bounds={bounds} labels={labels} index={i}/>)}{wiring&&ports.map(port=><PortHalo key={port.key} port={port} selected={selected?.key===port.key} onPick={onPick}/>)}</group>
}
