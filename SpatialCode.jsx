import {useState} from 'react'
import {useVR} from './vrState'
import {SpatialStage} from './SpatialStage'
import {Sign} from './SpatialWorkshop'
import {getBlockLibrary,makeBlockInstance,getProjectStacks,canLiveInStack,updateBlockTree,removeBlockFromTree} from './granolaCodeModel'
import {Vector3} from 'three'
import {placeVRCodeBlock} from './vrCodePlacement'
import {newProgram} from './codeProjectModel'
function blockLabel(block){return (block.parts||[]).map(p=>p.key?block.fields?.[p.key]??p.value:p.value||'').join(' ')}
function CodeToken({block,position,width=.5,action,onDrop}){
 return <group position={position} userData={{dragToken:true,drop:onDrop,codeBlockId:block.instanceId||null}}>
  <Sign text={blockLabel(block)} width={width} color={block.color||'#6252a1'} action={action}/>
  <mesh position={[-width*.3,.03,0]}><boxGeometry args={[.055,.018,.015]}/><meshStandardMaterial color={block.color||'#6252a1'}/></mesh>
 </group>
}
export default function SpatialCode(props){
 const {workspace:w}=useVR(),[programIndex,setProgramIndex]=useState(0),[category,setCategory]=useState('Motion'),[page,setPage]=useState(0),[stackIndex,setStackIndex]=useState(0),[selected,setSelected]=useState(null),[inside,setInside]=useState(false),[offset,setOffset]=useState(0)
 const programs=w.programs||[],program=programs[programIndex],stacks=program?getProjectStacks(program):[],stack=stacks[stackIndex]||stacks[0]
 const library=program?getBlockLibrary(program):[],categories=[...new Set(library.map(b=>b.category))],choices=library.filter(b=>b.category===category&&canLiveInStack(b))
 const save=next=>w.setPrograms(programs.map((p,i)=>i===programIndex?{...next,updatedAt:Date.now()}:p))
 const modifyBlocks=blocks=>save({...program,stacks:stacks.map(s=>s.id===stack.id?{...s,blocks}:s)})
 const flatten=(blocks,depth=0)=>blocks.flatMap(b=>[{block:b,depth},...flatten(b.children||[],depth+1),...flatten(b.elseChildren||[],depth+1)])
 const sequence=stack?flatten(stack.blocks||[]):[]
 const active=sequence.find(b=>b.block.instanceId===selected)?.block
 const dropToken=(block,isNew)=>(point,root)=>{
  let target=null,distance=.13
  root.traverse(o=>{if(!o.userData.codeBlockId||o.userData.codeBlockId===block.instanceId)return;const d=o.getWorldPosition(new Vector3()).distanceTo(point);if(d<distance){distance=d;target=o.userData.codeBlockId}})
  const end=root.getObjectByName('Drop at end'),atEnd=end&&end.getWorldPosition(new Vector3()).distanceTo(point)<.13
  if(!target&&!atEnd)return
  modifyBlocks(placeVRCodeBlock(stack.blocks,isNew?makeBlockInstance(block):block,target))
 }
 const append=definition=>{const block=makeBlockInstance(definition);modifyBlocks(inside&&active?updateBlockTree(stack.blocks,selected,b=>({...b,children:[...(b.children||[]),block]})):[...stack.blocks,block])}
 return <SpatialStage {...props} title={`${w.name} · Code`}>
  <Sign text="Build" position={[-.6,1.75,-.9]} width={.22} action={()=>w.changeMode('build')}/><Sign text="Simulator" position={[.6,1.75,-.9]} width={.22} action={()=>w.changeMode('simulator')}/>
  <Sign text={program?.name||'No program'} position={[0,1.75,-1]} width={.7} action={()=>{setProgramIndex(i=>(i+1)%Math.max(1,programs.length));setSelected(null)}}/>
  <Sign text="New program" position={[-.6,1.65,-.9]} width={.22} action={()=>{w.setPrograms([...programs,newProgram(`Program ${programs.length+1}`)]);setProgramIndex(programs.length)}}/>
  {program&&!program.pythonMode&&<>
   <Sign text={category} position={[-.58,1.5,-.9]} width={.45} action={()=>{setCategory(categories[(categories.indexOf(category)+1)%categories.length]);setPage(0)}}/>
   {choices.slice(page*7,page*7+7).map((b,i)=><CodeToken key={b.id} block={b} position={[-.58,1.4-i*.085,-.9]} width={.48} action={()=>append(b)} onDrop={dropToken(b,true)}/>)}
   <Sign text="More blocks" position={[-.58,.76,-.9]} width={.45} action={()=>setPage(p=>(p+1)%Math.max(1,Math.ceil(choices.length/7)))}/>
   <Sign text={`Stack ${stackIndex+1}`} position={[.1,1.58,-1]} width={.45} action={()=>{setStackIndex(i=>(i+1)%Math.max(1,stacks.length));setOffset(0)}}/>
   {sequence.slice(offset,offset+8).map(({block,depth},i)=><CodeToken key={block.instanceId} block={block} position={[.1+depth*.025,1.48-i*.085,-1]} width={.65} action={()=>setSelected(block.instanceId)} onDrop={dropToken(block,false)}/>)}
   <Sign text="Drop at end" position={[.1,.64,-1]} width={.5} color="#318c75"/>
   <Sign text="Grip a block; release above another block to insert before it" position={[0,.51,-.85]} width={1.1}/>
   <Sign text="Scroll blocks"  position={[.1,.73,-1]} action={()=>setOffset(v=>v+8<sequence.length?v+8:0)}/>
   {active&&<>
    <Sign text={inside?'Add inside selected':'Add at end'} position={[.72,1.52,-.9]} width={.35} action={()=>setInside(v=>!v)}/>
    <Sign text="Remove selected" position={[.72,1.42,-.9]} width={.35} action={()=>{modifyBlocks(removeBlockFromTree(stack.blocks,selected));setSelected(null)}}/>
    {(active.parts||[]).filter(p=>p.key).slice(0,6).map((p,i)=><Sign key={p.key} text={`${p.key}: ${active.fields?.[p.key]??p.value}`} position={[.72,1.28-i*.08,-.9]} width={.4} action={()=>{
     const value=active.fields?.[p.key]??p.value,options=p.options||[];let next
     if(options.length){const values=options.map(o=>typeof o==='string'?o:o.value);next=values[(values.indexOf(value)+1)%values.length]}
     else if(Number.isFinite(Number(value)))next=Number(value)+1
     else return
     modifyBlocks(updateBlockTree(stack.blocks,selected,b=>({...b,fields:{...b.fields,[p.key]:next}})))
    }}/ >)}
    {(active.parts||[]).filter(p=>p.key).slice(0,6).map((p,i)=><Sign key={'back-'+p.key} text="−" position={[.46,1.28-i*.08,-.89]} width={.08} action={()=>{
     const value=active.fields?.[p.key]??p.value,options=p.options||[];let next
     if(options.length){const values=options.map(o=>typeof o==='string'?o:o.value);next=values[(values.indexOf(value)-1+values.length)%values.length]}
     else if(Number.isFinite(Number(value)))next=Number(value)-1
     else return
     modifyBlocks(updateBlockTree(stack.blocks,selected,b=>({...b,fields:{...b.fields,[p.key]:next}})))
    }}/ >)}

   </>}
  </>}
  {program?.pythonMode&&<Sign text="Saved Python is preserved. Run it from Simulator." position={[0,1.4,-.9]} width={1}/ >}
 </SpatialStage>
}
