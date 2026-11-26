import './Electronics.css'
export default function WorkspaceModeToggle({mode,onChange}) {
  return <nav className="workspace-mode-toggle" aria-label="Workspace view">{[['build','3D'],['electronics','Electronics'],['analysis','Analysis'],['simulator','Simulator']].map(([value,label])=><button key={value} type="button" aria-pressed={mode===value} onClick={()=>onChange(value)}>{label}</button>)}</nav>
}
