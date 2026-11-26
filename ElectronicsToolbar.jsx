import {useState} from 'react'
import {wiredConnections} from './electronicsModel'
export default function ElectronicsToolbar({items,config,onChoose,wiring,onCancel,selected,labels,onLabels,onDisconnect,placing}){
  const [connectionsOpen,setConnectionsOpen]=useState(false)
  const choose=tool=>{setConnectionsOpen(false);onChoose(tool)}
  const button=(icon,label,onClick,active=false)=><button type="button" className={`fusion-command ${active?'active':''}`} title={label} aria-label={label} onClick={onClick}><span className="fusion-icon"><img src={`/toolbar-icons/electronics/${icon}.png`} alt=""/></span><span className="fusion-command-label">{label}</span><span className="fusion-tip"><b>{label}</b></span></button>
  const connections=wiredConnections(items,config)
  return <><div className="fusion-toolbar canvas-toolbar electronics-toolbar"><div className="fusion-section-tabs"><button type="button" className="fusion-section-tab active">Electronics</button></div><section className="fusion-toolbar-section active"><div className="fusion-command-row electronics-tools">
    {button('insertbrain','Insert Brain',()=>choose('brain'))}
    {button('insertsensor','Insert Sensor',()=>choose('sensor'))}
    {button('wire','Wire',()=>choose('wire'),wiring)}
    {(wiring||placing)&&<button className="electronics-cancel" onClick={onCancel}>Cancel</button>}
    <button type="button" className="electronics-connection-list" aria-expanded={connectionsOpen} onClick={()=>setConnectionsOpen(!connectionsOpen)}>Connections ({connections.length})</button>
    <label className="electronics-labels"><input type="checkbox" checked={labels} onChange={e=>onLabels(e.target.checked)}/>Connection labels</label>
  </div></section><p className="electronics-status" role="status">{wiring?(selected?`${selected.brain?`Brain port ${selected.port}`:selected.name} selected. Choose ${selected.brain?'a motor or sensor socket':'a brain port'}.`:'Click a yellow port halo, then its matching brain or device socket. Drag to orbit.') : placing?'Choose a hole on the ghost, then a matching robot hole. Preview fit, Flip side, and Place. Drag to orbit.':'Choose a tool to open its options.'}</p></div>{connectionsOpen&&<section className="toolbar-command-panel electronics-connections-panel"><button className="toolbar-command-close" aria-label="Close connections" onClick={()=>setConnectionsOpen(false)}>×</button><div className="toolbar-command-copy"><span>ELECTRONICS</span><strong>Connections</strong></div><div className="electronics-connections-content">{connections.map(c=><p key={c.device.key}><span>{c.device.name} → port {c.brain.port} · {c.length} mm</span><button onClick={()=>onDisconnect(c.device.itemId)}>Disconnect</button></p>)}{!connections.length&&<p>No wires yet.</p>}</div></section>}</>
}
