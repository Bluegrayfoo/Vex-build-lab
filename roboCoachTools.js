import {runWorkspaceBuildTool} from './workspaceBuildTools.js'
import {commitAssemblyPreview,receiverPickFrame,fitPairs,mountedLevelRange,levelStops,vector} from './assemblyMath.js'
import {snapTypesMatch} from './snapCompatibility.js'
import {rubberAnchor} from './rubberBand.js'
import {Euler,Quaternion} from 'three'

// The same measured snap points and solvers used by the interactive toolbar.
export function createCoachToolExecutor({parts,connectionPoints}){
 return (data,action,{aliases,idFactory})=>{
  const resolve=id=>aliases.get(id)??id
  const catalog=id=>{const p=parts.find(p=>p.id===id);if(!p)throw Error(`Unknown catalog part: ${id}`);return p}
  const pick=ref=>{
   const item=data.placed.find(p=>p.id===resolve(ref?.partId));if(!item)throw Error('The referenced part does not exist.')
   if(!['hole','shaftHole','pin','shaft'].includes(ref.kind)||!Number.isInteger(ref.index)||ref.index<0)throw Error('Choose a measured attachment point by kind and index.')
   const p=connectionPoints(item,['pin','shaft'].includes(ref.kind)).filter(p=>p.kind===ref.kind)[ref.index]
   if(!p)throw Error(`${item.name} has no ${ref.kind} point ${ref.index}.`)
   const axis=p.axis.clone().multiplyScalar(ref.side===-1?-1:1)
   if(['pin','shaft'].includes(ref.kind)&&ref.side===-1)throw Error('Choose the other measured end instead of reversing a shaft or pin.')
   const frame=['hole','shaftHole'].includes(ref.kind)?receiverPickFrame({...p,axis}):p
   return {itemId:item.id,type:p.kind,position:p.position.toArray(),alignmentPosition:frame.alignmentPosition.toArray(),axis:axis.toArray(),span:p.span}
  }
  let preview
  if(action.operation==='seed'){
   if(data.placed.length)throw Error('Seed starts an empty build. Use mounting tools to add parts to an existing assembly.')
   const part=catalog(action.catalogId)
   preview={replacements:[],additions:[{...part,catalogId:part.id,id:idFactory(),stepId:data.steps[data.activeStep]?.id,position:[0,0,0],rotation:[0,0,0],ghost:false}]}
  }else{
   const targets=(action.targets??[]).map(pick)
   const counts={'beam-from-pins':2,'beam-with-pins':2,shaft:1,'motor-shaft':4,'add-at-end':1,'gear-train':2,'shaft-between-beams':2}
   if(action.operation in counts&&targets.length!==counts[action.operation])throw Error(`Wrong number of targets for ${action.operation}.`)
   if(action.operation==='pin'&&!targets.length)throw Error('Pin needs at least one hole.')
   if(['beam-with-pins','pin','shaft','motor-shaft','shaft-between-beams'].includes(action.operation)&&targets.some(t=>!['hole','shaftHole'].includes(t.type)))throw Error('This tool needs receiver holes.')
   if(action.operation==='beam-from-pins'&&targets.some(t=>t.type!=='pin'))throw Error('Beam from pins needs two pin ends.')
   let tool=action.catalogId?catalog(action.catalogId):{}
   if(['pin','beam-with-pins'].includes(action.operation))tool={pin:catalog(action.catalogId??'pins-and-standoffs-pinset-3')}
   if(action.operation==='beam-from-pins')tool=action.catalogId?{beam:catalog(action.catalogId)}:{}
   if(action.operation==='motor-shaft')tool={motor:catalog(action.catalogId),shaft:catalog(action.shaftCatalogId)}
   if(action.operation==='gear-train')tool={ratio:action.ratio??'1:1'}
   if(action.operation==='shaft-between-beams'){
    const shaft=data.placed.find(p=>p.id===resolve(action.shaftId));if(!shaft)throw Error('Select an existing shaft.');tool={shaft,existingShaftId:shaft.id}
   }
   const pairs=(action.pairs??[]).map(pair=>{if(!Array.isArray(pair)||pair.length!==2)throw Error('Connection pairs need fixed and moving points.');return pair.map(pick)})
   const mode=action.mode??'snap-batch'
   if(action.operation==='connect'){
    if(!pairs.length||!['snap-batch','add-connector','connect-pin','standoff','two-connector'].includes(mode))throw Error('Select connection pairs and a supported connection mode.')
    if(mode==='snap-batch'&&pairs.some(([a,b])=>!snapTypesMatch(a.type,b.type)))throw Error('Those attachment types cannot snap together.')
   }
   if(action.operation==='rubber-band'){
    if(targets.length!==2||targets[0].itemId===targets[1].itemId)throw Error('Select two distinct parts for the band anchors.')
    const length=vector(targets[0].position).distanceTo(vector(targets[1].position))
    if(length<.025)throw Error('Band anchors must be separated.')
    const ratio=action.restRatio??.7
    if(!Number.isFinite(ratio)||ratio<=0||ratio>=1)throw Error('A tensioned band needs a rest ratio between zero and one.')
    if(action.as!==undefined&&(typeof action.as!=='string'||!/^[a-zA-Z][a-zA-Z0-9_-]{0,47}$/.test(action.as)||aliases.has(action.as)))throw Error('Use a unique short band alias.')
    const [a,b]=targets.map(t=>data.placed.find(p=>p.id===t.itemId))
    const id=idFactory()
    data.attachments.push({id,type:'rubber',firstId:a.id,secondId:b.id,firstAnchor:rubberAnchor(a,targets[0].position),secondAnchor:rubberAnchor(b,targets[1].position),restLength:length/25*ratio,stepId:data.steps[data.activeStep]?.id})
    if(action.as)aliases.set(action.as,id)
    return 'Attached tensioned rubber band to measured anchors.'
   }else if(action.operation==='mount-part'){
    if(targets.length!==1||!action.source)throw Error('Mount part needs a fixed target and a measured source snap.')
    if(!['snap-batch','add-connector','connect-pin','standoff','two-connector'].includes(mode))throw Error('Choose a supported connection mode.')
    if(targets[0].type==='shaft'&&action.source.kind==='shaftHole'&&action.source.index===0&&mode==='snap-batch'){
     preview=runWorkspaceBuildTool({data,parts,connectionPoints,operation:'add-at-end',tool,targets,newId:idFactory})
    }else{
    const item={...tool,id:idFactory(),position:[0,0,0],rotation:[0,0,0],stepId:data.steps[data.activeStep]?.id,ghost:false}
    data.placed.push(item)
    try{
     const moving=pick({...action.source,partId:item.id})
     if(mode==='snap-batch'&&!snapTypesMatch(targets[0].type,moving.type))throw Error('The source and target snap types are incompatible.')
     const connected=runWorkspaceBuildTool({data,parts,connectionPoints,operation:'connect',tool:action.connectorCatalogId?catalog(action.connectorCatalogId):{},pairs:[[targets[0],moving]],mode,reverse:action.reverse===true,newId:idFactory})
     const mounted=connected.replacements.find(p=>p.id===item.id)
     if(!mounted)throw Error('The part could not be mounted.')
     preview={replacements:[],additions:[mounted,...connected.additions]}
    }finally{data.placed=data.placed.filter(p=>p.id!==item.id)}
    }
   }else if(action.operation==='mount-connector'){
    if(targets.length!==1||targets[0].type!=='hole')throw Error('Mount connector needs one round hole.')
    const end=connectionPoints({...tool,position:[0,0,0],rotation:[0,0,0]},true)[action.endIndex??0]
    if(!end||end.kind!=='pin')throw Error('Select a measured connector pin end.')
    const pose=fitPairs([{source:{position:end.alignmentPosition,axis:end.axis},target:{position:vector(targets[0].alignmentPosition),axis:vector(targets[0].axis).negate()}}])
    if(!pose)throw Error('This connector cannot fit the chosen hole.')
    preview={replacements:[],additions:[{...tool,...pose,id:idFactory(),stepId:data.steps[data.activeStep]?.id,ghost:false}]}
   }else if(['level','pivot'].includes(action.operation)){
    if(targets.length!==2||!['shaft','pin'].includes(targets[0].type)||!snapTypesMatch(targets[0].type,targets[1].type))throw Error('Level needs a fixed shaft/pin end and the moving receiver hole.')
    const [end,socket]=targets,axis=vector(end.axis),depth=socket.span??.15875
    const movingIds=data.groups.find(g=>g.includes(socket.itemId))??[socket.itemId]
    if(movingIds.includes(end.itemId))throw Error('The shaft must be outside the moving group.')
    const d=vector(socket.position).sub(vector(end.position)),along=d.dot(axis)
    if(Math.abs(vector(socket.axis).dot(axis))<.995||d.addScaledVector(axis,-along).length()>.025)throw Error('Snap this receiver onto the shaft before adjusting its level.')
    if(action.operation==='pivot'){
     if(!Number.isFinite(action.degrees)||Math.abs(action.degrees)>360)throw Error('Choose a pivot angle within one revolution.')
     const turn=new Quaternion().setFromAxisAngle(axis,action.degrees*Math.PI/180),origin=vector(end.position)
     preview={additions:[],replacements:data.placed.filter(p=>movingIds.includes(p.id)).map(p=>({...p,position:vector(p.position).sub(origin).applyQuaternion(turn).add(origin).toArray(),rotation:new Euler().setFromQuaternion(turn.clone().multiply(new Quaternion().setFromEuler(new Euler(...p.rotation)))).toArray().slice(0,3)}))}
    }else{
    const distance=along+depth/2,length=vector(end.position).distanceTo(vector(end.alignmentPosition))
    const range=mountedLevelRange({...end,position:vector(end.position),axis},length,depth,distance,data.placed.filter(p=>p.id!==end.itemId&&!movingIds.includes(p.id)).flatMap(p=>connectionPoints(p,false)))
    if(!range)throw Error('The receiver is outside the usable shaft span. Snap it onto a valid end first.')
    const stops=levelStops(range.minDistance,range.maxDistance,.15875,range.validRanges)
    const aligned=action.alignTo?pick(action.alignTo):null
    if(aligned&&Math.abs(vector(aligned.axis).dot(axis))<.995)throw Error('The reference hole must have a parallel axis.')
    const destination=aligned?vector(aligned.position).sub(vector(end.position)).dot(axis)+depth/2:action.at==='seated'?stops[0]:action.at==='end'?stops.at(-1):action.direction===1?stops.find(v=>v>distance+1e-6):action.direction===-1?stops.findLast(v=>v<distance-1e-6):undefined
    if(!Number.isFinite(destination))throw Error('No further valid assembly level is available on this end.')
    if(!(range.validRanges??[range]).some(r=>destination>=r.minDistance-1e-6&&destination<=r.maxDistance+1e-6))throw Error('That reference plane is outside the free shaft levels.')
    preview={additions:[],replacements:data.placed.filter(p=>movingIds.includes(p.id)).map(p=>({...p,position:vector(p.position).addScaledVector(axis,destination-distance).toArray()}))}
    }
   }else preview=runWorkspaceBuildTool({data,parts,connectionPoints,operation:action.operation,tool,targets,pairs,mode,reverse:action.reverse===true,newId:idFactory})
  }
  if(action.as!==undefined){
   if(typeof action.as!=='string'||!/^[a-zA-Z][a-zA-Z0-9_-]{0,47}$/.test(action.as)||aliases.has(action.as)||data.placed.some(p=>p.id===action.as))throw Error('Use a unique short alias for each new assembly.')
   if(!preview.additions.length)throw Error('This operation did not create a part to name.')
   preview.additions.forEach((p,i)=>aliases.set(i?`${action.as}.${i}`:action.as,p.id))
  }
  data.placed=commitAssemblyPreview(data.placed,preview)
  return preview.notice??'Started the build.'
 }
}

export function coachGeometryContext(data,parts,connectionPoints){
 const snaps=item=>[false,true].flatMap(male=>{
  const counts={}
  return connectionPoints(item,male).map(p=>({kind:p.kind,index:(counts[p.kind]=(counts[p.kind]??-1)+1),position:p.position.toArray(),alignmentPosition:(p.alignmentPosition??p.position).toArray(),axis:p.axis.toArray(),span:p.span}))
 })
 return {
  catalog:parts.map(p=>({id:p.id,name:p.name})),
  assembly:data.placed.map(p=>({id:p.id,name:p.name,snaps:snaps(p)})),
  foundations:parts.filter(p=>/^([12])[x×]\s*(4|6|8|12|16) Beam$/i.test(p.name)).map(p=>({id:p.id,name:p.name,snaps:snaps({...p,position:[0,0,0],rotation:[0,0,0]})}))
  ,mechanisms:parts.filter(p=>/crank|gear|shaft|motor|connector|standoff/i.test(p.name)).map(p=>({id:p.id,name:p.name,snaps:snaps({...p,position:[0,0,0],rotation:[0,0,0]})}))
 }
}
