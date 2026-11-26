import {useRef,useState} from 'react'
import {useFrame} from '@react-three/fiber'
import {Html} from '@react-three/drei'
import {useRapier} from '@react-three/rapier'
import {goalAt,floorGoal,scoreChanges} from './simulatorGameModel.js'
import './SimulatorGame.css'

export function ScoreBubbles({events=[]}){
 return <>{events.map(e=><Html key={e.key} position={e.position} center><span className="sim-score-bubble">{e.delta>0?'+':''}{e.delta}</span></Html>)}</>
}
export default function SimulatorGame({bags,onScore,network,enabled=true}){
 const {world}=useRapier(),clock=useRef(0),last=useRef({}),stable=useRef({}),sequence=useRef(0),[events,setEvents]=useState([])
 useFrame((_,dt)=>{
  clock.current+=dt;if(clock.current<.2||!enabled||network?.guest)return;clock.current=0
  const found={},links=[],bodies=[]
  world.forEachRigidBody(b=>{if(b.userData?.bagId)bodies.push(b)})
  for(const b of bodies){
   const id=b.userData.bagId,bag=bags.find(x=>x.id===id),p=b.translation(),v=b.linvel()
   if(!bag||Math.hypot(v.x,v.y,v.z)>.18)continue
   let robot=false,ground=false,best=null
   for(let i=0;i<b.numColliders();i++){
    const c=b.collider(i)
    world.contactPairsWith(c,other=>{
     const data=other.parent()?.userData
     if(data?.robot){robot=true;return}
     if(data?.bagId){const q=other.parent().translation();if(q.y<p.y+.003)links.push([id,data.bagId]);return}
     world.contactPair(c,other,manifold=>{
      for(let j=0;j<manifold.numSolverContacts();j++){
       const point=manifold.solverContactPoint(j)
       if(point.y<.025)ground=true
       const goal=goalAt(point,bag.color);if(goal&&(!best||goal.points>best.points))best=goal
      }
     })
    })
   }
   if(robot)continue
   if(ground)best=best||floorGoal(p,bag.color)
   found[id]={...(best||{points:0}),color:bag.color,position:[p.x,p.y+.12,p.z]}
  }
  for(let pass=0;pass<bodies.length;pass++)for(const [a,b]of links)if(found[a]&&found[b]?.points>found[a].points&&(found[a].color==='yellow'||found[a].color===found[b].goalColor||found[b].goalColor==="any"))found[a]={...found[a],id:found[b].id,points:found[b].points,goalColor:found[b].goalColor}
  const next={}
  for(const [id,entry]of Object.entries(found))if(entry.points){const key=entry.id+':'+entry.points;stable.current[id]=stable.current[id]?.key===key?{key,count:stable.current[id].count+1}:{key,count:1};if(stable.current[id].count>=2)next[id]=entry}
  for(const id of Object.keys(stable.current))if(!found[id]?.points)delete stable.current[id]
  const changes=scoreChanges(last.current,next)
  if(changes.length){
   const now=Date.now(),bubbles=changes.map(e=>({...e,key:++sequence.current,expires:now+1800}))
   setEvents(old=>[...old.filter(e=>e.expires>now),...bubbles]);onScore?.(Object.values(next).reduce((n,e)=>n+e.points,0),next,bubbles)
   if(network)network.score={total:Object.values(next).reduce((n,e)=>n+e.points,0),events:bubbles,scored:next}
  }
  last.current=next
 })
 return <ScoreBubbles events={network?.guest?(network.snapshot?.score?.events||[]):events}/>
}
