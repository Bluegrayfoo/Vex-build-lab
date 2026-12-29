import DocsPortal from './DocsPortal'
import './Classroom.css'
export function NavigationIcon({ type }) {
  const paths = {"projects": "M3 6h6l2 2h10v12H3zM3 6V4h6l2 2h10v2", "work": "M3 7h18v14H3zM8 7V3h8v4M3 12c6 4 12 4 18 0M10 13h4v4h-4z", "code": "M8 6l-6 6 6 6M16 6l6 6-6 6M14 3l-4 18", "store": "M3 9l2-6h14l2 6M3 9v3a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0V9H3M5 15v6h14v-6M10 21v-5h4v5", "exercises": "M5 3h10l4 4v14H5zM14 3v5h5M8 12l2 2 5-4M8 18h7", "admin": "M12 2l9 4v6c0 5-5 8-9 10-4-2-9-5-9-10V6zM8 12l3 3 5-6", "settings": "M9 3h6l1 3 3 1 2 5-2 5-3 1-1 3H9l-1-3-3-1-2-5 2-5 3-1zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8", "gallery": "M3 4h18v16H3zM3 15l5-5 5 5 3-3 5 5M15 8h.01", "people": "M8 13c-3 0-5 2-5 6v2h18v-2c0-4-2-6-5-6M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8", "board": "M3 4h18v13H3zM8 21l4-4 4 4M7 8h10M7 12h6", "notebook": "M5 3h15v18H5zM9 3v18M12 8h5M12 12h5", "chat": "M3 4h18v12H9l-6 5V4M7 8h10M7 12h6", "plan": "M4 5h16M4 12h16M4 19h16M7 3v4M13 10v4M10 17v4", "call": "M3 6h12v12H3zM15 10l6-4v12l-6-4"}
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[type] || paths.work}/></svg>
}
export function GalleryTab({ active = false, href = "/gallery", navigate, showIcon = true }) {
  let visited = false
  try { visited = localStorage.getItem('vex-gallery-visited') === 'yes' } catch { /* Optional preference. */ }
  return <a className="gallery-tab" href={href} onClick={event=>{if(navigate&&!event.metaKey&&!event.ctrlKey&&!event.shiftKey&&!event.altKey&&event.button===0){event.preventDefault();navigate(href)}}} aria-current={active?'page':undefined}>{showIcon&&<NavigationIcon type="gallery"/>}<span>Gallery</span>{!visited&&!active&&<b className="gallery-new">NEW</b>}</a>
}
export function BuildLabHeader({ children, title, username, back, onLogout }) {
  return <header className="cl-header">{children || <><a className="gallery-back" href={back?.href || '/'}>{back ? `← ${back.label}` : 'Build Lab'}</a><div className="brand"><img className="brand-logo" src="/images/build-lab-logo.png" alt="" width="36" height="36"/><span>BUILD LAB</span></div><strong>{title}</strong><span>{username}</span>{onLogout&&<button className="cl-logout" onClick={onLogout}>Log out</button>}</>}<DocsPortal/><a className="vr-entry-link" href="/@vr" title="Build in VR on Meta Quest">VR</a></header>
}
export function StudioSidebar({ active, isAdmin = false, navigate }) {
  const links=[['/classroom','Classes','people','classroom'],['/build','Projects','projects','projects'],['/code','Code','code','code'],...(isAdmin?[['/admin','Admin','admin','admin']]:[]),['/settings','Settings','settings','settings']]
  return <nav className="cl-tabs" aria-label="Build Lab sections">{links.map(([path,label,icon,key])=><a key={path} href={path} aria-current={active===key?'page':undefined} onClick={event=>{if(navigate&&!event.metaKey&&!event.ctrlKey&&!event.shiftKey&&event.button===0){event.preventDefault();navigate(path)}}}><NavigationIcon type={icon}/><span>{label}</span></a>)}<GalleryTab active={active==='gallery'}/></nav>
}
