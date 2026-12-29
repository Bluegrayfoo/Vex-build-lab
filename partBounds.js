import {Box3,Euler,Matrix4,Vector3} from 'three'

// Keep an oriented box as well as the world AABB. An angled beam's AABB
// contains large empty wedges that must not be treated as solid cable blockers.
export function collectPartBounds(scene, ids = null) {
  scene.updateMatrixWorld(true)
  const result = {}
  scene.traverse(group => {
    const id = group.userData.geometryPartId
    if (!id || (ids && !ids.has(id))) return
    const inverse = group.matrixWorld.clone().invert(), local = new Box3()
    group.traverse(mesh => {
      if (!mesh.isMesh || !mesh.geometry?.attributes.position) return
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox()
      local.union(mesh.geometry.boundingBox.clone().applyMatrix4(new Matrix4().multiplyMatrices(inverse,mesh.matrixWorld)))
    })
    if (local.isEmpty()) return
    const box = local.clone().applyMatrix4(group.matrixWorld)
    result[id] = {min:box.min.toArray(),max:box.max.toArray(),localMin:local.min.toArray(),localMax:local.max.toArray(),matrix:group.matrixWorld.toArray()}
  })
  return result
}

// Selection frames stay in world axes; only their enclosing dimensions change.
export function axisAlignedSelectionBox(localMin,localMax,rotation=[0,0,0],padding=.1){
 const box=new Box3(new Vector3(...localMin),new Vector3(...localMax)).applyMatrix4(new Matrix4().makeRotationFromEuler(new Euler(...rotation,'XYZ'))).expandByScalar(padding)
 return {center:box.getCenter(new Vector3()).toArray(),size:box.getSize(new Vector3()).toArray()}
}
