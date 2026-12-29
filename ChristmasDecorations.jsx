export default function ChristmasDecorations(){
 return <div className="christmas-decorations" aria-hidden="true">
  <svg className="christmas-garland" viewBox="0 0 1440 76" preserveAspectRatio="xMidYMin slice">
   <path d="M-20 4Q160 58 340 8Q530 57 720 8Q910 57 1100 8Q1280 58 1460 4" fill="none" stroke="#143e2b" strokeWidth="19"/>
   <path d="M-20 4Q160 58 340 8Q530 57 720 8Q910 57 1100 8Q1280 58 1460 4" fill="none" stroke="#43815a" strokeWidth="12" strokeDasharray="2 7"/>
   {Array.from({length:36},(_,i)=>{const x=i*41,y=10+22*Math.abs(Math.sin(x/380*Math.PI));return <g key={i} className="christmas-light" style={{animationDelay:`-${i*.3}s`}}><circle cx={x} cy={y} r="8" fill={['#ffca68','#e45d56','#b8e7d1'][i%3]} opacity=".14"/><circle cx={x} cy={y} r="3" fill={['#ffdc8e','#ff7971','#d9ffed'][i%3]}/></g>})}
   {[170,530,910,1280].map((x,i)=><g key={x} className="christmas-ornament" style={{animationDelay:`-${i}s`}}><path d={`M${x} 30v10`} stroke="#e0c68e"/><rect x={x-4} y="39" width="8" height="5" rx="1" fill="#d4b46e"/><circle cx={x} cy="54" r="11" fill={i%2?'#d0a54e':'#ba373d'}/><path d={`M${x-9} 52q9 6 18 0`} fill="none" stroke="#fff0bd" strokeWidth="2"/><ellipse cx={x-4} cy="49" rx="2" ry="3" fill="#fff" opacity=".4"/></g>)}
  </svg>
  {Array.from({length:22},(_,i)=><i key={i} className="christmas-snow" style={{'--left':`${(i*47)%100}%`,'--size':`${2+i%4}px`,'--duration':`${14+i%9}s`,'--delay':`-${i*1.7}s`}}/>)}
 </div>
}
