import {useEffect,useRef,useState} from 'react'
import {useFrame,useThree} from '@react-three/fiber'
import {Line} from '@react-three/drei'
import {Color} from 'three'
import {STLLoader} from 'three/examples/jsm/loaders/STLLoader.js'
import Builder3D,{normalizePartGeometry,connectionPoints} from './Builder3D'
import WorkspaceModeToggle from './WorkspaceModeToggle'
import {rainbow,signedMotionColor} from './robotAnalysis'
import './AnalysisWorkspace.css'

const tools=[['density','Density','M4 4h16v16H4zM4 12h16M12 4v16'],['com','Center of mass','M12 2v20M2 12h20M7 7h10v10H7z'],['motion','Motion','M3 12h18M15 6l6 6-6 6M9 6l-6 6 6 6'],['natural','Natural motion','M5 3v18m-3-3 3 3 3-3M12 7l3-4 3 4M12 17l3 4 3-4M15 3v18']]
export function AnalysisOverlay({result,tool,range}){
  const {scene}=useThree(),originals=useRef(new Map())
  useEffect(()=>()=>{for(const [mesh,material]of originals.current){mesh.material.dispose();mesh.material=material}originals.current.clear()},[scene,result,tool,range])
  useFrame(()=>{
    if(!result||!['motion','natural'].includes(tool))return
    scene.traverse(mesh=>{
      if(!mesh.isMesh||originals.current.has(mesh))return
      let parent=mesh,id
      while(parent&&!id){id=parent.userData.geometryPartId;parent=parent.parent}
      if(!id||result.mobility[id]===undefined)return
      const material=mesh.material.clone();originals.current.set(mesh,mesh.material);mesh.material=material
      material.color.set(tool==='motion'?rainbow(result.mobility[id]/6):signedMotionColor(result.motion[id]?.[1]||0,range))
      if(tool==='natural'){
        const stripe=new Color(signedMotionColor(result.motion[id]?.[0]||0,range))
        material.onBeforeCompile=shader=>{
          shader.uniforms.analysisStripe={value:stripe}
          shader.vertexShader='varying vec3 analysisPosition;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nanalysisPosition = (modelMatrix * vec4(position, 1.0)).xyz;')
          shader.fragmentShader='varying vec3 analysisPosition; uniform vec3 analysisStripe;\n'+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat band = step(0.72, fract((analysisPosition.x + analysisPosition.y) * 6.0)); diffuseColor.rgb = mix(diffuseColor.rgb, analysisStripe, band);')
        }
        material.customProgramCacheKey=()=> 'analysis-stripes'
      }
      material.needsUpdate=true
    })
  })
  if(tool!=='com'||!result)return null
  const [x,y,z]=result.com,pad=Math.max(1,(result.maxY-result.minY)*.25)
  return <><Line points={[[x,result.minY-pad,z],[x,result.maxY+pad,z]]} color="#f53296" lineWidth={3} depthTest={false} renderOrder={1000}/><mesh position={[x,y,z]} renderOrder={1001}><sphereGeometry args={[.09,16,16]}/><meshBasicMaterial color="#f53296" depthTest={false}/></mesh></>
}
export default function AnalysisWorkspace({items,attachments,config,project,onModeChange,onBack,saveStatus}){
  const [tool,setTool]=useState('density'),[result,setResult]=useState(null),[status,setStatus]=useState(''),[error,setError]=useState(''),[run,setRun]=useState(0),[referenceId,setReferenceId]=useState(''),[range,setRange]=useState(100)
  useEffect(()=>{
    let alive=true;const worker=new Worker(new URL('./analysis.worker.js',import.meta.url),{type:'module'})
    setResult(null);setError('');setStatus('Loading robot surfaces…')
    worker.onmessage=({data})=>{if(!alive)return;if(data.error){setError(data.error);setStatus('')}else if(data.result){setResult(data.result);setStatus('')}else setStatus(data.progress)}
    worker.onerror=()=>{if(alive){setError('Analysis could not finish. Try again or reload the page.');setStatus('')}}
    const load=async()=>{
      const loader=new STLLoader(),meshes={},points={},solid=items.filter(p=>!p.ghost&&p.model)
      for(const item of solid){
        if(!alive)return
        if(!meshes[item.model]){const raw=await loader.loadAsync(item.model),geometry=normalizePartGeometry(raw,item.name,item.model);meshes[item.model]=geometry.attributes.position.array.slice();geometry.dispose();raw.dispose()}
        points[item.id]=[false,true].map(pins=>connectionPoints(item,pins).map(p=>({kind:p.kind,position:p.position.toArray(),axis:p.axis.toArray(),...(p.alignmentPosition?{alignmentPosition:p.alignmentPosition.toArray()}:{})})))
      }
      if(alive)worker.postMessage({items:solid,meshes,points,attachments,config,referenceId},Object.values(meshes).map(a=>a.buffer))
    }
    load().catch(()=>{if(alive){setError('A part surface could not be loaded. Please try again.');setStatus('')}})
    return()=>{alive=false;worker.terminate()}
  },[items,attachments,config,run,referenceId])
  return <main className="workspace analysis-workspace"><header className="work-header"><button className="back navigation-back-button" onClick={onBack}>← <span>Studio</span></button><div className="brand"><span className="brand-mark">V</span><span>BUILD LAB</span></div><div className="project-name"><span>{saveStatus}</span><b>{project.name}</b></div><WorkspaceModeToggle mode="analysis" onChange={onModeChange}/></header><section className="analysis-layout"><aside className="analysis-panel"><h2>Analysis</h2><nav aria-label="Analysis tools">{tools.map(([id,label,path])=><button key={id} aria-pressed={tool===id} onClick={()=>setTool(id)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d={path}/></svg>{label}</button>)}</nav>
    <div aria-live="polite">{status&&<p>{status}</p>}{error&&<p role="alert">{error}</p>}</div>
    {result&&tool==='density'&&<><h3>Material occupancy</h3><output className="analysis-number">{result.density.toFixed(1)}%</output><p>Material inside the robot’s convex surface envelope. Gaps and holes count as empty; overlapping parts count once.</p><p>Estimated by mesh sampling at {result.voxelMM.toFixed(1)} mm resolution. The envelope wraps the outermost surfaces; it bridges open recesses. It is not a bounding box.</p></>}
    {result&&tool==='com'&&<><h3>Center of mass</h3><p>The magenta vertical line passes through the estimated center of mass.</p><p>Uniform material density is assumed. Electronics, hollow models and different materials can shift the real center.</p><output>X {(result.com[0]*40).toFixed(1)} · Y {(result.com[1]*40).toFixed(1)} · Z {(result.com[2]*40).toFixed(1)} mm</output></>}
    {tool==='motion'&&<><h3>Structural freedom</h3><label>Reference assembly<select value={referenceId} onChange={e=>setReferenceId(e.target.value)}><option value="">Automatic chassis</option>{items.filter(p=>!p.ghost).map(p=><option key={p.id} value={p.id}>{p.name} · {p.id.slice(0,6)}</option>)}</select></label><div className="analysis-rainbow"/><p>Red: fixed to reference. Rainbow: increasing bearing freedom. Violet: free of the reference (six degrees).</p><p>This estimates joint freedom from fitted holes, pins, shafts and saved connections, relative to {result?.reference||'the chassis'}. Bearing, fixed-joint and gear constraints are included. Contact friction and collisions can reduce movement further. Editor groups do not create physical joints.</p></>}
    {tool==='natural'&&<><h3>Natural motion · 1 second</h3><p>Gravity and rubber bands, motors off, with the workspace plane as the floor. Colors show final displacement from the original pose.</p><div className="analysis-rainbow"/><p>Solid: red ↑ up, green stationary, violet ↓ down.<br/>Stripes: red → right (+X), green stationary, violet ← left (−X).</p><label>Full-color displacement (mm)<input type="number" min="1" max="1000" value={range} onChange={e=>setRange(Math.max(1,Math.min(1000,Number(e.target.value)||1)))}/></label><p>Directions use world axes, regardless of your view. Results use the simulator’s approximate colliders and materials; your design stays unchanged.</p></>}
    <button disabled={!!status} onClick={()=>setRun(n=>n+1)}>Recalculate</button>{result?.warnings.length>0&&<details><summary>Connection warnings ({result.warnings.length})</summary>{result.warnings.map((w,i)=><p key={i}>{w}</p>)}</details>}</aside><div className="build-canvas"><Builder3D items={items} attachments={attachments} selectedIds={[]} primaryId={null} onSelect={()=>{}} onMove={()=>{}} onTransform={()=>{}} onPlace={()=>{}} locked sceneOverlay={<AnalysisOverlay result={result} tool={tool} range={range}/>}/></div></section></main>
}
