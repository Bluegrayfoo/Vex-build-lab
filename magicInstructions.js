import {Vector3} from 'three'
const v=p=>p?.isVector3?p.clone():new Vector3(...(p||[0,0,0]))
const key=p=>`${p.model||p.name}|${(p.position||[]).join(',')}|${p.id}`
const structure=p=>p.category==='Structure'||/beam|plate|frame|chassis/i.test(p.name)
const stop=p=>/collar|end cap/i.test(p.name)
const shaft=p=>/shaft/i.test(p.name)&&!stop(p)&&!/spacer/i.test(p.name)
const location=p=>v(p).toArray().map(n=>Number(n.toFixed(2))).join(', ')

// Physical snap contacts form a graph. The base and all tie breaks are independent
// of insertion order. A partial order then keeps fasteners and interior shaft
// components ahead of the structural parts which close around them.
export function planInstructions(input,attachments=[],getPoints=()=>[]) {
 const items=input.filter(p=>!p.ghost).slice().sort((a,b)=>key(a).localeCompare(key(b)))
 const byId=new Map(items.map(p=>[p.id,p])),adj=new Map(items.map(p=>[p.id,new Set()])),deps=new Map(items.map(p=>[p.id,new Set()]))
 const points=new Map(),edges=[],seen=new Set(),warnings=[]
 const connect=(a,b,data)=>{if(a===b||!byId.has(a)||!byId.has(b))return;const k=[a,b].sort().join('|');if(seen.has(k))return;seen.add(k);edges.push({a,b,...data});adj.get(a).add(b);adj.get(b).add(a)}
 for(const p of items){try{points.set(p.id,{male:getPoints(p,true)||[],holes:getPoints(p,false)||[]})}catch{points.set(p.id,{male:[],holes:[]});warnings.push(`Snap geometry unavailable for ${p.name}.`)}}
 for(const p of items)for(const m of points.get(p.id).male){
  if(!['pin','shaft'].includes(m.kind))continue
  const axis=v(m.axis).normalize(),origin=v(m.position)
  const end=m.kind==='shaft'?points.get(p.id).male.find(n=>n!==m&&n.kind==='shaft')?.position:m.alignmentPosition
  const far=end?v(end).sub(origin).dot(axis):-Math.abs(m.span||0)
  if(Math.abs(far)<1e-6)continue
  for(const q of items){if(q.id===p.id)continue
   for(const [holeIndex,h] of points.get(q.id).holes.entries()){
    if(!['hole','shaftHole'].includes(h.kind)||Math.abs(axis.dot(v(h.axis).normalize()))<.98)continue
    const delta=v(h.position).sub(origin),along=delta.dot(axis),tolerance=.035
    if(delta.clone().cross(axis).length()>tolerance||along<Math.min(0,far)-tolerance||along>Math.max(0,far)+tolerance)continue
    connect(p.id,q.id,{kind:m.kind,maleId:p.id,holeId:q.id,holeIndex,position:v(h.position).toArray(),axis:axis.toArray()})
   }
  }
 }
 for(const a of attachments)if(['fixed','pin','standoff','snap'].includes(a.type))connect(a.firstId,a.secondId,{kind:'saved'})
 const components=[],visited=new Set()
 for(const p of items){if(visited.has(p.id))continue;const ids=[],queue=[p.id];visited.add(p.id);while(queue.length){const id=queue.shift();ids.push(id);for(const n of adj.get(id))if(!visited.has(n)){visited.add(n);queue.push(n)}}components.push(ids)}
 const rank=id=>(structure(byId.get(id))?100:0)+adj.get(id).size*4-(stop(byId.get(id))?50:0)
 const compare=(a,b)=>rank(b)-rank(a)||(byId.get(a).position?.[1]||0)-(byId.get(b).position?.[1]||0)||key(byId.get(a)).localeCompare(key(byId.get(b)))
 components.sort((a,b)=>b.length-a.length||compare([...a].sort(compare)[0],[...b].sort(compare)[0]))
 if(components.length>1)warnings.push(`${components.length} disconnected subassemblies were detected. No verified rigid connection joins them; check missing connectors or snap geometry before combining them.`)
 const timeline=[],built=new Set()
 components.forEach((ids,component)=>{
  const root=[...ids].sort(compare)[0],distance=new Map([[root,0]]),queue=[root]
  while(queue.length){const id=queue.shift();for(const n of adj.get(id))if(!distance.has(n)){distance.set(n,distance.get(id)+1);queue.push(n)}}
  const supportOrder=[]
  for(const id of ids)if(id!==root)for(const n of adj.get(id))if(distance.get(n)<distance.get(id))supportOrder.push([id,n])
  // Install each fastener into its first support before closing the other
  // receivers around it, even when another graph path reaches them sooner.
  for(const id of ids){
   const contacts=edges.filter(e=>e.kind==='pin'&&e.maleId===id)
   if(!contacts.length)continue
   contacts.sort((a,b)=>distance.get(a.holeId)-distance.get(b.holeId)||compare(a.holeId,b.holeId))
   const anchor=contacts[0].holeId
   deps.set(id,new Set([anchor]))
   for(const contact of contacts.slice(1))if(contact.holeId!==root)deps.get(contact.holeId).add(id)
  }
  for(const id of ids){if(!shaft(byId.get(id)))continue
   const contacts=edges.filter(e=>e.kind==='shaft'&&e.maleId===id)
   const supports=contacts.filter(e=>structure(byId.get(e.holeId))).sort((a,b)=>distance.get(a.holeId)-distance.get(b.holeId)||compare(a.holeId,b.holeId)),base=supports[0]
   if(!base)continue
   const accessories=contacts.filter(e=>e!==base&&!/motor/i.test(byId.get(e.holeId).name))
   const axis=v(base.axis),origin=v(base.position),offset=e=>v(e.position).sub(origin).dot(axis)
   deps.set(id,new Set([base.holeId]))
   // All receivers are a physical stack, including intermediate beams. A
   // collar or gear beyond a bearing cannot be inserted before that bearing.
   for(const a of accessories)deps.get(a.holeId).add(id)
   for(const sign of [-1,1]){const line=accessories.filter(e=>Math.sign(offset(e))===sign).sort((a,b)=>Math.abs(offset(a))-Math.abs(offset(b))||compare(a.holeId,b.holeId));for(let i=1;i<line.length;i++)deps.get(line[i].holeId).add(line[i-1].holeId)}
   for(const support of supports.slice(1))for(const a of accessories)if(offset(a)*offset(support)>0&&Math.abs(offset(a))<Math.abs(offset(support))-.035)deps.get(support.holeId).add(a.holeId)
  }
  // Graph proximity is only a preference. Never let it reverse a physical
  // fastener/stack dependency (for example an outer collar before its wheel).
  const dependsOn=(from,target,seen=new Set())=>{
   if(from===target)return true
   if(seen.has(from))return false
   seen.add(from)
   return [...deps.get(from)].some(next=>dependsOn(next,target,seen))
  }
  for(const [id,support] of supportOrder)if(!dependsOn(support,id))deps.get(id).add(support)
  const remaining=new Set(ids)
  while(remaining.size){
   let candidates=[...remaining].filter(id=>[...deps.get(id)].every(n=>built.has(n))),review=false
   if(!candidates.length){candidates=[...remaining];review=true}
   const readyNeighbors=id=>[...adj.get(id)].filter(n=>built.has(n)).length
   candidates.sort((a,b)=>(review?[...deps.get(a)].filter(n=>!built.has(n)).length-[...deps.get(b)].filter(n=>!built.has(n)).length:0)||readyNeighbors(b)-readyNeighbors(a)||(stop(byId.get(a))?1:0)-(stop(byId.get(b))?1:0)||compare(a,b))
   const id=candidates[0],item=byId.get(id),connections=edges.filter(e=>(e.a===id&&built.has(e.b))||(e.b===id&&built.has(e.a))),neighbors=connections.map(e=>byId.get(e.a===id?e.b:e.a)),isRoot=id===root
   const actions=[],checks=[]
   if(isRoot)actions.push(`Start subassembly ${component+1} with ${item.name}. Orient it as shown and keep the holes accessible.`)
   else if(connections.length){actions.push(`Fit ${item.name} to ${neighbors.map(p=>p.name).join(' and ')}.`);for(const e of connections)if(e.holeId)actions.push(`Use hole ${e.holeIndex+1} on ${byId.get(e.holeId).name}, at (${location(e.position)}) in model coordinates. Match its axis and the highlighted orientation.`)}
   else actions.push(`Position ${item.name} as shown. Confirm its attachment manually; no connection to the built parts was detected.`)
   if(points.get(id).male.some(m=>m.kind==='pin'))checks.push('Seat the connector shoulders against the mating faces without an unintended gap. Keep the free ends accessible for the next parts.')
   if(shaft(item))checks.push('Pass the shaft through the aligned supports and seat its stop as shown. Leave access for the remaining shaft components.')
   if(/gear|wheel|pulley|sprocket/i.test(item.name))checks.push('Match the shaft-hole orientation. Turn it by hand to check clearance and gear engagement without binding.')
   if(stop(item))checks.push('Retain the shaft without squeezing rotating parts against the frame.')
   if(/motor|brain|battery/i.test(item.name))checks.push('Keep ports, buttons, and cable routes accessible. Check device ports against your program before powering it.')
   if(structure(item))checks.push('Keep the frame square; the holes should align without bending the surrounding parts.')
   if(!checks.length)checks.push('Check orientation and seating against the 3D view before continuing.')
   const caution=review?`Conflicting assembly dependencies: trial-fit before closing this section. Parts still needed: ${[...deps.get(id)].filter(n=>!built.has(n)).map(n=>byId.get(n).name).join(', ')}.`:ids.length===1&&items.length>1?'No physical connection was detected. Confirm whether this is a loose part or missing snap geometry.':null
   if(caution)warnings.push(`${item.name}: ${caution}`)
   timeline.push({kind:'part',id,item,label:item.name,component:component+1,title:isRoot?`Start with ${item.name}`:`Install ${item.name}`,actions,checks,caution,relatedIds:neighbors.map(n=>n.id),reason:review?'Constraints require review.':isRoot?'A well-connected structural support is used as the base.':'Connected supports are installed first; interior shaft parts precede closing supports.'})
   built.add(id);remaining.delete(id)
  }
 })
 const included=new Set()
 for(const a of [...attachments].sort((a,b)=>String(a.id).localeCompare(String(b.id)))){
  if(!['chain','rubber'].includes(a.type)||included.has(a.id))continue;included.add(a.id)
  if(!built.has(a.firstId)||!built.has(a.secondId)){warnings.push(`A ${a.type} attachment has a missing endpoint.`);continue}
  const label=a.type==='chain'?'Chain':'Rubber band'
  timeline.push({kind:'attachment',id:a.id,attachment:a,label,title:`Fit the ${label.toLowerCase()}`,relatedIds:[a.firstId,a.secondId],actions:[`Connect ${byId.get(a.firstId).name} and ${byId.get(a.secondId).name} at the saved attachment points.`],checks:[a.type==='chain'?'Check sprocket alignment, chain engagement, tension, and clearance while turning by hand.':'Check that the band stays seated through the full range of motion without fouling nearby parts.'],reason:'Both rigid endpoints are assembled before fitting flexible attachments.'})
 }
 if(items.length)timeline.push({kind:'check',id:'final-check',label:'Final checks',title:'Check the complete build',actions:['Compare the complete model with your build and gently move every mechanism through its range.'],checks:['Check all pins, shaft retainers, gear meshes, and moving-part clearances.','Check cables and motor-port assignments before a powered test.'],reason:'Verify the finished assembly before use.'})
 const bom=new Map();for(const item of items){const k=`${item.model||item.name}|${item.color||''}`,row=bom.get(k)||{name:item.name,color:item.color,count:0};row.count++;bom.set(k,row)}
 return {timeline,warnings,components:components.length,connections:edges.length,bom:[...bom.values()]}
}
