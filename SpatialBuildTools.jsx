import {Suspense,useMemo,useRef,useState} from 'react'
import {useFrame,useThree} from '@react-three/fiber'
import {Euler,Quaternion,Vector3} from 'three'
import {Sign} from './SpatialWorkshop'
import {PartModel,connectionPoints} from './Builder3D'
import {nearestVRConstraint,vrConstraintCandidates} from './vrConstraints'

export function SpatialConstraintPoints({workspace:w,bench,picker}){
 const {gl}=useThree(),[near,setNear]=useState([]),last=useRef(''),tools=w.tools
 const points=useMemo(()=>vrConstraintCandidates(tools.sceneItems||w.items,tools,connectionPoints),[tools.sceneItems,tools.mode,tools.types.join(','),tools.onlyIds?.join(','),tools.excludeIds?.join(','),tools.axis?.join(',')])
 picker.current=tip=>{bench.current.updateWorldMatrix(true,true);const point=nearestVRConstraint(points,tip,bench.current.matrixWorld);if(!point)return false;tools.pick(point);return true}
 useFrame(()=>{
  if(!bench.current)return;bench.current.updateWorldMatrix(true,false)
  const next=[0,1].map(i=>nearestVRConstraint(points,gl.xr.getControllerGrip(i).localToWorld(new Vector3(0,0,-.07)),bench.current.matrixWorld)).filter(Boolean)
  const unique=[...new Set(next)],key=unique.map(p=>p.itemId+':'+p.markerPosition.join(',')).join('|')
  if(key!==last.current){last.current=key;setNear(unique)}
 })
 return <>{near.map((p,i)=><mesh key={i} position={p.markerPosition} quaternion={new Quaternion().setFromUnitVectors(new Vector3(0,1,0),new Vector3(...p.axis))} renderOrder={1005}><cylinderGeometry args={[.085,.085,Math.max(.08,p.span||.16),20]}/><meshBasicMaterial color="#ffd550" transparent opacity={.8} depthTest={false}/></mesh>)}</>
}

export function SpatialBuildTools({workspace:w,bench,multiSelect,onMultiSelect}){
 const tools=w.tools,[section,setSection]=useState('Create'),[page,setPage]=useState(0),[fieldPage,setFieldPage]=useState(0)
 const sections=[...tools.sections.filter(s=>s.commands.length),{name:'Steps',commands:[]}],commands=sections.find(s=>s.name===section)?.commands||[]
 const palette={Create:'#b65c34',Modify:'#7051a3',Assemble:'#258479',Steps:'#a17d24','Robot Boneyard':'#657f39'}
 const dialog=tools.dialog,fields=dialog?.fields||[],field=fields[fieldPage%Math.max(1,fields.length)],value=field&&dialog.values[field.key],options=field?.options||[]
 const chosen=options.find(o=>String(o.value)===String(value)),part=w.catalog?.find(p=>p.id===value),partScale=part?.dimensions?.length ? .16/Math.max(...part.dimensions)/(part.scale||.025) : .05
 const change=direction=>{if(!field)return;if(options.length){const index=options.findIndex(o=>String(o.value)===String(value));tools.change(field.key,options[(index+direction+options.length)%options.length].value)}else if(field.type==='number')tools.change(field.key,Number(value||0)+direction*Number(field.step||1))}
 const selected=w.items.find(p=>w.selectedIds?.includes(p.id)),axisRoot=useRef()
 useFrame(()=>{if(!axisRoot.current||!selected||!bench.current)return;const position=new Vector3(...selected.position);bench.current.localToWorld(position);axisRoot.current.parent.worldToLocal(position);axisRoot.current.position.copy(position);const rotation=bench.current.getWorldQuaternion(new Quaternion()).multiply(new Quaternion().setFromEuler(new Euler(...selected.rotation)));axisRoot.current.quaternion.copy(axisRoot.current.parent.getWorldQuaternion(new Quaternion()).invert().multiply(rotation))})
 return <>
  <group position={[-.5,1.45,-.62]} rotation={[0,.45,0]}>
   {sections.map((s,i)=><Sign key={s.name} text={s.name} color={palette[s.name]} position={[(i%2-.5)*.23,.25-Math.floor(i/2)*.075,0]} width={.22} action={()=>{setSection(s.name);setPage(0)}}/>)}
   <Sign text={section} position={[0,.015,0]} width={.4}/>
   {section!=='Steps'?commands.slice(page*5,page*5+5).map((c,i)=><Sign key={c.id} text={c.name} color={palette[section]} position={[0,-.07-i*.075,0]} width={.43} action={()=>{if(w.canEdit??w.editable){tools.run(c.id);setFieldPage(0)}}}/>):<>
    <Sign text={w.steps?.[w.activeStep]?.name||'Build step'} position={[0,-.07,0]} width={.43}/>
    <Sign text="Previous step" position={[-.12,-.15,0]} width={.22} action={()=>tools.chooseStep(Math.max(0,w.activeStep-1))}/><Sign text="Next step" position={[.12,-.15,0]} width={.22} action={()=>tools.chooseStep(Math.min(w.steps.length-1,w.activeStep+1))}/>
    <Sign text="Select step parts" position={[0,-.23,0]} width={.43} action={()=>tools.selectStep(w.steps[w.activeStep].id)}/>
    <Sign text="Add step" position={[-.12,-.31,0]} width={.22} action={tools.addStep}/><Sign text="Delete step" position={[.12,-.31,0]} width={.22} action={()=>{if(w.activeStep>0)tools.deleteStep(w.steps[w.activeStep].id)}}/>
   </>}
   {commands.length>5&&<><Sign text="Previous tools" position={[-.12,-.46,0]} width={.22} action={()=>setPage(p=>Math.max(0,p-1))}/><Sign text="More tools" position={[.12,-.46,0]} width={.22} action={()=>setPage(p=>(p+1)%Math.ceil(commands.length/5))}/></>}
  </group>
  <group position={[.49,1.45,-.62]} rotation={[0,-.45,0]}>
   {dialog?<>
    <Sign text={dialog.title} position={[0,.25,0]} width={.46}/>
    {field&&<><Sign text={field.label+' · '+(fieldPage%fields.length+1)+'/'+fields.length} position={[0,.17,0]} width={.46} action={()=>setFieldPage(p=>(p+1)%fields.length)}/>
     {part&&<group position={[0,.03,0]} scale={partScale}><Suspense fallback={null}><PartModel {...part} interactive={false}/></Suspense></group>}
     <Sign text={chosen?.label||String(value??'')} position={[0,part?-.1:.04,0]} width={.46}/>
     <Sign text="Previous value" position={[-.12,-.18,0]} width={.22} action={()=>change(-1)}/><Sign text="Next value" position={[.12,-.18,0]} width={.22} action={()=>change(1)}/>
     <Sign text="Next setting" position={[0,-.26,0]} width={.4} action={()=>setFieldPage(p=>(p+1)%fields.length)}/>
    </>}
    <Sign text="Start tool" position={[-.12,-.35,0]} width={.22} action={tools.submit}/><Sign text="Cancel tool" position={[.12,-.35,0]} width={.22} action={tools.cancel}/>
   </>:<>
    <Sign text={(w.selectedIds?.length||0)+' selected'} position={[0,.2,0]} width={.4}/>
    <Sign text={multiSelect?'Multiple selection':'Single selection'} position={[0,.1,0]} width={.42} action={onMultiSelect}/>
    <Sign text="Select all" position={[-.12,0,0]} width={.22} action={tools.selectAll}/><Sign text="Clear selection" position={[.12,0,0]} width={.22} action={()=>w.select(null)}/>
    <Sign text="Undo" position={[-.12,-.09,0]} width={.22} action={w.undo}/><Sign text="Redo" position={[.12,-.09,0]} width={.22} action={tools.redo}/>
    {tools.mode&&<><Sign text="Touch a yellow hole / end + trigger" position={[0,-.18,0]} width={.5}/>{tools.done&&<Sign text="Done picking" position={[0,-.27,0]} width={.4} action={tools.done}/>}<Sign text="Cancel tool" position={[0,-.36,0]} width={.4} action={tools.cancel}/></>}
    {tools.preview&&<><Sign text="Place assembly" position={[0,-.18,0]} width={.4} action={tools.confirm}/>{tools.flip&&<Sign text="Flip side" position={[0,-.27,0]} width={.4} action={tools.flip}/>}<Sign text="Cancel preview" position={[0,-.36,0]} width={.4} action={tools.cancel}/></>}
    {tools.level&&!tools.preview&&<><Sign text="Level toward stop" position={[0,-.18,0]} width={.4} action={()=>tools.adjustLevel(-1)}/><Sign text="Level toward end" position={[0,-.27,0]} width={.4} action={()=>tools.adjustLevel(1)}/></>}
   </>}
  </group>
  {tools.rotateAngle!==null&&selected&&<group ref={axisRoot}>{['X','Y','Z'].map((name,i)=><group key={name} position={i===0?[.12,0,0]:i===1?[0,.12,0]:[0,0,.12]}><Sign text={name+' · '+tools.rotateAngle+'°'} width={.12} color={['#c44141','#368653','#3868b0'][i]} action={()=>tools.rotate(i)}/></group>)}</group>}
 </>
}
