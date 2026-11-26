import {Euler,Quaternion,Vector3} from 'three'

export function coachRevision(data){return JSON.stringify({placed:data.placed,attachments:data.attachments,groups:data.groups,steps:data.steps,activeStep:data.activeStep})}
const finiteVector=v=>Array.isArray(v)&&v.length===3&&v.every(n=>Number.isFinite(n)&&Math.abs(n)<=10000)
const fail=message=>{throw new Error(message)}

// Plans operate on a copy. A failed precondition discards the entire request.
export function applyCoachPlan(data,plan,{revision,templates={},idFactory=()=>crypto.randomUUID(),executeTool}={}){
 if(revision!==coachRevision(data))fail('The assembly changed while I was planning. Send the request again so I can work with its current state.')
 if(!plan||!['actions','impossible','answer'].includes(plan.status)||typeof plan.message!=='string')fail('The planner returned an invalid response.')
 if(plan.status!=='actions'){if(plan.actions?.length)fail('A stopped plan cannot contain actions.');return {data,message:plan.message,changed:false}}
 if(!Array.isArray(plan.actions)||!plan.actions.length||plan.actions.length>50)fail('The action plan is empty or too large.')
 const next=structuredClone(data),parts=()=>new Map(next.placed.map(p=>[p.id,p]))
 const aliases=new Map()
 const failedStep=message=>{const error=new Error(message);Object.defineProperties(error,{assembly:{value:structuredClone(next)},aliases:{value:Object.fromEntries(aliases)}});throw error}
 for(const action of plan.actions){
  if(action.type==='tool'){
   if(!executeTool)fail('Build tools are unavailable.')
   try{executeTool(next,action,{aliases,idFactory})}catch(error){failedStep(`Build step ${plan.actions.indexOf(action)+1}: ${error.message} No changes were applied.`)}
   continue
  }
  if(action.type==='insertTemplate'){
   const template=templates[action.template]
   const offset=action.positionMm??[0,0,0],existingIds=new Set(next.placed.map(p=>p.id))
   if(!template||!finiteVector(offset))fail('This assembly pattern is unavailable or its position is invalid.')
   if(existingIds.size&&(!executeTool||!action.mount?.pairs?.length))fail('Attaching this template needs measured fixed/moving mounting pairs.')
   if(action.as!==undefined&&(typeof action.as!=='string'||!/^[a-zA-Z][a-zA-Z0-9_-]{0,47}$/.test(action.as)||aliases.has(action.as)||existingIds.has(action.as)))fail('Use a unique template alias.')
   const entries=template.map(p=>({...structuredClone(p),id:idFactory(),stepId:next.steps[next.activeStep]?.id,ghost:false,position:p.position.map((v,i)=>v+offset[i]*.025)}))
   if(entries.some(p=>!p.stepId))fail('The active build step is unavailable.')
   next.placed.push(...entries);next.groups.push(entries.map(p=>p.id))
   if(action.as){aliases.set(action.as,entries[0].id);entries.forEach((p,i)=>aliases.set(`${action.as}.${i}`,p.id))}
   if(action.mount){
    const pairs=action.mount.pairs?.map(pair=>{
     if(!Array.isArray(pair)||pair.length!==2)fail('Each mount needs a fixed and moving snap.')
     const [fixed,moving]=pair,fixedId=aliases.get(fixed.partId)??fixed.partId
     if(!existingIds.has(fixedId)||!Number.isInteger(moving.partIndex)||!entries[moving.partIndex])fail('Mount pairs must join an existing part to a measured template part.')
     return [{...fixed,partId:fixedId},{...moving,partId:entries[moving.partIndex].id}]
    })
    if(!executeTool||!pairs?.length)fail('Select measured mounting pairs.')
    try{executeTool(next,{...action.mount,type:'tool',operation:'connect',as:undefined,pairs},{aliases,idFactory})}catch(error){fail(`Template mounting failed: ${error.message} No changes were applied.`)}
   }
   continue
  }
  const ids=action.partIds?.map(id=>aliases.get(id)??id)
  if(!Array.isArray(ids)||!ids.length||new Set(ids).size!==ids.length||ids.some(id=>!parts().has(id)))fail('A requested part is missing or the part selection is invalid.')
  if(action.type==='group'){
   const members=new Set(ids)
   for(const group of next.groups)if(group.some(id=>members.has(id)))group.forEach(id=>members.add(id))
   next.groups=next.groups.filter(group=>!group.some(id=>members.has(id)))
   if(members.size>1)next.groups.push([...members])
   continue
  }
  if(action.type==='color'){
   if(!/^#[0-9a-f]{6}$/i.test(action.color))fail('Invalid part color.')
   next.placed=next.placed.map(p=>ids.includes(p.id)?{...p,color:action.color}:p);continue
  }
  if(action.type==='delete'){
   next.placed=next.placed.filter(p=>!ids.includes(p.id));next.attachments=next.attachments.filter(a=>!ids.includes(a.firstId)&&!ids.includes(a.secondId));next.groups=next.groups.map(g=>g.filter(id=>!ids.includes(id))).filter(g=>g.length>1);continue
  }
  if(!['translate','rotate'].includes(action.type))fail(`Unsupported action: ${String(action.type)}. No changes were applied.`)
  // Geometric-only joins may have no saved attachment record. Until snap validation
  // can prove otherwise, permit rigid motion of the entire build only.
  if(next.placed.some(p=>!ids.includes(p.id)))fail('Moving only these parts could break existing connections. A verified connection plan is required; no changes were applied.')
  if(action.type==='translate'){
   if(!finiteVector(action.deltaMm))fail('Invalid movement distance.')
   next.placed=next.placed.map(p=>({...p,position:p.position.map((v,i)=>v+action.deltaMm[i]*.025)}))
  }else{
   if(!finiteVector(action.axis)||!finiteVector(action.pivotMm)||!Number.isFinite(action.degrees)||Math.abs(action.degrees)>3600)fail('Invalid rotation.')
   const axis=new Vector3(...action.axis);if(axis.length()<1e-6)fail('The rotation axis has no direction.')
   const turn=new Quaternion().setFromAxisAngle(axis.normalize(),action.degrees*Math.PI/180),pivot=new Vector3(...action.pivotMm).multiplyScalar(.025)
   next.placed=next.placed.map(p=>({...p,position:new Vector3(...p.position).sub(pivot).applyQuaternion(turn).add(pivot).toArray(),rotation:new Euler().setFromQuaternion(turn.clone().multiply(new Quaternion().setFromEuler(new Euler(...p.rotation)))).toArray().slice(0,3)}))
  }
 }
 if(next.placed.length>3000||next.placed.some(p=>!finiteVector(p.position)||!finiteVector(p.rotation)))fail('The result exceeds workspace limits.')
 return {data:next,message:plan.message,changed:true}
}
