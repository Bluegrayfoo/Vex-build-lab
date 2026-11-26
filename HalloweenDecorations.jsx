export default function HalloweenDecorations(){
 return <div className="halloween-decorations" aria-hidden="true">
  <svg className="halloween-garland" viewBox="0 0 1440 76" preserveAspectRatio="none">
   <defs><filter id="garland-fuzz" x="-10%" y="-100%" width="120%" height="300%"><feTurbulence type="fractalNoise" baseFrequency=".4" numOctaves="2" seed="8"/><feDisplacementMap in="SourceGraphic" scale="6"/></filter></defs>
   <path d="M-20 4Q160 58 340 8Q530 57 720 8Q910 57 1100 8Q1280 58 1460 4" fill="none" stroke="#050509" strokeWidth="13" filter="url(#garland-fuzz)"/>
   {[340,720,1100].map(x=><circle key={x} cx={x} cy="7" r="4" fill="#bc8956"/>)}
  </svg>
  {[12,37,63,88].map((left,i)=><div key={left} className="halloween-hanging-pumpkin" style={{left:`${left}%`,animationDelay:`-${i*1.3}s`}}><span/><img src="/decorations/pumpkin.svg" alt=""/></div>)}
  <img className="halloween-web web-left" src="/decorations/web.svg" alt=""/>
  <img className="halloween-web web-right" src="/decorations/web.svg" alt=""/>
 </div>
}
