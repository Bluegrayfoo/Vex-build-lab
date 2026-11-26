import './WorkspaceSettings.css'
import {useState} from 'react'
import {useViewCube,setViewCube} from './viewPreferences'
import ReleaseSettings from './ReleaseSettings'
import ThemeSettings from './ThemeSettings'
export default function WorkspaceSettings(){
 const enabled=useViewCube(),[error,setError]=useState('')
 return <><section className="workspace-settings"><h1>Settings</h1><h2>Workspace controls</h2><div className="viewcube-setting"><button type="button" className="viewcube-toggle" role="switch" aria-checked={enabled} aria-label="ViewCube" onClick={()=>{try{setViewCube(!enabled);setError('')}catch{setError('This browser could not save the setting.')}}}><span aria-hidden="true"/></button><strong>ViewCube</strong></div><p>Drag the cube in the top-left corner to rotate the view, or click a face, edge, or corner to snap to it. Drag empty space to select parts. Click a part to select it; drag a part to move it or its selected group. Shift adds to your selection. Scroll to zoom and right-drag to pan.</p><p>Saved on this browser. Turn off to restore drag-to-orbit.</p>{error&&<p role="alert">{error}</p>}<ThemeSettings/><ReleaseSettings/></section></>
}
