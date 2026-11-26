import { Euler, Matrix4, Quaternion, Vector3 } from 'three'

export const FIT_TOLERANCE = 0.025 // 1 mm in scene units
export const ghostRadius = item => Math.hypot(...(item.dimensions ?? [1, 1, 1])) * (item.scale ?? .025) / 2
export function ghostInView(position, radius, camera) {
  if (!camera) return true
  return [-1,1].every(x => [-1,1].every(y => [-1,1].every(z => {
    const p = vector(position).add(new Vector3(x,y,z).multiplyScalar(radius)).project(camera)
    return Math.abs(p.x) < .82 && Math.abs(p.y) < .78 && p.z > -1 && p.z < 1
  })))
}

// Stage beside the local work area, not beyond the whole design. Use rendered
// bounds when available; camera visibility breaks ties between clear spaces.
export function floatingGhostPosition(items, ghost, primaryId, gap = .12, view = {}) {
  const r = ghostRadius(ghost)
  const focus = vector(view.target ?? [0,0,0])
  const anchor = items.find(item => item.id === primaryId)
    ?? [...items].sort((a,b) => vector(a.position).distanceTo(focus) - vector(b.position).distanceTo(focus))[0]
  const boxes = items.map(item => view.bounds?.[item.id] ?? {
    min: vector(item.position).addScalar(-ghostRadius(item)).toArray(),
    max: vector(item.position).addScalar(ghostRadius(item)).toArray(),
  })
  const anchorBox = anchor ? boxes[items.indexOf(anchor)] : {min:focus.toArray(),max:focus.toArray()}
  const center = vector(anchorBox.min).add(vector(anchorBox.max)).multiplyScalar(.5)
  const half = vector(anchorBox.max).sub(vector(anchorBox.min)).multiplyScalar(.5)
  const directions = [[1,0,0],[-1,0,0],[0,1,0],[0,0,1],[0,0,-1]].map(vector)
  if (view.camera) {
    const right = new Vector3().setFromMatrixColumn(view.camera.matrixWorld,0)
    const up = new Vector3().setFromMatrixColumn(view.camera.matrixWorld,1)
    directions.unshift(right, right.clone().negate(), up)
  }
  const candidates = []
  for (const multiplier of [1,1.5,2,3,4,6,10,16]) for (const direction of directions) {
    const extent = Math.abs(direction.x)*half.x + Math.abs(direction.y)*half.y + Math.abs(direction.z)*half.z
    const point = center.clone().addScaledVector(direction, extent + (r + gap)*multiplier)
    point.y = Math.max(point.y, r + gap)
    const clear = boxes.every(box => [0,1,2].some(i => point.getComponent(i)+r+gap <= box.min[i] || point.getComponent(i)-r-gap >= box.max[i]))
    if (clear) candidates.push({point, visible:ghostInView(point,r,view.camera), distance:point.distanceTo(center)})
  }
  candidates.sort((a,b) => Number(b.visible)-Number(a.visible) || a.distance-b.distance)
  if (candidates.length) return candidates[0].point.toArray()
  return [center.x, Math.max(r, ...boxes.map(box => box.max[1])) + r + gap, center.z]
}
export const vector = value => value?.isVector3 ? value.clone() : new Vector3(...value)

export function shaftAccessoryPose(socket, end, inward = 0, flip = false) {
  const axis = vector(socket.axis).multiplyScalar(flip ? -1 : 1)
  const contact = vector(end.position).addScaledVector(vector(end.axis), -inward)
  const q = new Quaternion().setFromUnitVectors(axis.normalize(), vector(end.axis).normalize())
  if (socket.up && end.up) {
    const normal = vector(end.axis).normalize()
    const from = vector(socket.up).applyQuaternion(q).projectOnPlane(normal).normalize()
    const to = vector(end.up).projectOnPlane(normal).normalize()
    if (from.lengthSq() && to.lengthSq()) q.premultiply(new Quaternion().setFromAxisAngle(normal, Math.atan2(normal.dot(from.clone().cross(to)), from.dot(to))))
  }
  const face = vector(socket.position).addScaledVector(axis, (socket.span ?? .15875) / 2)
  return { position: contact.sub(face.applyQuaternion(q)).toArray(), rotation: new Euler().setFromQuaternion(q).toArray().slice(0,3) }
}

// Include the seated limit and physical end even when the usable distance is
// not a multiple of the plate pitch. Never round onto an off-shaft position.
export function levelStops(min, max, step = .15875, validRanges = null) {
  if (validRanges) return [...new Set(validRanges.flatMap(range => levelStops(range.minDistance, range.maxDistance, step)))].sort((a,b)=>a-b)
  if (!Number.isFinite(min) || !Number.isFinite(max) || min > max || step <= 0) return []
  const values = [min, max]
  for (let value = Math.ceil(min / step) * step; value <= max; value += step) values.push(value)
  return [...new Set(values.map(value => Math.round(value * 1e7) / 1e7))].sort((a, b) => a - b)
}

export function accessoryLevelRange(end, length, depth, receivers = []) {
  let min = -(length - depth)
  const axis = vector(end.axis).normalize(), origin = vector(end.position)
  for (const hole of receivers) {
    if (Math.abs(vector(hole.axis).dot(axis)) < .995) continue
    const delta = vector(hole.position).sub(origin), along = delta.dot(axis)
    if (delta.addScaledVector(axis, -along).length() > FIT_TOLERANCE) continue
    const half = (hole.span ?? .15875) / 2
    if (along - half >= FIT_TOLERANCE || along + half < -length) continue
    min = Math.max(min, along + half + depth)
  }
  return min > FIT_TOLERANCE ? null : { minDistance: Math.min(0, min), maxDistance: 0 }
}

// An existing receiver can sit BETWEEN other parts. Add-at-end's range is
// deliberately different: it only permits positions beyond the whole stack.
export function mountedLevelRange(end, length, depth, distance, receivers = []) {
  const minDistance = -(length - depth), maxDistance = 0
  if (distance < minDistance - .025 || distance > maxDistance + .025) return null
  let validRanges = [{minDistance,maxDistance}]
  const axis = vector(end.axis).normalize(), origin = vector(end.position)
  for (const hole of receivers) {
    if (Math.abs(vector(hole.axis).dot(axis)) < .995) continue
    const delta = vector(hole.position).sub(origin), along = delta.dot(axis)
    if (delta.addScaledVector(axis, -along).length() > FIT_TOLERANCE) continue
    const half = (hole.span ?? .15875) / 2
    const low = along - half, high = along + half
    // Contact distance is the outer face of the moving receiver. Its occupied
    // span is [distance-depth, distance]. Keep every free destination interval,
    // even if the current imported/snapped pose overlaps a stationary part.
    validRanges = validRanges.flatMap(range => {
      if (high + depth <= range.minDistance || low >= range.maxDistance) return [range]
      const free = []
      if (low >= range.minDistance) free.push({minDistance:range.minDistance,maxDistance:Math.min(low,range.maxDistance)})
      if (high + depth <= range.maxDistance) free.push({minDistance:Math.max(high+depth,range.minDistance),maxDistance:range.maxDistance})
      return free
    })
  }
  return { minDistance, maxDistance, validRanges }
}

export function assemblyOutsideFace(origin, axis, receivers) {
  origin = vector(origin); axis = vector(axis).normalize()
  const intervals = receivers.flatMap(hole => {
    if (Math.abs(vector(hole.axis).dot(axis)) < .995) return []
    const d = vector(hole.position).sub(origin), along = d.dot(axis)
    if (d.addScaledVector(axis, -along).length() > FIT_TOLERANCE) return []
    const half = (hole.span ?? .15875) / 2
    return [[along - half, along + half]]
  }).sort((a,b) => a[0] - b[0])
  let end = 0
  for (const [start, finish] of intervals) if (finish > end && start <= end + .05) end = finish
  return origin.addScaledVector(axis, end)
}
export const instantiateParts = (items, stepId, makeId) => items.filter(Boolean).map(item => ({
  ...item, ghost: false, catalogId: item.catalogId ?? item.id, id: makeId(), stepId: item.stepId ?? stepId,
}))
const frame = (axis, along) => {
  const y = vector(axis).normalize()
  const x = vector(along).projectOnPlane(y).normalize()
  return x.lengthSq() < 1e-8 ? null : new Matrix4().makeBasis(x, y, x.clone().cross(y))
}

// A rigid fit must satisfy every point AND its insertion axis. Never average
// incompatible constraints: that would place every pin partly outside its hole.
function fitDirectedPairs(pairs, tolerance = FIT_TOLERANCE) {
  if (!pairs.length) return null
  const first = pairs[0]
  let q = new Quaternion().setFromUnitVectors(vector(first.source.axis).normalize(), vector(first.target.axis).normalize())
  for (const pair of pairs.slice(1)) {
    const from = frame(first.source.axis, vector(pair.source.position).sub(vector(first.source.position)))
    const to = frame(first.target.axis, vector(pair.target.position).sub(vector(first.target.position)))
    if (from && to) { q = new Quaternion().setFromRotationMatrix(to.multiply(from.invert())); break }
  }
  const position = vector(first.target.position).sub(vector(first.source.position).applyQuaternion(q))
  if (pairs.some(({ source, target }) =>
    vector(source.position).applyQuaternion(q).add(position).distanceTo(vector(target.position)) > tolerance ||
    (source.undirected ? Math.abs(vector(source.axis).normalize().applyQuaternion(q).dot(vector(target.axis).normalize())) : vector(source.axis).normalize().applyQuaternion(q).dot(vector(target.axis).normalize())) < 0.995)) return null
  return { position: position.toArray(), rotation: new Euler().setFromQuaternion(q).toArray().slice(0, 3) }
}

// Receiver axes are lines, not one-way arrows. Try both descriptions of
// that same line and preserve the current orientation whenever it fits.
export function fitPairs(pairs, tolerance = FIT_TOLERANCE) {
  const direct = fitDirectedPairs(pairs, tolerance)
  if (!pairs[0]?.source.undirected) return direct
  const reversed = [{ ...pairs[0], source: { ...pairs[0].source, axis: vector(pairs[0].source.axis).negate() } }, ...pairs.slice(1)]
  const alternative = fitDirectedPairs(reversed, tolerance)
  const angle = pose => new Quaternion().setFromEuler(new Euler(...pose.rotation)).angleTo(new Quaternion())
  return [direct, alternative].filter(Boolean).sort((a,b) => angle(a) - angle(b))[0] ?? null
}

// Keep the selected hole center fixed as the source reference. The socket's
// thickness determines its final center relative to the mating contact plane.
export function connectionPair(moving, contact, matingAxis, flipReceiver = false) {
  const receiver = moving.type === 'hole' || moving.type === 'shaftHole'
  const axis = vector(matingAxis).normalize()
  const sourceAxis = vector(moving.axis)
  // With a fixed male end the shoulder stays fixed. Reverse the receiver's
  // facing rather than moving it behind the pin collar or off the shaft.
  if (receiver && flipReceiver && sourceAxis.dot(axis) >= 0) sourceAxis.negate()
  return {
    source: { position: receiver ? vector(moving.position) : vector(moving.alignmentPosition ?? moving.position), axis: sourceAxis, undirected: receiver && !flipReceiver },
    target: { position: vector(contact).addScaledVector(axis, receiver ? -(moving.span ?? .15875) / 2 : 0), axis },
  }
}

// Find actual catalog holes that match the picked pattern, regardless of click
// order or assembly orientation. Extra holes on the catalog part are allowed.
export function fitPattern(sources, targets, tolerance = FIT_TOLERANCE) {
  if (!targets.length || sources.length < targets.length) return null
  const search = (pairs, used) => {
    if (pairs.length === targets.length) {
      const pose = fitPairs(pairs, tolerance)
      return pose ? { ...pose, sources: pairs.map(pair => pair.source) } : null
    }
    const target = targets[pairs.length]
    for (let i = 0; i < sources.length; i++) {
      if (used.has(i)) continue
      const source = sources[i]
      if (pairs.some(pair => Math.abs(vector(source.position).distanceTo(vector(pair.source.position)) - vector(target.position).distanceTo(vector(pair.target.position))) > tolerance)) continue
      const next = [...pairs, { source, target }]
      if (!fitPairs(next, tolerance)) continue
      const result = search(next, new Set([...used, i]))
      if (result) return result
    }
    return null
  }
  return search([], new Set())
}

export function pointInPose(point, pose) {
  return vector(point).applyEuler(new Euler(...pose.rotation)).add(vector(pose.position))
}

export function reanchorPose(pose, oldAnchor, newAnchor, oldAxis = null, newAxis = null) {
  const q = new Quaternion().setFromEuler(new Euler(...pose.rotation))
  if (oldAxis && newAxis) q.multiply(new Quaternion().setFromUnitVectors(vector(newAxis).normalize(), vector(oldAxis).normalize()))
  return {
    position: pointInPose(oldAnchor, pose).sub(vector(newAnchor).applyQuaternion(q)).toArray(),
    rotation: new Euler().setFromQuaternion(q).toArray().slice(0, 3),
  }
}

// Solve one rigid transform per moving assembly against the unchanged fixed
// assemblies. A later pair must never overwrite an earlier constraint.
export function fitConnectionBatch(items, batches, fixedIds) {
  const owners = new Map(batches.flatMap((batch,index)=>batch.ids.map(id=>[id,index])))
  // Old callers without target IDs describe strictly fixed targets. New
  // batches can form a chain: A stays fixed, B moves to A, then C moves to B.
  if (batches.some(batch => batch.ids.some(id => fixedIds.has(id)) && !batches.every(b=>b.pairs.every(p=>p.targetId)))) return null
  const replacements = [], moved = new Set(), transforms = new Map(), pending = new Set(batches)
  while (pending.size) {
    const batch = [...pending].find(b=>b.pairs.every(p=>!owners.has(p.targetId)||transforms.has(p.targetId)))
    if(!batch)return null
    if (batch.ids.some(id => moved.has(id))) return null
    const pairs = batch.pairs.map(pair=>{
      const transform=transforms.get(pair.targetId)
      if(!transform)return pair
      const q=new Quaternion().setFromEuler(new Euler(...transform.rotation))
      return {...pair,target:{...pair.target,position:pointInPose(pair.target.position,transform),axis:vector(pair.target.axis).applyQuaternion(q)}}
    })
    const pose = fitPairs(pairs)
    if (!pose) return null
    const delta = new Quaternion().setFromEuler(new Euler(...pose.rotation))
    for (const item of items.filter(item => batch.ids.includes(item.id))) {
      moved.add(item.id)
      transforms.set(item.id,pose)
      replacements.push({ ...item, position: pointInPose(item.position, pose).toArray(),
        rotation: new Euler().setFromQuaternion(delta.clone().multiply(new Quaternion().setFromEuler(new Euler(...(item.rotation ?? [0,0,0]))))).toArray().slice(0, 3) })
    }
    pending.delete(batch)
  }
  return replacements
}

export function commitAssemblyPreview(items, preview) {
  const solid = item => ({ ...item, ghost: false })
  const replacements = new Map(preview.replacements.map(item => [item.id, solid(item)]))
  return [...items.map(item => replacements.get(item.id) ?? item), ...preview.additions.map(solid)]
}

// Rank real catalog pairs by fit error before size. This tolerates small legacy
// detector errors without selecting a nearly-equal 1x span over a 2x diagonal.
export function fitBeamCandidates(candidates, targets, tolerance = FIT_TOLERANCE) {
  if (targets.length !== 2) return null
  const distance = vector(targets[0].position).distanceTo(vector(targets[1].position))
  let best = null
  for (const { part, sources } of candidates) {
    for (let i = 0; i < sources.length; i++) for (let j = i + 1; j < sources.length; j++) {
      const spacingError = Math.abs(vector(sources[i].position).distanceTo(vector(sources[j].position)) - distance)
      if (spacingError > tolerance || (best && spacingError > best.error + .00001)) continue
      const pairs = [sources[i], sources[j]].map((source,index) => ({ source, target: targets[index] }))
      const pose = fitPairs(pairs, tolerance)
      if (!pose) continue
      const error = Math.max(...pairs.map(({source,target}) => pointInPose(source.position,pose).distanceTo(vector(target.position))))
      if (!best || error < best.error - .00001) best = { part, pose, error }
    }
  }
  return best
}

// One stable attachment point per hole. Contact depth is geometry used by
// placement, not a second selectable point and never a camera-based choice.
export function receiverPickFrame(point) {
  const axis = vector(point.axis).normalize()
  const position = vector(point.position)
  return {
    axis, position, markerPosition: position.clone(),
    alignmentPosition: position.clone().addScaledVector(axis, (point.span ?? .15875) / 2),
  }
}

// A receiver still has one center snap point. Choose the contact direction
// from the moving assembly's current side, never from the receiver normal's
// arbitrary sign or from the camera. Explicit reversal is a preview option.
export function connectionContact(fixed, moving, movingCenter, reverse = false, receivers = []) {
  const receiver = fixed.type === 'hole' || fixed.type === 'shaftHole'
  const axis = vector(fixed.axis).normalize()
  if (!receiver) return { axis, position: assemblyOutsideFace(fixed.alignmentPosition ?? fixed.position, axis, receivers) }
  const center = vector(fixed.position)
  let offset = vector(moving.position).sub(center).dot(axis)
  if (Math.abs(offset) < 1e-6 && movingCenter) offset = vector(movingCenter).sub(center).dot(axis)
  if (Math.abs(offset) < 1e-6 && ['pin','shaft'].includes(moving.type)) offset = -vector(moving.axis).dot(axis)
  if (offset < 0) axis.negate()
  if (reverse) axis.negate()
  return { axis, position: center.addScaledVector(axis, (fixed.span ?? .15875)/2) }
}

// Explicit preview reversal changes mounting direction around the same hole
// center. The picked attachment point and the underlying part stay unchanged.
export function reverseReceiverMount(target) {
  if (!['hole','shaftHole'].includes(target.type)) return target
  const axis = vector(target.axis).normalize().negate()
  return { ...target, axis: axis.toArray(), alignmentPosition: vector(target.position).addScaledVector(axis, (target.span ?? .15875)/2).toArray() }
}
