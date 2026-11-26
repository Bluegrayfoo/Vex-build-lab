import {useThemePreference,setThemePreference} from './themePreferences'
export default function ThemeSettings(){
 const status=useThemePreference()
 return <section className="release-settings" aria-labelledby="theme-settings-title">
  <h2 id="theme-settings-title">Appearance</h2>
  <div className="viewcube-setting"><button type="button" className="viewcube-toggle" role="switch" aria-label="Halloween theme" aria-checked={status.enabled} disabled={!status.ready||status.saving} onClick={()=>setThemePreference(!status.enabled)}><span aria-hidden="true"/></button><strong>Halloween theme</strong></div>
  <p>Show Halloween colors and decorations October 25–31. Turn off to restore the regular Build Lab appearance immediately.</p>
  <p>{status.uid?'Saved to your account across devices.':'Saved on this browser while signed out.'}</p>
  {status.saving&&<p role="status">Saving…</p>}{status.error&&<p role="alert">{status.error}</p>}
 </section>
}
