import {useReleaseUpdates,setAutomaticBetaUpdates,checkForUpdates,updateSummary} from './releaseUpdates'
export default function ReleaseSettings(){
  const status=useReleaseUpdates(),{current,pending}=updateSummary(status)
  return <section className="release-settings" aria-labelledby="release-settings-title">
    <h2 id="release-settings-title">Updates</h2>
    <div className="viewcube-setting"><button type="button" className="viewcube-toggle" role="switch" aria-checked={status.enabled} aria-label="Automatic beta updates" disabled={!status.uid||!status.ready||status.saving} onClick={()=>setAutomaticBetaUpdates(!status.enabled).catch(()=>{})}><span aria-hidden="true"/></button><strong>Automatic beta updates</strong></div>
    <p>Get the newest beta releases automatically. Off by default. This preference is saved to your account and follows you across devices.</p>
    <p>Finished, stable releases apply automatically even with beta updates off. Build and Docs editors save before updating automatically after 30 seconds of inactivity. Calls, simulations and unsaved forms wait until you leave them. No manual refresh is needed on eligible pages. Turning beta updates off returns you to the latest stable release.</p>
    {!status.uid&&<p>Sign in to change your update preference.</p>}
    {status.saving&&<p role="status">Saving your preference…</p>}
    {status.error&&<p role="alert">{status.error}</p>}
    <div className="release-current"><span>Current version: <b>{current?`${current.title} · ${current.channel}`:'Development build'}</b></span><button type="button" disabled={status.checking} onClick={checkForUpdates}>{status.checking?'Checking…':'Check for updates'}</button></div>
    <h3>Pending updates</h3>
    {!pending.length?<p>No pending updates.</p>:<ul className="release-list">{pending.map(release=><li key={release.id}><header><strong>{release.title}</strong><span className={`release-channel ${release.channel}`}>{release.channel==='stable'?'Stable · automatic':'Beta'}</span></header><p>{release.description}</p><small>{new Date(release.publishedAt).toLocaleDateString()} · {release.id}</small>{release.channel==='beta'&&!status.enabled&&<p className="release-held">Waiting for beta opt-in, or promotion to stable.</p>}</li>)}</ul>}
  </section>
}
