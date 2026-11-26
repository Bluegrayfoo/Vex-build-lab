import { Canvas, useLoader } from '@react-three/fiber'
import { Bounds, Edges, Grid, Html, OrbitControls } from '@react-three/drei'
import { useMemo, useState } from 'react'
import { DoubleSide, Euler, Quaternion, Vector3 } from 'three'
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js'
import parts from './partsCatalog'
import { normalizePartGeometry } from './Builder3D.jsx'
import { newId } from './browserCompat'
import './SnapPointEditor.css'

const STORAGE_KEY = 'vex-snap-point-editor-v1'
const MM = .025
const readSaved = () => { try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') } catch { return {} } }

const inferFeatureCenter = (geometry, surfacePoint, surfaceNormal, kind, axisName, scale) => {
  const axisIndex = axisName === 'x' ? 0 : axisName === 'y' ? 1 : 2
  const axis = new Vector3().setComponent(axisIndex, 1)
  const radialNormal = surfaceNormal.clone().addScaledVector(axis, -surfaceNormal.dot(axis))
  if (radialNormal.lengthSq() < .12) return surfacePoint.multiplyScalar(scale)
  radialNormal.normalize()
  // Actual VEX IQ receiver dimensions in the unscaled STL coordinate system.
  const radius = kind === 'shaftHole' ? 1.615 : kind === 'pin' ? 2.4 : 2.1
  const direction = kind === 'pin' ? -1 : 1
  const seed = surfacePoint.clone().addScaledVector(radialNormal, direction * radius)
  const positions = geometry.getAttribute('position')
  const centers = []
  let axialMin = Infinity
  let axialMax = -Infinity
  for (let index = 0; index < positions.count; index += 3) {
    const a = new Vector3().fromBufferAttribute(positions, index)
    const b = new Vector3().fromBufferAttribute(positions, index + 1)
    const c = new Vector3().fromBufferAttribute(positions, index + 2)
    const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize()
    const radial = normal.clone().addScaledVector(axis, -normal.dot(axis))
    if (radial.lengthSq() < .55) continue
    radial.normalize()
    const triangleCenter = a.clone().add(b).add(c).multiplyScalar(1 / 3)
    const candidate = triangleCenter.clone().addScaledVector(radial, direction * radius)
    const planarDistance = candidate.clone().sub(seed).addScaledVector(axis, -candidate.clone().sub(seed).dot(axis)).length()
    if (planarDistance > (kind === 'shaftHole' ? 1.25 : 1.45)) continue
    if (Math.abs(candidate.getComponent(axisIndex) - surfacePoint.getComponent(axisIndex)) > 18) continue
    centers.push(candidate)
    axialMin = Math.min(axialMin, a.getComponent(axisIndex), b.getComponent(axisIndex), c.getComponent(axisIndex))
    axialMax = Math.max(axialMax, a.getComponent(axisIndex), b.getComponent(axisIndex), c.getComponent(axisIndex))
  }
  if (!centers.length) return seed.multiplyScalar(scale)
  const center = centers.reduce((sum, value) => sum.add(value), new Vector3()).multiplyScalar(1 / centers.length)
  // Surface clicks at either end of the same feature now resolve to its middle.
  if (Number.isFinite(axialMin) && axialMax - axialMin <= 30) center.setComponent(axisIndex, (axialMin + axialMax) / 2)
  return center.multiplyScalar(scale)
}

const inferOpeningCenter = (geometry, approximatePoint, kind, axisName, scale) => {
  const axisIndex = axisName === 'x' ? 0 : axisName === 'y' ? 1 : 2
  const axis = new Vector3().setComponent(axisIndex, 1)
  const radius = kind === 'shaftHole' ? 1.615 : 2.1
  const approximate = approximatePoint.clone().divideScalar(scale)
  const positions = geometry.getAttribute('position')
  const candidates = []
  for (let index = 0; index < positions.count; index += 3) {
    const a = new Vector3().fromBufferAttribute(positions, index)
    const b = new Vector3().fromBufferAttribute(positions, index + 1)
    const c = new Vector3().fromBufferAttribute(positions, index + 2)
    const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize()
    const radial = normal.clone().addScaledVector(axis, -normal.dot(axis))
    if (radial.lengthSq() < .55) continue
    radial.normalize()
    const triangleCenter = a.clone().add(b).add(c).multiplyScalar(1 / 3)
    for (const direction of [-1, 1]) {
      const center = triangleCenter.clone().addScaledVector(radial, direction * radius)
      const difference = center.clone().sub(approximate)
      const planarDistance = difference.addScaledVector(axis, -difference.dot(axis)).length()
      if (planarDistance <= 3.2) candidates.push({ center, vertices: [a, b, c], planarDistance })
    }
  }
  if (!candidates.length) return approximatePoint
  const clusters = []
  for (const candidate of candidates.sort((a, b) => a.planarDistance - b.planarDistance)) {
    const cluster = clusters.find(entry => {
      const difference = entry.center.clone().sub(candidate.center)
      return difference.addScaledVector(axis, -difference.dot(axis)).length() < 1.1
    })
    if (cluster) {
      cluster.center.multiplyScalar(cluster.count).add(candidate.center).multiplyScalar(1 / (cluster.count + 1))
      cluster.count += 1
      cluster.samples.push(candidate)
    } else clusters.push({ center: candidate.center.clone(), count: 1, samples: [candidate] })
  }
  const best = clusters.sort((a, b) => b.count - a.count || a.center.distanceTo(approximate) - b.center.distanceTo(approximate))[0]
  let axialMin = Infinity
  let axialMax = -Infinity
  best.samples.forEach(sample => sample.vertices.forEach(vertex => {
    axialMin = Math.min(axialMin, vertex.getComponent(axisIndex))
    axialMax = Math.max(axialMax, vertex.getComponent(axisIndex))
  }))
  if (axialMax - axialMin <= 30) best.center.setComponent(axisIndex, (axialMin + axialMax) / 2)
  return best.center.multiplyScalar(scale)
}

function EditableModel({ part, points, selectedId, type, axis, onAdd, onSelect }) {
  const source = useLoader(STLLoader, part.model)
  const geometry = useMemo(() => normalizePartGeometry(source, part.name, part.model), [source, part.name, part.model])
  const openingPlaneRotation = axis === 'x' ? [0, Math.PI / 2, 0] : axis === 'y' ? [-Math.PI / 2, 0, 0] : [0, 0, 0]
  const openingPlaneSize = (geometry.boundingSphere?.radius ?? 20) * part.scale * 2.5
  return <Bounds fit clip observe margin={1.35}>
    <group rotation={new Euler(...(part.rotation ?? [0, 0, 0]))}>
      <mesh geometry={geometry} scale={part.scale} onPointerDown={event => {
        if (event.button !== 0) return
        event.stopPropagation()
        const surface = event.object.worldToLocal(event.point.clone())
        const normal = event.face?.normal?.clone() ?? new Vector3(0, 1, 0)
        const local = inferFeatureCenter(geometry, surface, normal, type, axis, part.scale)
        onAdd(local.toArray())
      }}>
        <meshStandardMaterial color={part.color} roughness={.38} metalness={.03} side={DoubleSide} />
        <Edges color="#26343a" threshold={24} />
      </mesh>
    {type !== 'pin' && <mesh rotation={openingPlaneRotation} onClick={event => {
      if (event.button !== 0 || event.intersections[0]?.object !== event.object) return
      const approximate = event.object.parent.worldToLocal(event.point.clone())
      onAdd(inferOpeningCenter(geometry, approximate, type, axis, part.scale).toArray())
    }}><planeGeometry args={[openingPlaneSize, openingPlaneSize]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>}
    {points.map(point => {
      const axis = new Vector3(...point.axis).normalize()
      const quaternion = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), axis)
      const color = point.type === 'pin' ? '#ef3e2f' : point.type === 'shaftHole' ? '#ffd21c' : '#24c9ec'
      return <group key={point.id} position={point.position} quaternion={quaternion} onPointerDown={event => { event.stopPropagation(); onSelect(point.id) }}>
        <mesh renderOrder={1000}><cylinderGeometry args={[.11, .11, .42, point.type === 'shaftHole' ? 4 : 20]} /><meshBasicMaterial color={color} depthTest={false} depthWrite={false} /></mesh>
        <mesh renderOrder={1001}><sphereGeometry args={[.14, 16, 12]} /><meshBasicMaterial color={selectedId === point.id ? '#fff' : color} depthTest={false} depthWrite={false} /></mesh>
        <mesh position={[0, .25, 0]}><coneGeometry args={[.14, .22, 12]} /><meshBasicMaterial color={selectedId === point.id ? '#ffffff' : color} depthTest={false} /></mesh>
        <Html center position={[0, .48, 0]} style={{ pointerEvents: 'none' }}><b className="snap-marker-label">{points.indexOf(point) + 1}</b></Html>
      </group>
    })}</group>
  </Bounds>
}

export default function SnapPointEditor() {
  const [catalog, setCatalog] = useState(readSaved)
  const [index, setIndex] = useState(0)
  const [type, setType] = useState('hole')
  const [axis, setAxis] = useState('y')
  const [direction, setDirection] = useState(1)
  const [selectedId, setSelectedId] = useState(null)
  const [query, setQuery] = useState('')
  const filtered = parts.filter(part => part.name.toLowerCase().includes(query.toLowerCase()))
  const part = filtered[Math.min(index, Math.max(0, filtered.length - 1))] ?? parts[0]
  const points = catalog[part.model] ?? []
  const save = next => { setCatalog(next); localStorage.setItem(STORAGE_KEY, JSON.stringify(next)) }
  const updatePoints = next => save({ ...catalog, [part.model]: next })
  const add = position => {
    const vector = axis === 'x' ? [direction, 0, 0] : axis === 'y' ? [0, direction, 0] : [0, 0, direction]
    const duplicate = points.find(point => point.type === type && new Vector3(...point.position).distanceTo(new Vector3(...position)) < 1.5 * MM && Math.abs(new Vector3(...point.axis).dot(new Vector3(...vector))) > .99)
    if (duplicate) { setSelectedId(duplicate.id); return }
    const point = { id: newId(), type, position, axis: vector, depth: 6.35 * MM }
    updatePoints([...points, point]); setSelectedId(point.id)
  }
  const selected = points.find(point => point.id === selectedId)
  const alterSelected = change => updatePoints(points.map(point => point.id === selectedId ? { ...point, ...change(point) } : point))
  const nudge = (component, amount) => alterSelected(point => ({ position: point.position.map((value, index) => index === component ? value + amount * MM : value) }))
  const exportCatalog = () => {
    const cleaned = Object.fromEntries(Object.entries(catalog).map(([model, entries]) => [model, entries.map(({ id: _id, ...entry }) => entry)]))
    const blob = new Blob([JSON.stringify(cleaned, null, 2)], { type: 'application/json' }); const url = URL.createObjectURL(blob)
    const link = document.createElement('a'); link.href = url; link.download = 'snapPoints.json'; link.click(); URL.revokeObjectURL(url)
  }
  return <main className="snap-editor">
    <header><div><b>SNAP POINT EDITOR</b><span>{Object.values(catalog).filter(value => value.length).length}/{parts.length} parts marked</span></div><input value={query} onChange={event => { setQuery(event.target.value); setIndex(0) }} placeholder="Find a part…" /><button onClick={() => { window.location.href = window.location.pathname }}>Back to builder</button><button onClick={exportCatalog}>Export catalog</button></header>
    <aside className="snap-parts"><button disabled={index <= 0} onClick={() => { setIndex(value => value - 1); setSelectedId(null) }}>← Previous</button><strong>{part.name}</strong><small>{index + 1} of {filtered.length}</small><button disabled={index >= filtered.length - 1} onClick={() => { setIndex(value => value + 1); setSelectedId(null) }}>Next →</button><hr />{filtered.map((item, itemIndex) => <button className={item === part ? 'active' : ''} key={item.id} onClick={() => { setIndex(itemIndex); setSelectedId(null) }}><i className={(catalog[item.model]?.length ?? 0) ? 'done' : ''} />{item.name}<em>{catalog[item.model]?.length ?? 0}</em></button>)}</aside>
    <section className="snap-canvas"><Canvas camera={{ position: [5, 5, 7], fov: 42 }}><color attach="background" args={['#e8e6df']} /><ambientLight intensity={1.4} /><directionalLight position={[6, 9, 5]} intensity={2} /><Grid args={[30, 30]} cellSize={.5} cellColor="#c5c2b9" sectionSize={2.5} sectionColor="#99978f" infiniteGrid fadeDistance={25} /><EditableModel key={part.model} part={part} points={points} selectedId={selectedId} type={type} axis={axis} onAdd={add} onSelect={setSelectedId} /><OrbitControls makeDefault /></Canvas><div className="snap-help">Click anywhere inside the opening · Each saved point appears as a numbered marker</div></section>
    <aside className="snap-tools"><h2>Add snap point</h2><label>Type</label><div className="segmented">{[['pin','Pin'],['hole','Pin hole'],['shaftHole','Shaft hole']].map(([value,label]) => <button className={type === value ? 'active' : ''} key={value} onClick={() => setType(value)}>{label}</button>)}</div><label>Axis</label><div className="segmented">{['x','y','z'].map(value => <button className={axis === value ? 'active' : ''} key={value} onClick={() => setAxis(value)}>{value.toUpperCase()}</button>)}</div><button className="direction" onClick={() => setDirection(value => -value)}>Direction: {direction > 0 ? '+' : '−'}{axis.toUpperCase()}</button><hr /><h2>Registered points ({points.length})</h2><div className="registered-points">{points.length ? points.map((point, pointIndex) => <button className={point.id === selectedId ? 'active' : ''} key={point.id} onClick={() => setSelectedId(point.id)}><b>{pointIndex + 1}</b><span>{point.type === 'shaftHole' ? 'Shaft hole' : point.type === 'hole' ? 'Pin hole' : 'Pin'}</span></button>) : <p>None yet.</p>}</div><hr /><h2>Selected point</h2>{selected ? <><strong>{selected.type}</strong><div className="nudge-grid"><span /><button onClick={() => nudge(2, -1)}>Z−</button><span /><button onClick={() => nudge(0, -1)}>X−</button><button onClick={() => nudge(1, 1)}>Y+</button><button onClick={() => nudge(0, 1)}>X+</button><span /><button onClick={() => nudge(2, 1)}>Z+</button><span /></div><button onClick={() => nudge(1, -1)}>Y−</button><button className="danger" onClick={() => { updatePoints(points.filter(point => point.id !== selectedId)); setSelectedId(null) }}>Delete point</button></> : <p>Click a marker or its row above.</p>}<hr /><button onClick={() => { updatePoints([]); setSelectedId(null) }}>Clear this part</button></aside>
  </main>
}
