import fs from 'node:fs'
import path from 'node:path'
import * as THREE from 'three'
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js'
import { STLExporter } from 'three/examples/jsm/exporters/STLExporter.js'
import parts from '../partsCatalog.js'

const suppliedRoot = path.resolve('public/vex-parts/supplied')
const modelRoot = path.resolve('public/models/catalog')
const previewRoot = path.resolve('public/previews/catalog')
const supplied = [
  ['24x-pitch-rope-set.stl', '24× Pitch Rope Set', 'Specialty', '#e19024'],
  ['optical-sensor.stl', 'Optical Sensor', 'Electronics', '#397b9b'],
  ['distance-sensor.stl', 'Distance Sensor', 'Electronics', '#397b9b'],
  ['robot-brain-2nd-generation.stl', 'Robot Brain (2nd generation)', 'Electronics', '#397b9b'],
  ['robot-battery.stl', 'Robot Battery', 'Electronics', '#397b9b'],
  ['touch-led.stl', 'Touch LED', 'Electronics', '#397b9b'],
  ['bumper-switch.stl', 'Bumper Switch', 'Electronics', '#397b9b'],
  ['gyro-sensor.stl', 'Gyro Sensor', 'Electronics', '#397b9b'],
  ['smart-motor.stl', 'Smart Motor', 'Electronics', '#397b9b'],
  ['silicone-rubber-band-32.stl', 'Silicone Rubber Band #32', 'Rubber', '#292c31'],
]
const loader = new STLLoader()
const exporter = new STLExporter()

function makePreview(geometry, color) {
  const p = geometry.attributes.position.array, triangles = []
  const stride = Math.max(1, Math.ceil((p.length / 9) / 260))
  for (let i = 0; i < p.length; i += 9 * stride) {
    const points = []; let depth = 0
    for (let corner = 0; corner < 3; corner += 1) {
      const x = p[i + corner * 3], y = p[i + corner * 3 + 1], z = p[i + corner * 3 + 2]
      points.push([x * .82 - z * .62, -y + x * .28 + z * .28]); depth += x + y + z
    }
    triangles.push({ points, depth })
  }
  const all = triangles.flatMap(item => item.points), xs = all.map(point => point[0]), ys = all.map(point => point[1])
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys)
  const scale = 82 / Math.max(maxX - minX, maxY - minY, 1), dx = 50 - (minX + maxX) * scale / 2, dy = 50 - (minY + maxY) * scale / 2
  const polygons = triangles.sort((a, b) => a.depth - b.depth).map((triangle, index) => `<polygon points="${triangle.points.map(point => `${(point[0] * scale + dx).toFixed(1)},${(point[1] * scale + dy).toFixed(1)}`).join(' ')}" fill="${color}" fill-opacity="${.54 + (index % 4) * .1}" stroke="#101216" stroke-opacity=".1" stroke-width=".25"/>`).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="8" fill="#e8e6df"/>${polygons}</svg>`
}

const suppliedNames = new Set(supplied.map(([, name]) => name))
const catalog = parts.filter(part => !suppliedNames.has(part.name))
for (const [file, name, category, color] of supplied) {
  const bytes = fs.readFileSync(path.join(suppliedRoot, file))
  const geometry = loader.parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))
  if (!geometry.attributes.position?.count) {
    fs.rmSync(path.join(modelRoot, `supplied-${file.replace(/\.stl$/i, '')}.stl`), { force: true })
    fs.rmSync(path.join(previewRoot, `supplied-${file.replace(/\.stl$/i, '')}.svg`), { force: true })
    console.warn(`${name}: skipped because the STL contains no triangles`)
    continue
  }
  geometry.computeBoundingBox(); geometry.center(); geometry.computeVertexNormals(); geometry.computeBoundingBox()
  const size = new THREE.Vector3(); geometry.boundingBox.getSize(size)
  const id = `supplied-${file.replace(/\.stl$/i, '')}`
  const exported = exporter.parse(new THREE.Mesh(geometry), { binary: true })
  fs.writeFileSync(path.join(modelRoot, `${id}.stl`), Buffer.from(exported.buffer, exported.byteOffset, exported.byteLength))
  fs.writeFileSync(path.join(previewRoot, `${id}.svg`), makePreview(geometry, color))
  catalog.push({ id, name, category, color, model: `/models/catalog/${id}.stl`, preview: `/previews/catalog/${id}.svg`, dimensions: size.toArray().map(value => Number(value.toFixed(1))), scale: .025 })
  console.log(`${name}: ${size.toArray().map(value => value.toFixed(1)).join(' × ')} mm`)
}
fs.writeFileSync(path.resolve('src/partsCatalog.js'), `// Generated from the local VEX IQ education kit STL library.\nexport default ${JSON.stringify(catalog, null, 2)}\n`)
console.log(`Catalog now contains ${catalog.length} parts.`)
