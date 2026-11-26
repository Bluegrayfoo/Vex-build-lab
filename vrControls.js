import {Box3,BufferGeometry,Float32BufferAttribute,Line,LineBasicMaterial,Mesh,MeshBasicMaterial,Raycaster,SphereGeometry,Vector3} from 'three'

// Only controls accept a distance pointer. Parts still require a physical grip.
export function pointedControl(root,ray,grip){
 if(!root?.visible)return null
 root.updateWorldMatrix(true,true)
 const tip=grip.localToWorld(new Vector3(0,0,-.07))
 let result=null,distance=.065
 root.traverse(o=>{if(!o.userData.action)return;let visible=true;for(let p=o;p;p=p.parent)if(!p.visible)visible=false;if(!visible)return;const d=new Box3().setFromObject(o).distanceToPoint(tip);if(d<distance){distance=d;result={target:o,point:tip.clone()}}})
 if(result)return result
 const caster=new Raycaster(ray.getWorldPosition(new Vector3()),new Vector3(0,0,-1).transformDirection(ray.matrixWorld),0,3)
 for(const hit of caster.intersectObject(root,true)){let o=hit.object;while(o&&!o.userData.action)o=o.parent;if(o){let visible=true;for(let p=o;p;p=p.parent)if(!p.visible)visible=false;if(visible)return {target:o,point:hit.point}}}
 return null
}
export function controlPointer(scene){
 const geometry=new BufferGeometry();geometry.setAttribute('position',new Float32BufferAttribute(new Float32Array(6),3))
 const line=new Line(geometry,new LineBasicMaterial({color:'#e7e1d2',transparent:true,opacity:.45,depthTest:false}))
 const dot=new Mesh(new SphereGeometry(.004,12,8),new MeshBasicMaterial({color:'#ff705b',depthTest:false}))
 line.renderOrder=dot.renderOrder=100;line.visible=dot.visible=false;scene.add(line,dot)
 return {update(hit,ray){line.visible=dot.visible=Boolean(hit);if(!hit)return;const start=ray.getWorldPosition(new Vector3()),a=geometry.attributes.position;a.setXYZ(0,...start);a.setXYZ(1,...hit.point);a.needsUpdate=true;geometry.computeBoundingSphere();dot.position.copy(hit.point)},dispose(){scene.remove(line,dot);geometry.dispose();line.material.dispose();dot.geometry.dispose();dot.material.dispose()}}
}
