import goals from './generated/levelUpGoals.json' with {type:'json'}
export const loadZone=color=>color==='blue'?[-.70,.11,-1.12]:[.70,.11,1.12]
// Drop above bags already in the zone, including reserved landing positions
// for other bags in flight. Gravity settles the new bag onto the stack.
export function loadDropTarget(color,occupants=[]){
 const target=loadZone(color)
 for(const p of occupants)if(Math.abs(p.x-target[0])<.12&&Math.abs(p.z-target[2])<.12)target[1]=Math.max(target[1],p.y+.08)
 return target
}
export const outsideBag=bag=>Math.abs(bag.position[2])>1.27
export function loadArc(from,to,t){return from.map((v,i)=>v+(to[i]-v)*t+(i===1?Math.sin(Math.PI*t)*.48:0))}
const cross=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])
export function inTriangle(p,t){const c=t.map((a,i)=>cross(a,t[(i+1)%3],p));return c.every(v=>v>=-1e-6)||c.every(v=>v<=1e-6)}
export function goalAt(point,color){
 const p=[point.x,point.z]
 const goal=goals.filter(g=>(g.color==='any'||color==='yellow'||g.color===color)&&Math.abs(point.y-g.height)<.009&&g.triangles.some(t=>inTriangle(p,t))).sort((a,b)=>b.points-a.points)[0]
 return goal?{id:goal.id,points:goal.points,goalColor:goal.color}:null
}
export function floorGoal(position,color,half=[.052,.04]){
 // Interior CAD border: matching color at the opposite end from its loader.
 const red=position.z<0
 if(color!=='yellow'&&color!==(red?'red':'blue'))return null
 const x=red?position.x:-position.x,z=Math.abs(position.z)
 return x-half[0]>=-.45&&x+half[0]<=.43&&z-half[1]>=1.066&&z+half[1]<=1.211&&position.y<.08?{id:red?'red-floor':'blue-floor',points:1,goalColor:red?"red":"blue"}:null
}
export function scoreChanges(previous,next){return [...new Set([...Object.keys(previous),...Object.keys(next)])].flatMap(id=>{const difference=(next[id]?.points||0)-(previous[id]?.points||0);return difference?[{id,points:difference,...(next[id]||previous[id]),delta:difference}]:[]})}
