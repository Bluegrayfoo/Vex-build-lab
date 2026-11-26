import fs from 'node:fs'
import path from 'node:path'
import * as THREE from 'three'
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js'
import { STLExporter } from 'three/examples/jsm/exporters/STLExporter.js'

const sourceRoot = path.resolve('public/vex-parts/VEX IQ education kit parts 2.0.1 ')
const modelRoot = path.resolve('public/models/catalog')
const previewRoot = path.resolve('public/previews/catalog')
fs.rmSync(modelRoot, { recursive: true, force: true })
fs.rmSync(previewRoot, { recursive: true, force: true })
fs.mkdirSync(modelRoot, { recursive: true })
fs.mkdirSync(previewRoot, { recursive: true })

const loader = new STLLoader()
const exporter = new STLExporter()
const palette = { Structure: '#ee4b2b', Connectors: '#2f3339', Motion: '#5574dd', Rubber: '#292c31', Specialty: '#e19024' }
const slug = value => value.toLowerCase().replace(/\.stl$/i, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const title = value => value.replace(/\.stl$/i, '').replace(/set$/i, '').replace(/[-_]/g, ' ').replace(/\bv2\b/i, '').replace(/\b\w/g, c => c.toUpperCase()).trim()
const categoryFor = relative => relative.includes('Beams and Plates') ? 'Structure' : relative.includes('Pins and standoffs') || relative.includes('Connect') ? 'Connectors' : relative.includes('Rotation') || relative.includes('Sprockets') ? 'Motion' : relative.includes('Rubber') ? 'Rubber' : 'Specialty'
const vertexKey = (x, y, z) => `${Math.round(x * 1e4)},${Math.round(y * 1e4)},${Math.round(z * 1e4)}`

function realName(relative, index, count, dimensions) {
  const [x, y] = dimensions
  const beamLength = Math.round(Math.max(x, y) / 12.7)
  if (/1x beams/.test(relative)) return `1×${beamLength} Beam`
  if (/2x beams/.test(relative)) return `2×${beamLength} Beam`
  if (/3x and 4x plateset/.test(relative)) return `${Math.round(Math.min(x,y)/12.7)}×${Math.round(Math.max(x,y)/12.7)} Plate`
  if (/Specialty beamset/.test(relative)) {
    const names = [
      'Offset Right Angle Beam',
      '3×5 Right Angle Beam',
      '3×4 Tee Beam',
      '60° Angle Beam',
      '45° Angle Beam',
      '30° Angle Beam',
      '2×3 Right Angle Beam',
      'Rubber Band Anchor',
    ]
    return names[index]
  }
  if (/Connecters-v2/.test(relative)) {
    return [
      '2x Wide 2x3 Connector', '2x2 C Box Connector', '2x2 Double Connector',
      '2x Wide Double Offset 2x3 Connector', '2x Wide Offset 1x2 Connector',
      '2x Wide 2x2 Connector', 'Omni Connector', '2x2 L Box Connector',
      '2x Wide Offset 2x2 Connector', '2x Wide 1x2 Connector',
      '2x Wide Offset 2x1 Connector', '2x Wide Double 2x1 Connector',
      '2x Wide Offset 1x1 Connector', '2x Wide 2x1 Connector',
      '1x Wide Offset 1x1 Connector', '1x1 L Box Connector', '1x Wide 1x1 Connector',
    ][index]
  }
  if (/Capped pinset/.test(relative)) return index === 0 ? '0x3 Connector Pin' : '0x2 Connector Pin'
  if (/Idler pinset/.test(relative)) return index === 0 ? '1x1 Idler Pin' : '0x2 Idler Pin'
  if (/Pins and standoffs\/Pinset/.test(relative)) return ['2x2 Connector Pin', '1x2 Connector Pin', '1x1 Connector Pin'][index]
  if (/Standoff accessoryset/.test(relative)) return ['90° Standoff Connector', 'End Standoff Connector', 'Mini Standoff Connector', '0.5x Pitch Standoff Extender'][index]
  if (/Standoffset/.test(relative)) return [`6x Pitch Standoff`, `4x Pitch Standoff`, `2x Pitch Standoff`, `1x Pitch Standoff`, `0.5x Pitch Standoff`, `0.25x Pitch Standoff`][index]
  if (/Gearset/.test(relative)) return ['48 Tooth Gear', '36 Tooth Gear', '24 Tooth Gear', '12 Tooth Gear'][index]
  if (/Lock beamset/.test(relative)) return index === 0 ? '1×3 Center Lock Beam' : '1×4 Low-Profile End Lock Beam'
  if (/Round lock beam/.test(relative)) return '2×2 Center Offset Round Lock Beam'
  if (/Shaft accessoryset/.test(relative)) return index === 0 ? '0.25x Pitch Shaft Spacer' : 'Washer'
  if (/Shaftset/.test(relative)) return ({
    '4.8x4.8x62.5': '5x Pitch Capped Shaft',
    '4.8x4.8x55.4': '4x Pitch Motor Shaft',
    '4.8x4.8x49.8': '4x Pitch Capped Shaft',
    '4.8x4.8x42.7': '3x Pitch Motor Shaft',
    '4.8x4.8x37.1': '3x Pitch Capped Shaft',
    '74.4x3.2x3.2': '6x Pitch Shaft',
    '4.8x4.8x30': '2x Pitch Motor Shaft',
    '4.8x4.8x24.4': '2x Pitch Capped Shaft',
    '49x3.2x3.2': '4x Pitch Shaft',
    '4.8x4.8x18': '1x Pitch Motor Snap Shaft',
  })[dimensions.join('x')]
  if (/Wheel hubset/.test(relative)) return index === 0 ? '2× Wide 48.5 mm Diameter Hub' : 'Wheel Hub (44 mm)'
  if (/Intake flapset/.test(relative)) return ['Long Intake Flap', 'Medium Intake Flap', 'Short Intake Flap'][index]
  if (/Rubber shaft collar/.test(relative)) return 'Rubber Shaft Collar'
  if (/Tireset/.test(relative)) return index === 0 ? '5× Pitch Diameter Balloon Tire' : '200 mm Travel Tire'
  if (/Traction link/.test(relative)) return 'Traction Link'
  if (/Chain link/.test(relative)) return 'Chain'
  if (/Sprocketset/.test(relative)) return ['24 Tooth Sprocket', '16 Tooth Sprocket', '8 Tooth Sprocket'][index]
  if (/Special partset/.test(relative)) return [
    '2×8 Smooth Panel',
    '1×4 Crank Arm with 23 Tooth Gear',
    '1× Wide Spool',
    'Cable Anchor',
  ][index]
  return `${title(path.basename(relative))}${count > 1 ? ` ${index + 1}` : ''}`
}

function splitGeometry(geometry) {
  const positions = geometry.attributes.position.array
  const vertexFaces = new Map(), faceKeys = []
  for (let face = 0; face < positions.length / 9; face++) {
    const keys = []
    for (let corner = 0; corner < 3; corner++) {
      const offset = face * 9 + corner * 3
      const key = vertexKey(positions[offset], positions[offset + 1], positions[offset + 2])
      keys.push(key)
      if (!vertexFaces.has(key)) vertexFaces.set(key, [])
      vertexFaces.get(key).push(face)
    }
    faceKeys.push(keys)
  }
  const visited = new Uint8Array(faceKeys.length), groups = []
  for (let start = 0; start < faceKeys.length; start++) {
    if (visited[start]) continue
    const queue = [start], group = []; visited[start] = 1
    while (queue.length) {
      const face = queue.pop(); group.push(face)
      for (const key of faceKeys[face]) for (const neighbor of vertexFaces.get(key)) if (!visited[neighbor]) { visited[neighbor] = 1; queue.push(neighbor) }
    }
    if (group.length > 20) groups.push(group)
  }
  return groups.map(group => {
    const data = new Float32Array(group.length * 9)
    group.forEach((face, index) => data.set(positions.slice(face * 9, face * 9 + 9), index * 9))
    const result = new THREE.BufferGeometry(); result.setAttribute('position', new THREE.BufferAttribute(data, 3)); result.computeVertexNormals(); result.computeBoundingBox()
    const size = new THREE.Vector3(); result.boundingBox.getSize(size)
    return { geometry: result, size, volume: size.x * size.y * size.z }
  }).sort((a, b) => b.volume - a.volume)
}

function makePreview(geometry, color) {
  const p = geometry.attributes.position.array, triangles = []
  const stride = Math.max(1, Math.ceil((p.length / 9) / 220))
  for (let i = 0; i < p.length; i += 9 * stride) {
    const points = []
    let depth = 0
    for (let c = 0; c < 3; c++) {
      const x = p[i + c * 3], y = p[i + c * 3 + 1], z = p[i + c * 3 + 2]
      points.push([x * .82 - z * .62, -y + x * .28 + z * .28]); depth += x + y + z
    }
    triangles.push({ points, depth })
  }
  const all = triangles.flatMap(t => t.points), xs = all.map(q => q[0]), ys = all.map(q => q[1])
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys), scale = 82 / Math.max(maxX - minX, maxY - minY, 1)
  const dx = 50 - (minX + maxX) * scale / 2, dy = 50 - (minY + maxY) * scale / 2
  const polygons = triangles.sort((a,b)=>a.depth-b.depth).map((t,i) => `<polygon points="${t.points.map(q=>`${(q[0]*scale+dx).toFixed(1)},${(q[1]*scale+dy).toFixed(1)}`).join(' ')}" fill="${color}" fill-opacity="${.54 + (i % 4) * .1}" stroke="#101216" stroke-opacity=".1" stroke-width=".25"/>`).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="8" fill="#e8e6df"/>${polygons}</svg>`
}

const files = []
function walk(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name)
    if (entry.isDirectory()) walk(full)
    else if (entry.name.toLowerCase().endsWith('.stl')) files.push(full)
  }
}
walk(sourceRoot)

const catalog = []
for (const file of files.sort()) {
  const relative = path.relative(sourceRoot, file), category = categoryFor(relative), base = slug(relative), color = palette[category]
  const bytes = fs.readFileSync(file), parsed = loader.parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)), pieces = splitGeometry(parsed)
  pieces.forEach((piece, index) => {
    piece.geometry.center(); piece.geometry.computeVertexNormals()
    const id = `${base}-${index + 1}`, modelFile = `${id}.stl`, previewFile = `${id}.svg`, mesh = new THREE.Mesh(piece.geometry)
    const exported = exporter.parse(mesh, { binary: true }); fs.writeFileSync(path.join(modelRoot, modelFile), Buffer.from(exported.buffer, exported.byteOffset, exported.byteLength))
    fs.writeFileSync(path.join(previewRoot, previewFile), makePreview(piece.geometry, color))
    const dimensions = piece.size.toArray().map(v => Number(v.toFixed(1)))
    catalog.push({ id, name: realName(relative, index, pieces.length, dimensions), category, color, model: `/models/catalog/${modelFile}`, preview: `/previews/catalog/${previewFile}`, dimensions, scale: .025 })
  })
  console.log(`${relative}: ${pieces.length} parts`)
}

// The kit files provide wheel hubs and tires separately. Also publish the two
// real wheel combinations, centered on the same axle, so builders can place a
// complete wheel without having to align two meshes by hand.
const wheelAssemblies = [
  {
    id: 'assembled-200-mm-travel-wheel',
    name: '200 mm Travel Wheel',
    parts: ['rotation-wheel-hubset-2.stl', 'rubber-parts-make-sure-you-have-peba-or-tpu-filament-tireset-2.stl'],
  },
  {
    id: 'assembled-5x-pitch-balloon-wheel',
    name: '5× Pitch Diameter Balloon Wheel',
    parts: ['rotation-wheel-hubset-1.stl', 'rubber-parts-make-sure-you-have-peba-or-tpu-filament-tireset-1.stl'],
  },
]

function combineGeneratedModels(modelFiles) {
  const positions = modelFiles.map(modelFile => {
    const bytes = fs.readFileSync(path.join(modelRoot, modelFile))
    const geometry = loader.parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))
    return geometry.getAttribute('position').array
  })
  const combinedPositions = new Float32Array(positions.reduce((sum, values) => sum + values.length, 0))
  let offset = 0
  for (const values of positions) {
    combinedPositions.set(values, offset)
    offset += values.length
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(combinedPositions, 3))
  geometry.computeVertexNormals()
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
  return geometry
}

for (const assembly of wheelAssemblies) {
  const geometry = combineGeneratedModels(assembly.parts)
  const modelFile = `${assembly.id}.stl`, previewFile = `${assembly.id}.svg`
  const exported = exporter.parse(new THREE.Mesh(geometry), { binary: true })
  fs.writeFileSync(path.join(modelRoot, modelFile), Buffer.from(exported.buffer, exported.byteOffset, exported.byteLength))
  fs.writeFileSync(path.join(previewRoot, previewFile), makePreview(geometry, palette.Motion))
  const size = new THREE.Vector3()
  geometry.boundingBox.getSize(size)
  catalog.push({
    id: assembly.id,
    name: assembly.name,
    category: 'Motion',
    color: palette.Motion,
    model: `/models/catalog/${modelFile}`,
    preview: `/previews/catalog/${previewFile}`,
    dimensions: size.toArray().map(value => Number(value.toFixed(1))),
    scale: .025,
  })
}

fs.writeFileSync(path.resolve('src/partsCatalog.js'), `// Generated from the local VEX IQ education kit STL library.\nexport default ${JSON.stringify(catalog, null, 2)}\n`)
console.log(`Generated ${catalog.length} individual parts.`)

// Supplied electronics and flexible parts live outside the arranged education-kit
// source. Always restore them after rebuilding the base catalog so their models,
// previews, and category tabs cannot silently disappear.
await import(`./import-supplied-models.mjs?catalogBuild=${Date.now()}`)
