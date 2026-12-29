import { Euler, Matrix4, Quaternion, Vector3 } from 'three'

// Each copy gets its own memberships; never link new parts to source groups.
export function remapGroups(groups, idMap) {
  return groups
    .map(group => [...new Set(group.filter(id => idMap.has(id)).map(id => idMap.get(id)))])
    .filter(group => group.length > 1)
}

// Reflect a group's center and its reference frame, then apply ONE proper rigid
// transform to every member. Never reflect member offsets/orientations separately.
export function mirrorAssemblyPoses(items, groups, origin, axis, localAxis = axis) {
  const centerOfPlane = new Vector3(...origin), normal = new Vector3(...axis).normalize()
  const reflection = new Matrix4().set(
    1 - 2 * normal.x ** 2, -2 * normal.x * normal.y, -2 * normal.x * normal.z, 0,
    -2 * normal.y * normal.x, 1 - 2 * normal.y ** 2, -2 * normal.y * normal.z, 0,
    -2 * normal.z * normal.x, -2 * normal.z * normal.y, 1 - 2 * normal.z ** 2, 0,
    0, 0, 0, 1,
  )
  const localNormal = new Vector3(...localAxis).normalize()
  const localReflection = new Matrix4().set(
    1 - 2 * localNormal.x ** 2, -2 * localNormal.x * localNormal.y, -2 * localNormal.x * localNormal.z, 0,
    -2 * localNormal.y * localNormal.x, 1 - 2 * localNormal.y ** 2, -2 * localNormal.y * localNormal.z, 0,
    -2 * localNormal.z * localNormal.x, -2 * localNormal.z * localNormal.y, 1 - 2 * localNormal.z ** 2, 0,
    0, 0, 0, 1,
  )
  const remaining = new Set(items.map(item => item.id)), poses = new Map()
  for (const seed of [...items].sort((a, b) => a.id.localeCompare(b.id))) {
    if (!remaining.has(seed.id)) continue
    const membership = new Set([seed.id])
    let expanded = true
    while (expanded) { expanded = false; for (const group of groups) if (group.some(id => membership.has(id))) for (const id of group) if (!membership.has(id)) { membership.add(id); expanded = true } }
    const members = items.filter(item => membership.has(item.id) && remaining.has(item.id))
    const center = members.reduce((sum, item) => sum.add(new Vector3(...item.position)), new Vector3()).divideScalar(members.length)
    const mirroredCenter = center.clone().sub(centerOfPlane).applyMatrix4(reflection).add(centerOfPlane)
    const reference = new Matrix4().makeRotationFromEuler(new Euler(...(seed.rotation || [0, 0, 0]), 'XYZ'))
    const mirroredReference = reflection.clone().multiply(reference).multiply(localReflection)
    const delta = new Quaternion().setFromRotationMatrix(mirroredReference).multiply(new Quaternion().setFromRotationMatrix(reference).invert()).normalize()
    for (const item of members) {
      const position = new Vector3(...item.position).sub(center).applyQuaternion(delta).add(mirroredCenter).toArray()
      const orientation = delta.clone().multiply(new Quaternion().setFromEuler(new Euler(...(item.rotation || [0, 0, 0]), 'XYZ')))
      const rotation = new Euler().setFromQuaternion(orientation, 'XYZ').toArray().slice(0, 3)
      poses.set(item.id, { position, rotation })
      remaining.delete(item.id)
    }
  }
  return poses
}
// One translation preserves every connection and relative part pose.
export function dropAssemblyToPlane(items, bounds) {
  if (!items.length || items.some(item => !Number.isFinite(bounds[item.id]?.min?.[1]))) return null
  const bottom = Math.min(...items.map(item => bounds[item.id].min[1]))
  return items.map(item => ({...item, position: [item.position[0], item.position[1] - bottom, item.position[2]]}))
}
