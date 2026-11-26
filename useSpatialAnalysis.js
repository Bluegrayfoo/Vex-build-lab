import {useEffect,useState} from 'react'
import {STLLoader} from 'three/examples/jsm/loaders/STLLoader.js'
import {normalizePartGeometry,connectionPoints} from './Builder3D'
export function useSpatialAnalysis({items,attachments,config,mode}){
 const enabled=mode==='analysis',referenceId=''
 const [result,setResult]=useState(null),[status,setStatus]=useState(''),[error,setError]=useState(''),[run,setRun]=useState(0),[tool,setTool]=useState('density')
  useEffect(()=>{
    if(!enabled)return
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
  },[items,attachments,config,run,referenceId,enabled])
 return {result,status,error,tool,setTool,recalculate:()=>setRun(v=>v+1)}
}
