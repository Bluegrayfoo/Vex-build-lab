import {Box3,Vector3,Matrix4,CurvePath,LineCurve3} from 'three'
export const CABLE_RADIUS=.035
const vector=a=>new Vector3(...a)
export function cableObstacles(bounds){return Object.entries(bounds).map(([id,b])=>{
 const box=new Box3(vector(b.min),vector(b.max)).expandByScalar(CABLE_RADIUS+.025)
 if(!b.matrix||!b.localMin||!b.localMax)return {id,box}
 const matrix=new Matrix4().fromArray(b.matrix),inverse=matrix.clone().invert(),scale=new Vector3().setFromMatrixScale(matrix)
 const localBox=new Box3(vector(b.localMin),vector(b.localMax)).expandByScalar((CABLE_RADIUS+.025)/Math.min(scale.x,scale.y,scale.z))
 return {id,box,localBox,matrix,inverse}
})}
export function segmentHitsBox(a,b,box){
  let lo=0,hi=1
  for(const axis of ['x','y','z']){const d=b[axis]-a[axis];if(Math.abs(d)<1e-10){if(a[axis]<=box.min[axis]||a[axis]>=box.max[axis])return false;continue}
    let x=(box.min[axis]-a[axis])/d,y=(box.max[axis]-a[axis])/d;if(x>y)[x,y]=[y,x];lo=Math.max(lo,x);hi=Math.min(hi,y);if(lo>=hi-1e-8)return false}
  return hi>1e-7&&lo<1-1e-7
}
export const segmentHitsObstacle=(a,b,o)=>segmentHitsBox(a,b,o.box)&&(!o.localBox||segmentHitsBox(a.clone().applyMatrix4(o.inverse),b.clone().applyMatrix4(o.inverse),o.localBox))
const clear=(a,b,obstacles)=>!obstacles.some(o=>segmentHitsObstacle(a,b,o))
const corners=box=>[box.min.x,box.max.x].flatMap(x=>[box.min.y,box.max.y].flatMap(y=>[box.min.z,box.max.z].map(z=>new Vector3(x,y,z))))
const length=points=>points.slice(1).reduce((n,p,i)=>n+p.distanceTo(points[i]),0)
function lead(port,obstacles){
  const own=obstacles.find(o=>o.id===port.itemId),p=port.position.clone().addScaledVector(port.normal,.3)
  if(own){for(let i=0;i<120&&(own.localBox?own.localBox.containsPoint(p.clone().applyMatrix4(own.inverse)):own.box.containsPoint(p));i++)p.addScaledVector(port.normal,.05)}
  return p
}
function findRoute(a,b,obstacles,maxLength){
  if(a.distanceTo(b)>maxLength)return null
  if(clear(a,b,obstacles))return [a,b]
  const total=new Box3();obstacles.forEach(o=>total.union(o.box));total.expandByScalar(.1)
  const outer=corners(total),queue=[{points:[a],cost:0}],visited=new Map()
  for(let attempt=0;queue.length&&attempt<1200;attempt++){
    queue.sort((x,y)=>x.cost+x.points.at(-1).distanceTo(b)-y.cost-y.points.at(-1).distanceTo(b))
    const current=queue.shift(),p=current.points.at(-1)
    if(current.cost+p.distanceTo(b)>maxLength)continue
    if(clear(p,b,obstacles))return [...current.points,b]
    const blocking=obstacles.filter(o=>segmentHitsObstacle(p,b,o)).sort((x,y)=>x.box.distanceToPoint(p)-y.box.distanceToPoint(p)).slice(0,3)
    for(const q of [...blocking.flatMap(o=>o.localBox?corners(o.localBox.clone().expandByScalar(.015)).map(p=>p.applyMatrix4(o.matrix)):corners(o.box.clone().expandByScalar(.015))),...outer]){
      const cost=current.cost+p.distanceTo(q),key=q.toArray().map(n=>n.toFixed(4)).join(',')
      if(cost>= (visited.get(key)??Infinity)||cost+q.distanceTo(b)>maxLength||!clear(p,q,obstacles))continue
      visited.set(key,cost);queue.push({points:[...current.points,q],cost})
    }
  }
  return null
}
// A sampled, outward slack bow is length-solved, then collision checked. No
// spline is allowed to cut across a corner of a part's measured world bounds.
function addSlack(points,target,obstacles){
  const extra=target-length(points);if(extra<1e-5)return points
  const segments=points.slice(1).map((p,i)=>({i,size:p.distanceTo(points[i])})).sort((a,b)=>b.size-a.size)
  for(const {i} of segments){
    const a=points[i],b=points[i+1],axis=b.clone().sub(a).normalize(),u=new Vector3(0,1,0).cross(axis)
    if(u.lengthSq()<.01)u.set(1,0,0).cross(axis);u.normalize();const v=axis.clone().cross(u).normalize()
    for(let direction=0;direction<16;direction++){
      const normal=u.clone().multiplyScalar(Math.cos(direction*Math.PI/8)).addScaledVector(v,Math.sin(direction*Math.PI/8))
      const bow=h=>Array.from({length:65},(_,j)=>{const t=j/64;return a.clone().lerp(b,t).addScaledVector(normal,Math.sin(Math.PI*t)**2*h)})
      let low=0,high=target
      for(let n=0;n<30;n++){const mid=(low+high)/2;if(length(bow(mid))<a.distanceTo(b)+extra)low=mid;else high=mid}
      const curve=bow((low+high)/2)
      if(curve.slice(1).every((p,k)=>clear(curve[k],p,obstacles)))return [...points.slice(0,i),...curve,...points.slice(i+2)]
    }
  }
  return null
}
export function routeCable(connection,bounds={}){
  const {brain,device,length:mm}=connection,obstacles=cableObstacles(bounds),a=lead(brain,obstacles),b=lead(device,obstacles)
  const first=brain.position,last=device.position,target=mm*.025
  if(!clear(first,a,obstacles.filter(o=>o.id!==brain.itemId))||!clear(b,last,obstacles.filter(o=>o.id!==device.itemId)))return {error:'A socket is blocked by another part. Move the part or use a clear socket.'}
  const ends=first.distanceTo(a)+last.distanceTo(b),route=findRoute(a,b,obstacles,target-ends)
  if(!route)return {error:'Cable is too short for a clear route around the assembly. Choose a longer cable or move the parts.'}
  const slack=addSlack(route,target-ends,obstacles)
  if(!slack)return {error:'No clear space for this cable’s slack. Choose another cable length or move the parts.'}
  const points=[first,...slack,last],curve=new CurvePath()
  points.slice(1).forEach((p,i)=>{if(p.distanceTo(points[i])>1e-9)curve.add(new LineCurve3(points[i],p))})
  return {curve,points,lengthMm:length(points)/.025}
}
