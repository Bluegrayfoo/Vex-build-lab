import fs from 'node:fs'
import { parentPort, workerData } from 'node:worker_threads'
import { DoubleSide, Ray, Vector3 } from 'three'
import { MeshBVH } from 'three-mesh-bvh'
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js'

globalThis.window = { setTimeout }

const orderedAxes = dimensions => dimensions.map((value, axis) => ({ value, axis })).sort((a, b) => a.value - b.value).map(entry => entry.axis)
const principalAxes = positions => {
  const mean = new Vector3()
  for (let index = 0; index < positions.count; index += 1) mean.add(new Vector3().fromBufferAttribute(positions, index))
  mean.multiplyScalar(1 / positions.count)
  const matrix = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; const vectors = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]
  for (let index = 0; index < positions.count; index += 1) {
    const value = [positions.getX(index) - mean.x, positions.getY(index) - mean.y, positions.getZ(index) - mean.z]
    for (let row = 0; row < 3; row += 1) for (let column = row; column < 3; column += 1) matrix[row][column] += value[row] * value[column]
  }
  matrix[1][0] = matrix[0][1]; matrix[2][0] = matrix[0][2]; matrix[2][1] = matrix[1][2]
  for (let pass = 0; pass < 18; pass += 1) {
    let p = 0; let q = 1
    if (Math.abs(matrix[0][2]) > Math.abs(matrix[p][q])) { p = 0; q = 2 }
    if (Math.abs(matrix[1][2]) > Math.abs(matrix[p][q])) { p = 1; q = 2 }
    if (Math.abs(matrix[p][q]) < 1e-8) break
    const angle = .5 * Math.atan2(2 * matrix[p][q], matrix[q][q] - matrix[p][p]); const cosine = Math.cos(angle); const sine = Math.sin(angle)
    for (let index = 0; index < 3; index += 1) { const a = matrix[index][p]; const b = matrix[index][q]; matrix[index][p] = cosine * a - sine * b; matrix[index][q] = sine * a + cosine * b }
    for (let index = 0; index < 3; index += 1) {
      const a = matrix[p][index]; const b = matrix[q][index]; matrix[p][index] = cosine * a - sine * b; matrix[q][index] = sine * a + cosine * b
      const va = vectors[index][p]; const vb = vectors[index][q]; vectors[index][p] = cosine * va - sine * vb; vectors[index][q] = sine * va + cosine * vb
    }
  }
  return [0, 1, 2].map(index => ({ value: matrix[index][index], vector: new Vector3(vectors[0][index], vectors[1][index], vectors[2][index]).normalize() })).sort((a, b) => a.value - b.value).map(entry => entry.vector)
}
const normalizeGeometry = (geometry, name, model) => {
  const clone = geometry.clone(); const positions = clone.attributes.position
  const electronic = /sensor|robot brain|robot battery|touch led|bumper switch|smart motor|gyro/i.test(name)
  const connectorNumber = Number(model.match(/connecters-v2-arranged-(\d+)\.stl/)?.[1] ?? 0)
  const cornerConnector = connectorNumber > 0
  const authoredFlat = /^(2×2 Beam|3×3 Plate|4×4 Plate|3×5 Right Angle Beam|2×3 Right Angle Beam)$/.test(name)
  if (electronic || /\bplastic sheet$/i.test(name) || (model.includes('/official-iq-') && /^\d+[×x]\d+\s+(Beam|Plate|Smooth Panel)$/i.test(name))) {
    clone.computeBoundingBox(); const size = new Vector3(); clone.boundingBox.getSize(size); const [shortAxis, middleAxis, longAxis] = orderedAxes(size.toArray())
    for (let index = 0; index < positions.count; index += 1) { const point = new Vector3().fromBufferAttribute(positions, index); positions.setXYZ(index, point.getComponent(longAxis), point.getComponent(shortAxis), point.getComponent(middleAxis) * (/plastic sheet/i.test(name) && ((longAxis-shortAxis)*(shortAxis-middleAxis)*(longAxis-middleAxis)>0) ? -1 : 1)) }
  } else if (cornerConnector) {
    const yaw = new Set([1, 2, 3, 5, 6, 7, 10, 11, 15, 16]).has(connectorNumber) ? -Math.PI / 4 : 0; const cosine = Math.cos(yaw); const sine = Math.sin(yaw)
    for (let index = 0; index < positions.count; index += 1) { const x = positions.getX(index); const y = positions.getY(index); const z = positions.getZ(index); positions.setXYZ(index, x * cosine - y * sine, z, -(x * sine + y * cosine)) }
  } else if (authoredFlat) {
    for (let index = 0; index < positions.count; index += 1) { const x = positions.getX(index); const y = positions.getY(index); const z = positions.getZ(index); positions.setXYZ(index, x, z, -y) }
  } else {
    const [short, middle, long] = principalAxes(positions); if (long.clone().cross(middle).dot(short) < 0) short.negate(); const upright = /connector pin|idler pin|capped connector pin/i.test(name) || (/shaft/i.test(name) && !/shaft spacer|shaft collar/i.test(name))
    for (let index = 0; index < positions.count; index += 1) { const point = new Vector3().fromBufferAttribute(positions, index); if (upright) positions.setXYZ(index, point.dot(middle), point.dot(long), point.dot(short)); else positions.setXYZ(index, point.dot(long), point.dot(short), point.dot(middle)) }
  }
  positions.needsUpdate = true; clone.center(); clone.computeVertexNormals(); clone.computeBoundingBox(); clone.computeBoundingSphere(); return clone
}

// Detect repeated local VEX connection profiles directly from triangle
// topology. A true cylindrical wall makes all of its radial face normals
// converge on one center; decorative arcs and exterior fillets do not.
const detectLocalSignatures = geometry => {
  const positions = geometry.getAttribute('position')
  const results = []
  const profiles = [
    { type: 'hole', radii: Array.from({ length: /plastic sheet/i.test(workerData.partName) ? 21 : 15 }, (_, index) => 1.6 + index * .1), direction: 1, minimumAngles: 6, minimumSpan: /plastic sheet/i.test(workerData.partName) ? .2 : 2.2 },
    { type: 'shaftHole', radii: [1.5, 1.55, 1.6, 1.65, 1.7, 1.75], direction: 1, minimumAngles: 4, maximumAngles: 4, minimumSpan: 2.2 },
    // Split connector pins still have a common cylindrical envelope. Their
    // separated prong surfaces converge inward on the same axis, but leave
    // missing angular sectors where the compression slots are located.
    { type: 'pin', radii: [2.2, 2.3, 2.4, 2.5, 2.6], direction: -1, minimumAngles: 3, maximumAngles: 7, minimumSpan: 4.2 },
  ]
  for (let axisIndex = 0; axisIndex < 3; axisIndex += 1) {
    const planar = [0, 1, 2].filter(index => index !== axisIndex)
    for (const profile of profiles) {
      if (profile.type === 'pin' && !/connector|traction link|standoff/i.test(workerData.partName)) continue
      const bins = new Map()
      for (let index = 0; index < positions.count; index += 3) {
        const vertices = [0, 1, 2].map(offset => new Vector3().fromBufferAttribute(positions, index + offset))
        const normal = vertices[1].clone().sub(vertices[0]).cross(vertices[2].clone().sub(vertices[0])).normalize()
        if (Math.abs(normal.getComponent(axisIndex)) > .18) continue
        const radial = normal.clone().setComponent(axisIndex, 0)
        if (radial.lengthSq() < .72) continue
        radial.normalize()
        const triangleCenter = vertices[0].clone().add(vertices[1]).add(vertices[2]).multiplyScalar(1 / 3)
        for (const radius of profile.radii) {
          const center = triangleCenter.clone().addScaledVector(radial, profile.direction * radius)
          const key = planar.map(component => Math.round(center.getComponent(component) / .35)).join(':')
          const bin = bins.get(key) ?? { centers: new Vector3(), count: 0, angles: new Set(), axialMin: Infinity, axialMax: -Infinity }
          bin.centers.add(center); bin.count += 1
          const angle = Math.atan2(radial.getComponent(planar[1]), radial.getComponent(planar[0]))
          bin.angles.add(Math.round((angle + Math.PI) * 12 / (Math.PI * 2)) % 12)
          vertices.forEach(vertex => { bin.axialMin = Math.min(bin.axialMin, vertex.getComponent(axisIndex)); bin.axialMax = Math.max(bin.axialMax, vertex.getComponent(axisIndex)) })
          bins.set(key, bin)
        }
      }
      for (const bin of bins.values()) {
        const span = bin.axialMax - bin.axialMin
        if (bin.count < 8 || bin.angles.size < profile.minimumAngles || (profile.maximumAngles && bin.angles.size > profile.maximumAngles) || span < profile.minimumSpan || span > 32) continue
        if (profile.type === 'shaftHole') {
          const angles = [...bin.angles]
          const opposing = angles.filter(angle => angles.includes((angle + 6) % 12)).length / 2
          if (opposing < 2) continue
        }
        const local = bin.centers.multiplyScalar(1 / bin.count)
        local.setComponent(axisIndex, (bin.axialMin + bin.axialMax) / 2)
        const axis = new Vector3().setComponent(axisIndex, 1)
        if (!results.some(point => point.type === profile.type && point.position.distanceTo(local) < 1.5 && Math.abs(point.axis.dot(axis)) > .98)) results.push({ position: local, axis, type: profile.type, depth: span })
      }
    }
  }
  return results
}

const detectSquareHoles = geometry => {
  const positions = geometry.getAttribute('position')
  const results = []
  for (let axisIndex = 0; axisIndex < 3; axisIndex += 1) {
    const planar = [0, 1, 2].filter(index => index !== axisIndex)
    const planes = new Map()
    for (let index = 0; index < positions.count; index += 3) {
      const vertices = [0, 1, 2].map(offset => new Vector3().fromBufferAttribute(positions, index + offset))
      const normal = vertices[1].clone().sub(vertices[0]).cross(vertices[2].clone().sub(vertices[0])).normalize()
      if (Math.abs(normal.getComponent(axisIndex)) > .12) continue
      normal.setComponent(axisIndex, 0).normalize()
      if (normal.getComponent(planar[0]) < 0 || (Math.abs(normal.getComponent(planar[0])) < 1e-5 && normal.getComponent(planar[1]) < 0)) normal.negate()
      const center = vertices[0].clone().add(vertices[1]).add(vertices[2]).multiplyScalar(1 / 3)
      const angle = Math.atan2(normal.getComponent(planar[1]), normal.getComponent(planar[0]))
      const projection = center.dot(normal)
      const key = `${Math.round(angle / .035)}:${Math.round(projection / .08)}`
      const plane = planes.get(key) ?? { normal: new Vector3(), projection: 0, count: 0, axialMin: Infinity, axialMax: -Infinity }
      plane.normal.add(normal); plane.projection += projection; plane.count += 1
      vertices.forEach(vertex => { plane.axialMin = Math.min(plane.axialMin, vertex.getComponent(axisIndex)); plane.axialMax = Math.max(plane.axialMax, vertex.getComponent(axisIndex)) })
      planes.set(key, plane)
    }
    const walls = [...planes.values()].filter(plane => plane.count >= 2).map(plane => ({ ...plane, normal: plane.normal.normalize(), projection: plane.projection / plane.count }))
    const pairs = []
    const orientationGroups = new Map()
    walls.forEach(wall => {
      const angle = Math.round(Math.atan2(wall.normal.getComponent(planar[1]), wall.normal.getComponent(planar[0])) / .07)
      orientationGroups.set(angle, [...(orientationGroups.get(angle) ?? []), wall])
    })
    for (const group of orientationGroups.values()) {
      group.sort((a, b) => a.projection - b.projection)
      for (let first = 0; first < group.length; first += 1) for (let second = first + 1; second < group.length; second += 1) {
        const a = group[first], b = group[second]
        const separation = b.projection - a.projection
        if (separation > 3.55) break
        if (separation < 3.0 || Math.abs(a.normal.dot(b.normal)) < .98) continue
        const axialMin = Math.max(a.axialMin, b.axialMin), axialMax = Math.min(a.axialMax, b.axialMax)
        if (axialMax - axialMin < 2.2) continue
        pairs.push({ normal: a.normal, projection: (a.projection + b.projection) / 2, axialMin, axialMax })
      }
    }
    for (let first = 0; first < pairs.length; first += 1) for (let second = first + 1; second < pairs.length; second += 1) {
      const a = pairs[first], b = pairs[second]
      if (Math.abs(a.normal.dot(b.normal)) > .12) continue
      const ax = a.normal.getComponent(planar[0]), ay = a.normal.getComponent(planar[1])
      const bx = b.normal.getComponent(planar[0]), by = b.normal.getComponent(planar[1])
      const determinant = ax * by - ay * bx
      if (Math.abs(determinant) < .8) continue
      const local = new Vector3()
      local.setComponent(planar[0], (a.projection * by - ay * b.projection) / determinant)
      local.setComponent(planar[1], (ax * b.projection - a.projection * bx) / determinant)
      const axialMin = Math.max(a.axialMin, b.axialMin), axialMax = Math.min(a.axialMax, b.axialMax)
      if (axialMax - axialMin < 2.2 || axialMax - axialMin > 32) continue
      local.setComponent(axisIndex, (axialMin + axialMax) / 2)
      const axis = new Vector3().setComponent(axisIndex, 1)
      if (!results.some(point => point.position.distanceTo(local) < 1.2 && Math.abs(point.axis.dot(axis)) > .98)) results.push({ position: local, axis, type: 'shaftHole', depth: axialMax - axialMin })
    }
  }
  return results
}

const validateLocalSignatures = (geometry, points) => {
  const boundsTree = new MeshBVH(geometry, { indirect: true })
  const inside = point => {
    const ray = new Ray(point, new Vector3(.913, .371, .167).normalize())
    const distances = boundsTree.raycast(ray, DoubleSide).map(hit => hit.distance).filter(distance => distance > 1e-4).sort((a, b) => a - b)
      .filter((distance, index, values) => index === 0 || Math.abs(distance - values[index - 1]) > 1e-3)
    return distances.length % 2 === 1
  }
  return points.filter(point => {
    const axis = point.axis.clone().normalize()
    const first = Math.abs(axis.x) < .8 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0)
    first.addScaledVector(axis, -first.dot(axis)).normalize()
    const second = axis.clone().cross(first).normalize()
    const receiver = point.type === 'hole' || point.type === 'shaftHole'
    if (receiver) {
      // Read the bore profile, including rotated square holes. A fixed square
      // sampling ring rejects a real shaft socket when its flats are at 45°.
      const rays = Array.from({ length: 32 }, (_, index) => {
        const angle = index * Math.PI * 2 / 32
        const direction = first.clone().multiplyScalar(Math.cos(angle)).addScaledVector(second, Math.sin(angle))
        const hit = boundsTree.raycastFirst(new Ray(point.position, direction), DoubleSide)
        return { direction, distance: hit?.distance ?? Infinity, normal: hit?.face?.normal }
      })
      const distances = rays.map(ray => ray.distance)
      const minimum = Math.min(...distances), maximum = Math.max(...distances)
      const square = minimum > 1.4 && minimum < 1.8 && maximum / minimum > 1.25 && maximum / minimum < 1.5
        && distances.every((distance, index) => Math.abs(distance - distances[(index + 8) % 32]) < .15)
      if (point.type === 'shaftHole') {
        if (!square || inside(point.position)) return false
        const wall = rays[distances.indexOf(minimum)]
        point.up = wall.normal?.clone().projectOnPlane(axis).normalize() ?? wall.direction
        const half = Math.min(point.depth * .35, 5)
        return !inside(point.position.clone().addScaledVector(axis, half)) && !inside(point.position.clone().addScaledVector(axis, -half))
      }
      if (square) return false
    }
    const radius = point.type === 'hole' ? (/plastic sheet/i.test(workerData.partName) ? 3.8 : 2.7) : point.type === 'pin' ? 1.75 : 1.9
    let solidRing = 0
    for (let index = 0; index < 32; index += 1) {
      const angle = index * Math.PI * 2 / 32
      const cosine = Math.cos(angle), sine = Math.sin(angle)
      // Sample just outside the actual square perimeter. A circular ring cuts
      // through the open corners of a square shaft hole and falsely rejects it.
      const squareScale = point.type === 'shaftHole' ? radius / Math.max(Math.abs(cosine), Math.abs(sine)) : radius
      const sample = point.position.clone().addScaledVector(first, cosine * squareScale).addScaledVector(second, sine * squareScale)
      if (inside(sample)) solidRing += 1
    }
    if (receiver) {
      if (inside(point.position) || solidRing < 30) return false
      const half = Math.min(point.depth * .35, 5)
      return !inside(point.position.clone().addScaledVector(axis, half)) && !inside(point.position.clone().addScaledVector(axis, -half))
    }
    // Split pins have a void along their compression slot, so their center is
    // not required to be solid. Their prongs must nevertheless occupy a clear
    // majority of the inner cylindrical envelope.
    return solidRing >= 16
  })
}

try {
  const bytes = fs.readFileSync(workerData.file)
  const rawGeometry = new STLLoader().parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))
  const geometry = normalizeGeometry(rawGeometry, workerData.partName, workerData.file)
  const started = Date.now()
  const localPoints = detectLocalSignatures(geometry)
  const validatedLocal = validateLocalSignatures(geometry, localPoints)
  if (/gear|sprocket|wheel|hub|pulley|shaft (?:collar|spacer|bushing)|dial/i.test(workerData.partName)
      && !validatedLocal.some(point => point.type === 'shaftHole')) {
    const size = new Vector3(); geometry.boundingBox.getSize(size)
    validatedLocal.push(...validateLocalSignatures(geometry, [{
      position: new Vector3(), axis: new Vector3(0, 1, 0), type: 'shaftHole', depth: size.y,
    }]))
  }
  // Repeated beam ribs generate thousands of speculative square-wall pairs.
  // A shaft-specific fallback is only needed when the local detector has not
  // already found a square receiver; ordinary plates have round bores.
  const needsSquare = /gear|sprocket|wheel|hub|pulley|shaft (?:collar|spacer|bushing)|dial|center lock/i.test(workerData.partName)
    && !validatedLocal.some(point => point.type === 'shaftHole')
  const squarePoints = needsSquare ? detectSquareHoles(geometry) : []
  const signaturePoints = [...validatedLocal, ...validateLocalSignatures(geometry, squarePoints)]
  let points = []
  for (const point of signaturePoints) {
    const duplicate = points.some(existing => existing.type === point.type && new Vector3(...existing.position).distanceTo(point.position) < .9 && Math.abs(new Vector3(...existing.axis).dot(point.axis)) > .98)
    if (!duplicate) points.push({ position: point.position.toArray(), axis: point.axis.toArray(), up: point.up?.toArray() ?? null, type: point.type, depth: point.depth })
  }
  // The legacy square matcher is retained only as a fallback for genuine
  // shaft-receiver parts. On ordinary beams its paired-plane heuristic sees
  // reinforcement ribs as imaginary square openings.
  if (workerData.expected?.reason?.includes('hole grid') || workerData.expected?.reason?.includes('hole beam')) points = points.filter(point => point.type !== 'shaftHole' && point.type !== 'pin')
  // Slots inside a split pin are part of the male connector mechanism, not
  // receiving holes. Male-only parts expose their tips elsewhere and must not
  // publish their internal compression voids as receiver snap points.
  if (workerData.expected?.reason === 'male connector' || workerData.expected?.reason === 'male shaft') points = points.filter(point => point.type === 'pin')
  const linearGrid = workerData.partName.match(/^1[×x](\d+) (?:Center Lock )?.*Beam$/i)
  if (linearGrid && points.length > Number(linearGrid[1])) {
    const count = Number(linearGrid[1])
    const spreads = [0, 1, 2].map(axis => Math.max(...points.map(point => point.position[axis])) - Math.min(...points.map(point => point.position[axis])))
    const lineAxis = spreads.indexOf(Math.max(...spreads))
    const minimum = Math.min(...points.map(point => point.position[lineAxis])); const maximum = Math.max(...points.map(point => point.position[lineAxis]))
    const chosen = []
    for (let index = 0; index < count; index += 1) {
      const target = count === 1 ? (minimum + maximum) / 2 : minimum + (maximum - minimum) * index / (count - 1)
      const available = points.filter(point => !chosen.includes(point))
      available.sort((a, b) => {
        const score = point => Math.abs(point.position[lineAxis] - target) + Math.hypot(...point.position.filter((_, axis) => axis !== lineAxis)) * .35
        return score(a) - score(b)
      })
      if (available[0]) chosen.push(available[0])
    }
    points = chosen
  }
  const duplicate = points.some((point, index) => points.slice(index + 1).some(other => new Vector3(...point.position).distanceTo(new Vector3(...other.position)) < .75 && point.type !== other.type))
  const expected = workerData.expected
  const grid = workerData.partName.match(/^(\d+)[×x](\d+) (?:Beam|Plate)$/i)
  if (grid && workerData.file.includes('/official-iq-')) {
    // The imported grid is authored on a 12.7 mm pitch, with staggered holes
    // on the half-pitch. Facet binning can bias a bore estimate by >0.5 mm.
    for (const point of points) if (point.type === 'hole' && Math.abs(point.axis[1]) > .995) {
      for (const component of [0, 2]) {
        const exact = Math.round(point.position[component] / 6.35) * 6.35
        if (Math.abs(exact - point.position[component]) < .8) point.position[component] = exact
      }
    }
  }
  const maxPoints = grid ? Number(grid[1]) * Number(grid[2]) + (Number(grid[1]) - 1) * (Number(grid[2]) - 1) : 160
  const topologyMismatch = points.length > maxPoints
  const ambiguityReason = duplicate
    ? 'Conflicting hole classifications'
    : topologyMismatch
        ? `Implausible local-feature count: ${points.length}`
        : null
  parentPort.postMessage({ points, ambiguous: duplicate || topologyMismatch, ambiguityReason, expected, elapsedMs: Date.now() - started, diagnostics: { local: localPoints.length, square: squarePoints.length, validated: signaturePoints.length } })
} catch (error) {
  parentPort.postMessage({ error: error.stack ?? error.message })
}
