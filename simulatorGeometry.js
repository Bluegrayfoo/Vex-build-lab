import { Box3, Vector3 } from 'three'
export const ROOM_FLOOR_TOP = .002
export const FIELD_BASE_Y = ROOM_FLOOR_TOP + .0005
export const WORKSPACE_TO_METERS = .04
// The complete source STEP includes the loading bags outside the perimeter.
// Keep the user's requested complete-layout span, not the bare field's bounds.
export const COMPLETE_LAYOUT_SPAN = 2.9464
export function fieldTransform(scene) {
  scene.updateMatrixWorld(true)
  const root = scene.children[0]
  const normalization = root.scale.x
  if (!(normalization > 0)) throw new Error('Invalid field asset scale')
  const scale = .001 / normalization
  const bounds = new Box3().setFromObject(scene), center = bounds.getCenter(new Vector3())
  return { scale, offset: [-center.x * scale, FIELD_BASE_Y - bounds.min.y * scale, -center.z * scale], size: bounds.getSize(new Vector3()).multiplyScalar(scale).toArray() }
}
export function startingBeanbags(scene) {
  scene.updateMatrixWorld(true)
  const bounds = new Box3().setFromObject(scene), center = bounds.getCenter(new Vector3())
  const scale = COMPLETE_LAYOUT_SPAN / Math.max(bounds.max.x - bounds.min.x, bounds.max.z - bounds.min.z)
  const pieces = new Map()
  scene.traverse(mesh => {
    if (!mesh.isMesh) return
    const name = mesh.material?.name?.toLowerCase() || ''
    const color = name.includes('fabricred') ? 'red' : name.includes('fabricblue') ? 'blue' : name.includes('glossyyellow') ? 'yellow' : null
    if (!color) return
    const box = new Box3().setFromObject(mesh), mid = box.getCenter(new Vector3())
    const key = `${color}:${mid.x.toFixed(2)}:${mid.z.toFixed(2)}`
    if (pieces.has(key)) pieces.get(key).box.union(box)
    else pieces.set(key, { color, box })
  })
  return [...pieces.values()].map(({ color, box }, index) => {
    const mid = box.getCenter(new Vector3()), size = box.getSize(new Vector3())
    return { id: `bag-${index}`, color, position: [(-(mid.z - center.z) * scale) || 0, FIELD_BASE_Y + mid.y * .001 + .002, (mid.x - center.x) * scale], rotation: [0, size.x > size.z ? Math.PI / 2 : 0, 0] }
  })
}
export function meshColliderData(scene, transform = { scale: 1, offset: [0,0,0] }) {
  const vertices = [], indices = []
  scene.updateMatrixWorld(true)
  scene.traverse(mesh => {
    if (!mesh.isMesh) return
    const position = mesh.geometry.attributes.position, index = mesh.geometry.index, start = vertices.length / 3
    for (let i = 0; i < position.count; i++) {
      const v = new Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld).multiplyScalar(transform.scale).add(new Vector3(...transform.offset))
      vertices.push(v.x, v.y, v.z)
    }
    if (index) for (let i = 0; i < index.count; i++) indices.push(start + index.getX(i))
    else for (let i = 0; i < position.count; i++) indices.push(start + i)
  })
  return { vertices, indices }
}

const beanbagHulls = new WeakMap()
export function supportHull(points) {
  const support = new Set()
  for (let x = -2; x <= 2; x++) for (let y = -2; y <= 2; y++) for (let z = -2; z <= 2; z++) {
    if (Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) !== 2) continue
    let best = points[0], score = -Infinity
    for (const p of points) { const value = p.x*x + p.y*y + p.z*z; if (value > score) { best = p; score = value } }
    if (best) support.add(best)
  }
  return Float32Array.from([...support].flatMap(p => p.toArray()))
}
const robotHulls = new WeakMap()
export function robotPartHull(geometry, scale) {
  const cached = robotHulls.get(geometry)
  if (cached?.has(scale)) return cached.get(scale)
  const points = [], position = geometry.attributes.position
  for (let i = 0; i < position.count; i++) points.push(new Vector3().fromBufferAttribute(position, i).multiplyScalar(scale))
  const hull = supportHull(points)
  const scales = cached || new Map()
  scales.set(scale,hull);robotHulls.set(geometry,scales)
  return hull
}
// Measure the tire about its authored shaft axis, not a guessed world axis.
// Its smooth collider is rotation-invariant; tiny CAD facets must not lift the
// whole chassis as they sweep through the ground on every motor tick.
export function measureWheel(geometry, localAxis, localPivot, scale) {
  const axis=localAxis.clone().normalize(), positions=geometry.attributes.position
  let min=Infinity,max=-Infinity,radius=0
  const v=new Vector3()
  for(let i=0;i<positions.count;i++){
    v.fromBufferAttribute(positions,i).sub(localPivot)
    const along=v.dot(axis)
    min=Math.min(min,along);max=Math.max(max,along)
    radius=Math.max(radius,v.addScaledVector(axis,-along).length()*scale)
  }
  const halfWidth=Math.max(.001,(max-min)*scale/2)
  return {radius:Math.max(.002,radius),halfWidth,center:localPivot.clone().addScaledVector(axis,(min+max)/2).multiplyScalar(scale),rounding:Math.min(.001,halfWidth*.2,radius*.05)}
}
export function beanbagHull(scene) {
  if (beanbagHulls.has(scene)) return beanbagHulls.get(scene)
  const points = [], point = new Vector3()
  scene.updateMatrixWorld(true)
  scene.traverse(mesh => {
    if (!mesh.isMesh) return
    const position = mesh.geometry.attributes.position
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld).multiplyScalar(.001)
      points.push(point.clone())
    }
  })
  // A shared convex envelope, rather than rebuilding each CAD vertex cloud for
  // each of the 38 bags. Support points retain the rounded bag's extremities.
  const hull = supportHull(points)
  beanbagHulls.set(scene, hull)
  return hull
}
