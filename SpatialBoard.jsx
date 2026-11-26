import {useRef,useState} from 'react'
import {useFrame,useThree} from '@react-three/fiber'
import {Line} from '@react-three/drei'
import {Vector3} from 'three'
import {upsertWhiteboardItem} from './firebase'
import {newId} from './browserCompat'
import {Sign} from './SpatialWorkshop'
export default function SpatialBoard({room,items,user,username,onError}){
 const root=useRef(),stroke=useRef(),[draft,setDraft]=useState(null),{gl}=useThree()
 const point=p=>[(p.x/1600-.5)*1.3,(.5-p.y/1000)*.8,.012]
 useFrame(()=>{
  const sources=gl.xr.getSession()?.inputSources||[]
  for(let i=0;i<sources.length;i++){
   const pressed=sources[i].gamepad?.buttons[0]?.pressed
   const tip=root.current.worldToLocal(gl.xr.getControllerGrip(i).localToWorld(new Vector3(0,0,-.07)))
   const near=Math.abs(tip.z)<.08&&Math.abs(tip.x)<.65&&Math.abs(tip.y)<.4
   if(pressed&&near&&(!stroke.current||stroke.current.controller===i)){
    const p={x:(tip.x/1.3+.5)*1600,y:(.5-tip.y/.8)*1000}
    if(!stroke.current)stroke.current={controller:i,item:{id:newId(),type:'path',points:[p],color:'#ef402d',width:4,authorUid:user.uid,authorUsername:username,createdAtClient:Date.now()}}
    const last=stroke.current.item.points.at(-1)
    if(Math.hypot(p.x-last.x,p.y-last.y)>3){stroke.current.item.points.push(p);setDraft({...stroke.current.item,points:[...stroke.current.item.points]})}
   }
   if(!pressed&&stroke.current?.controller===i){const item=stroke.current.item;stroke.current=null;setDraft(null);if(item.points.length>1)upsertWhiteboardItem(room.id,item).catch(e=>onError(e.message))}
  }
 })
 return <group ref={root} position={[0,1.25,-.9]}><mesh><boxGeometry args={[1.3,.8,.015]}/><meshStandardMaterial color="#faf8f0"/></mesh>
 {[...items,...(draft?[draft]:[])].map(item=>item.points?.length>1?<Line key={item.id} points={item.points.map(point)} color={item.color||'#222'} lineWidth={item.width||3}/>:item.text?<Sign key={item.id} text={item.text} position={point({x:item.x||0,y:item.y||0})} width={Math.max(.2,(item.width||300)/1600*1.3)}/>:null)}
 <Sign text="Touch the board and hold trigger to draw" position={[0,-.48,0]} width={.9}/>
 </group>
}
