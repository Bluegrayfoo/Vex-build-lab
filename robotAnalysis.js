import {Vector3, Color} from 'three'

// Signed tetrahedra about the origin: volume and first moment of a closed mesh.
export function meshMassProperties(geometry) {
  const p=geometry.attributes.position,index=geometry.index,a=new Vector3(),b=new Vector3(),c=new Vector3(),cross=new Vector3(),moment=new Vector3()
  let volume=0
  for(let i=0;i<(index?.count??p.count);i+=3){
    a.fromBufferAttribute(p,index?index.getX(i):i);b.fromBufferAttribute(p,index?index.getX(i+1):i+1);c.fromBufferAttribute(p,index?index.getX(i+2):i+2)
    const v=a.dot(cross.crossVectors(b,c))/6
    volume+=v;moment.addScaledVector(a,v/4).addScaledVector(b,v/4).addScaledVector(c,v/4)
  }
  return {volume:Math.abs(volume),center:Math.abs(volume)>1e-12?moment.divideScalar(volume):new Vector3()}
}
export function rainbow(value){return new Color().setHSL(Math.max(0,Math.min(1,value))*.75,1,.48).getStyle()}
export function signedMotionColor(mm,range=100){return rainbow((1-Math.max(-1,Math.min(1,mm/range)))/2)}

function reduce(rows,columns){
  const a=rows.map(r=>Float64Array.from(r)),pivots=[];let row=0
  for(let col=0;col<columns&&row<a.length;col++){
    let best=row;for(let i=row+1;i<a.length;i++)if(Math.abs(a[i][col])>Math.abs(a[best][col]))best=i
    if(Math.abs(a[best][col])<1e-9)continue
    ;[a[row],a[best]]=[a[best],a[row]]
    const value=a[row][col];for(let j=col;j<columns;j++)a[row][j]/=value
    for(let i=0;i<a.length;i++)if(i!==row&&Math.abs(a[i][col])>1e-10){const scale=a[i][col];for(let j=col;j<columns;j++)a[i][j]-=scale*a[row][j]}
    pivots.push(col);row++
  }
  return {a,pivots}
}
// Linearized rigid-body constraint Jacobian. Each body's projected nullspace
// tells how many independent twists it can make relative to the reference.
export function mechanismMobility(plan,reference=plan.root){
  const moving=plan.groups.filter(g=>g.id!==reference),offset=new Map(moving.map((g,i)=>[g.id,i*6])),centers=new Map(plan.groups.map(g=>[g.id,g.center||new Vector3()])),n=moving.length*6,rows=[]
  const axes=[new Vector3(1,0,0),new Vector3(0,1,0),new Vector3(0,0,1)]
  const angular=(row,id,axis,gain)=>{const i=offset.get(id);if(i!==undefined)axis.toArray().forEach((v,k)=>{row[i+3+k]+=v*gain})}
  for(const h of plan.hinges){
    const axis=h.axis||axes[2],pivot=h.pivot||new Vector3()
    for(const e of axes){const row=new Float64Array(n);for(const [id,sign]of [[h.a,1],[h.b,-1]]){const i=offset.get(id);if(i===undefined)continue;e.toArray().forEach((v,k)=>{row[i+k]+=v*sign});angular(row,id,pivot.clone().sub(centers.get(id)).cross(e),sign)}rows.push(row)}
    const perp=axis.clone().cross(Math.abs(axis.x)<.9?axes[0]:axes[1]).normalize()
    for(const direction of h.locked?axes:[perp,axis.clone().cross(perp)]){const row=new Float64Array(n);angular(row,h.a,direction,1);angular(row,h.b,direction,-1);rows.push(row)}
  }
  for(const c of plan.couplings||[]){const row=new Float64Array(n);angular(row,c.a,c.axisA,c.rA);angular(row,c.b,c.axisB,c.sign*c.rB);rows.push(row)}
  const {a,pivots}=reduce(rows,n),pivotSet=new Set(pivots),free=Array.from({length:n},(_,i)=>i).filter(i=>!pivotSet.has(i)),freedom=new Map([[reference,0]])
  for(const g of moving){const start=offset.get(g.id),projected=free.map(col=>{const v=new Float64Array(6);for(let j=0;j<6;j++){const i=start+j,pi=pivots.indexOf(i);v[j]=pi>=0?-a[pi][col]:(col===i?1:0)}return v});freedom.set(g.id,reduce(projected,6).pivots.length)}
  return Object.fromEntries([...plan.componentOf].map(([id,group])=>[id,freedom.get(group)??6]))
}
