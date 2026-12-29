import HoleAlignmentOverlay from './HoleAlignmentOverlay'
import AlignmentOverlay from "./AlignmentOverlay"
import {collectPartBounds,axisAlignedSelectionBox} from './partBounds'
import {useSeasonalTheme} from "./seasonalTheme"
import { rubberBandCurve } from './rubberBand'
import { partAppearance } from './partAppearance'
import ViewCube from './ViewCube'
import {isVRPath,useVR} from './vrState'
import {snapTypesMatch} from "./snapCompatibility"
import { SENSOR_MOUNTS } from './sensorMounts'
import { Canvas, useLoader, useThree } from '@react-three/fiber'
import { ContactShadows, Edges, Grid, Html, OrbitControls } from '@react-three/drei'
import {useViewCube,inViewCube} from './viewPreferences'
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import { Box3, CatmullRomCurve3, DoubleSide, Euler, Matrix4, Plane, Quaternion, Ray, Raycaster, Vector2, Vector3 } from 'three'
import { MeshBVH } from 'three-mesh-bvh'
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js'
import { ghostInView, receiverPickFrame, mountedLevelRange, levelStops } from './assemblyMath'
import generatedSnapPoints from './generated/snapPoints.json'
import officialSnapPoints from './generated/officialIqSnapPoints.json'
import officialCadSnapPoints from './generated/officialCadSnapPoints.json'
import connectorContacts from './generated/connectorContacts.json'
import standoffConnectorHoles from './generated/standoffConnectorHoles.json'
import partsCatalog from './partsCatalog'
import MeasureTools from './MeasureTools'
import { partRaycast } from './partInteraction'

const geometryNames = new Map(partsCatalog.map(part => [part.model, part.name]))

const normalizeAngle = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle))
const normalizeRotation = (rotation = [0, 0, 0]) => rotation.map(normalizeAngle)
const MILLIMETRE_STEP = 0.025
const PLATE_STEP = 6.35 * 0.025
// Measured from the connector tip to the contact face of its locking collar.
const PIN_PRONG_LENGTH = 5.28 * 0.025
// Measured collar faces in the same normalized mesh coordinates as rendering.
const PIN_COLLAR_PLANES_MM = {
  '1x2 Connector Pin': [-4.0654, -2.2846],
  '1x1 Connector Pin': [-0.88985, 0.88985],
  '2x2 Connector Pin': [-0.88975, 0.88975],
  '0x3 Connector Pin': [-9.37615, -8.57305],
  '0x2 Connector Pin': [-6.20058, -5.39902],
}
// Axial contact planes measured from the normalized STL geometry. These are
// the faces of each shaft's physical stop that must sit against the outside
// face of a beam. They are deliberately model-specific: deriving this from a
// plate thickness put the stop itself inside the beam.
const SHAFT_STOP_PLANES_MM = {
  '/models/catalog/rotation-shaftset-1.stl': -30.45,
  '/models/catalog/rotation-shaftset-2.stl': 22.20,
  '/models/catalog/rotation-shaftset-3.stl': -24.10,
  '/models/catalog/rotation-shaftset-4.stl': 15.85,
  '/models/catalog/rotation-shaftset-5.stl': -17.75,
  '/models/catalog/rotation-shaftset-7.stl': 9.50,
  '/models/catalog/rotation-shaftset-8.stl': -11.40,
  '/models/catalog/rotation-shaftset-10.stl': -3.55,
}
// Actual end-tip and shoulder planes after the diagonal source meshes are
// normalized onto the X axis. Catalog bounding-box dimensions are not usable
// here: for example, the 2× standoff is 37.679 mm along its real axis, not
// 33.2 mm. The shoulder is the physical face that rests against the beam.
const STANDOFF_PLANES_MM = {
  '/models/catalog/pins-and-standoffs-standoffset-1.stl': { tip: 44.239, shoulder: 39.00 },
  '/models/catalog/pins-and-standoffs-standoffset-2.stl': { tip: 31.539, shoulder: 26.30 },
  '/models/catalog/pins-and-standoffs-standoffset-3.stl': { tip: 18.839, shoulder: 13.60 },
  '/models/catalog/pins-and-standoffs-standoffset-4.stl': { tip: 12.490, shoulder: 7.25 },
  '/models/catalog/pins-and-standoffs-standoffset-5.stl': { tip: 9.315, shoulder: 4.05 },
  '/models/catalog/pins-and-standoffs-standoffset-6.stl': { tip: 7.728, shoulder: 2.50 },
}
const HOLE_PITCH = 12.7 * 0.025
const MANUAL_SNAP_STORAGE_KEY = 'vex-snap-point-editor-v1'
const manualSnapCatalog = (() => { try { return JSON.parse(localStorage.getItem(MANUAL_SNAP_STORAGE_KEY) || '{}') } catch { return {} } })()
const isMaleSnapType = (type) => type === 'pin' || type === 'shaft'
const snapReferenceForAxis = (axis) => {
  const normal = axis.clone().normalize()
  const candidates = [new Vector3(1, 0, 0), new Vector3(0, 0, 1), new Vector3(0, 1, 0)]
  const reference = candidates.sort((a, b) => Math.abs(a.dot(normal)) - Math.abs(b.dot(normal)))[0].clone().projectOnPlane(normal)
  return reference.lengthSq() > .0001 ? reference.normalize() : new Vector3(1, 0, 0)
}

const isPinPart = (item) => /connector pin|idler pin|capped connector pin/i.test(item.name)
const isShaftConnector = (item) => /shaft/i.test(item.name) && !/shaft spacer|shaft collar/i.test(item.name)
const isStandoff = (item) => /standoff/i.test(item.name) && !/connector/i.test(item.name)
const isMaleConnector = (item) => isPinPart(item) || isShaftConnector(item) || isStandoff(item)
const isCatalogConnector = (item) => /connecters-v2-arranged-\d+\.stl/.test(item.model ?? '')
const hasBuiltInPins = (item) => isCatalogConnector(item) || /traction link|intake flap/i.test(item.name)
const shouldPreferGeneratedReceivers = (item) => isCatalogConnector(item)
const isUprightPart = (item) => isPinPart(item) || (/shaft/i.test(item.name) && !/shaft spacer|shaft collar/i.test(item.name))
const isElectronicPart = (item) => /sensor|robot brain|robot battery|touch led|bumper switch|smart motor|gyro/i.test(item.name)
const isCornerConnectorPart = (item) => isCatalogConnector(item)
const needsAuthoredFlatAxes = (item) => /^(2×2 Beam|3×3 Plate|4×4 Plate|3×5 Right Angle Beam|2×3 Right Angle Beam)$/.test(item.name)
const connectorNumber = (item) => Number(item.model?.match(/connecters-v2-arranged-(\d+)\.stl/)?.[1] ?? 0)
const connectorYaw = (item) => new Set([1, 2, 3, 5, 6, 7, 10, 11, 15, 16]).has(connectorNumber(item)) ? -Math.PI / 4 : 0
const sceneMm = (value) => value * MILLIMETRE_STEP
const snapPointMm = (type, position, axis, depth = 4.57, up = [1, 0, 0]) => ({
  local: new Vector3(...position.map(sceneMm)),
  axis: new Vector3(...axis).normalize(),
  kind: type,
  span: sceneMm(depth),
  up: new Vector3(...up),
})
const centeredPitchPositions = (count) => Array.from({ length: count }, (_, index) => (index - (count - 1) / 2) * HOLE_PITCH)
const flatGridSpec = (item) => {
  const match = item.name.match(/^(\d+)[×x](\d+)\s+(Beam|Plate|Smooth Panel)$/i)
  if (!match) return null
  const a = Number(match[1])
  const b = Number(match[2])
  return { x: Math.max(a, b), z: Math.min(a, b), kind: 'hole' }
}
const NAMED_RECEIVER_POINTS = {
  'Washer': [['shaftHole', [0,0,0], [0,1,0], .762]],
  'Offset Right Angle Beam': [
    ['hole', [-26.97, -0.01, 9.12], [0, 1, 0]], ['hole', [-18.17, -0.01, -0.01], [0, 1, 0]], ['hole', [-9.11, -0.01, -9.13], [0, 1, 0]],
    ['hole', [26.96, 0.01, 8.78], [0, 1, 0]], ['hole', [18.18, 0, -0.01], [0, 1, 0]], ['hole', [-0.02, 0, -9.14], [0, 1, 0]], ['hole', [9.11, 0, -9.13], [0, 1, 0]],
  ],
  '3×5 Right Angle Beam': [
    ['hole', [12.92, 0, 25.22], [0, 1, 0]], ['hole', [12.63, 0, 12.9], [0, 1, 0]], ['hole', [13.25, 0, 0], [0, 1, 0]], ['hole', [12.29, 0, -12.94], [0, 1, 0]],
    ['hole', [12.63, 0, -25.25], [0, 1, 0]], ['hole', [-12.93, 0, -25.86], [0, 1, 0]], ['hole', [-0.32, 0, -25.53], [0, 1, 0]],
  ],
  '3×4 Tee Beam': [
    ['hole', [-18.9, 0, 0.02], [0, 1, 0]], ['hole', [-6.27, 0, 0.04], [0, 1, 0]], ['hole', [6.29, 0, 0.03], [0, 1, 0]], ['hole', [18.87, 0, 0], [0, 1, 0]],
    ['hole', [18.89, 0, -12.6], [0, 1, 0]], ['hole', [18.87, 0, 12.6], [0, 1, 0]],
  ],
  '60° Angle Beam': [
    ['hole', [-22.11, 0, 6.27], [0, 1, 0]], ['hole', [-11.19, 0, -0.01], [0, 1, 0]], ['hole', [22.09, 0, 6.27], [0, 1, 0]], ['hole', [11.2, 0, 0], [0, 1, 0]], ['hole', [0.03, 0, -6.28], [0, 1, 0]],
  ],
  '45° Angle Beam': [
    ['hole', [-23.45, 0, 4.94], [0, 1, 0]], ['hole', [-11.9, 0, -0.01], [0, 1, 0]], ['hole', [23.48, 0, 4.58], [0, 1, 0]], ['hole', [11.9, 0, 0.01], [0, 1, 0]], ['hole', [0.02, 0, -4.94], [0, 1, 0]],
  ],
  '30° Angle Beam': [
    ['hole', [-24.5, 0, 3.12], [0, 1, 0]], ['hole', [-12.23, 0, 0], [0, 1, 0]], ['hole', [0.01, 0, -3.13], [0, 1, 0]], ['hole', [12.23, 0, 0.02], [0, 1, 0]], ['hole', [24.5, 0, 3.1], [0, 1, 0]],
  ],
  '2×3 Right Angle Beam': [
    ['hole', [-5.97, 0, 12.61], [0, 1, 0]], ['hole', [-6.63, 0, 0.32], [0, 1, 0]], ['hole', [-5.98, 0, -12.94], [0, 1, 0]], ['hole', [5.99, 0, -12.93], [0, 1, 0]],
  ],
  'Rubber Band Anchor': [
    ['hole', [-1.71, 0, 3.84], [0, 1, 0]], ['hole', [9.84, 0, -2.14], [0, 1, 0]],
  ],
  '2×8 Smooth Panel': [
    ['hole', [44.45, 0.75, -6.27], [0, 1, 0], 3.07], ['hole', [44.45, 0.75, 6.27], [0, 1, 0], 3.07],
    ['hole', [-44.45, 0.75, -6.27], [0, 1, 0], 3.07], ['hole', [-44.45, 0.75, 6.28], [0, 1, 0], 3.07],
  ],
  '1×4 Crank Arm with 23 Tooth Gear': [
    ['hole', [-22.72, 0, -0.05], [0, 1, 0]],
    ['hole', [-10.17, 0, -0.02], [0, 1, 0]],
    ['hole', [2.42, 0, -0.02], [0, 1, 0]],
    ['shaftHole', [15.28, 0, 0.07], [0, 1, 0]],
  ],
  '1×3 Center Lock Beam': [
    ['hole', [-12.57, 0, 0], [0, 1, 0]],
    ['shaftHole', [0, 0, 0], [0, 1, 0]],
    ['hole', [12.57, 0, -0.01], [0, 1, 0]],
  ],
  '48 Tooth Gear': [
    ['shaftHole', [0, 0, 0], [0, 1, 0]],
    ['hole', [4.92, 0, -7.71], [0, 1, 0]], ['hole', [-2.8, 0, -12.25], [0, 1, 0]], ['hole', [-7.34, 0, -4.91], [0, 1, 0]],
    ['hole', [12.25, 0, -2.8], [0, 1, 0]], ['hole', [7.34, 0, 4.91], [0, 1, 0]], ['hole', [2.8, 0, 12.25], [0, 1, 0]],
    ['hole', [15.02, 0, 9.82], [0, 1, 0]], ['hole', [9.83, 0, -15.02], [0, 1, 0]], ['hole', [-4.92, 0, 7.71], [0, 1, 0]],
    ['hole', [-15.02, 0, -9.82], [0, 1, 0]], ['hole', [-12.25, 0, 2.8], [0, 1, 0]], ['hole', [-9.83, 0, 15.02], [0, 1, 0]],
  ],
  '36 Tooth Gear': [
    ['shaftHole', [0, 0, 0], [0, 1, 0]],
    ['hole', [-3.86, 0, -12.26], [0, 1, 0]], ['hole', [4.24, 0, -8.09], [0, 1, 0]], ['hole', [11.89, 0, -3.85], [0, 1, 0]],
    ['hole', [-11.89, 0, 3.85], [0, 1, 0]], ['hole', [-8.05, 0, -3.89], [0, 1, 0]], ['hole', [3.86, 0, 12.26], [0, 1, 0]],
    ['hole', [8.09, 0, 4.24], [0, 1, 0]], ['hole', [-4.24, 0, 8.09], [0, 1, 0]],
  ],
  '24 Tooth Gear': [['shaftHole', [0, 0, 0], [0, 1, 0]]],
  '12 Tooth Gear': [['shaftHole', [0, 0, 0], [0, 1, 0]]],
  '24 Tooth Sprocket': [
    ['shaftHole', [0, 0, 0], [0, 1, 0]],
    ['hole', [1.01, 0, 12.56], [0, 1, 0]], ['hole', [7.02, 0, 5.6], [0, 1, 0]], ['hole', [12.55, 0, -1.01], [0, 1, 0]], ['hole', [-5.6, 0, 7.01], [0, 1, 0]],
    ['hole', [-1.01, 0, -12.56], [0, 1, 0]], ['hole', [5.6, 0, -7.01], [0, 1, 0]], ['hole', [-7.02, 0, -5.6], [0, 1, 0]], ['hole', [-12.55, 0, 1.01], [0, 1, 0]],
  ],
  '16 Tooth Sprocket': [['shaftHole', [0, 0, 0], [0, 1, 0]]],
  '8 Tooth Sprocket': [['shaftHole', [0, 0, 0], [0, 1, 0], 5.85]],
  '1×4 Low-Profile End Lock Beam': [
    ['shaftHole', [-19.04, -0.31, -0.14], [0, 0, 1], 4.35],
    ['hole', [-12.53, 0, -0.02], [0, 0, 1], 4.69],
    ['hole', [-0.03, 0, 0.65], [0, 0, 1], 3.21],
    ['hole', [6.24, 0.01, 0.62], [0, 0, 1], 3.21],
  ],
  '2×2 Center Offset Round Lock Beam': [
    ['hole', [5.97, -3.62, -6.6], [0, 1, 0]],
    ['hole', [-6.6, -3.61, -5.98], [0, 1, 0]],
    ['hole', [-5.97, -3.61, 6.6], [0, 1, 0]],
    ['hole', [6.6, -3.62, 5.98], [0, 1, 0]],
    ['shaftHole', [-0.01, 1.77, -0.08], [0, 1, 0], 2.64],
  ],
  'Cable Anchor': [
    ['hole', [-6.35, 0, 0], [0, 0, 1]],
    ['hole', [6.35, 0, 0], [0, 0, 1]],
  ],
  '1× Wide Spool': [
    ['shaftHole', [0, 0, 0], [0, 1, 0]],
  ],
  '2× Wide 48.5 mm Diameter Hub': [
    ['hole', [-6.3, 7.91, 6.28], [0, 1, 0], 2.22],
    ['hole', [-6.28, 7.91, -6.3], [0, 1, 0], 2.22],
    ['hole', [6.3, 7.91, -6.29], [0, 1, 0], 2.22],
    ['hole', [6.28, 7.91, 6.3], [0, 1, 0], 2.22],
    ['shaftHole', [0, 9.08, 0], [0, 1, 0]],
  ],
  '5× Pitch Diameter Balloon Wheel': [
    ['hole', [-6.3, 7.91, 6.28], [0, 1, 0], 2.22],
    ['hole', [-6.28, 7.91, -6.3], [0, 1, 0], 2.22],
    ['hole', [6.3, 7.91, -6.29], [0, 1, 0], 2.22],
    ['hole', [6.28, 7.91, 6.3], [0, 1, 0], 2.22],
    ['shaftHole', [0, 9.08, 0], [0, 1, 0]],
  ],
  'Wheel Hub (44 mm)': [
    ['hole', [-12.94, 6.3, 0], [0, 1, 0]],
    ['hole', [0, 6.33, -12.93], [0, 1, 0]],
    ['hole', [12.93, 6.34, 0], [0, 1, 0]],
    ['hole', [6.27, 6.33, -6.27], [0, 1, 0]],
    ['hole', [-6.26, 6.32, -6.27], [0, 1, 0]],
    ['hole', [6.27, 6.32, 6.26], [0, 1, 0]],
    ['hole', [-0.02, 6.31, 12.55], [0, 1, 0]],
    ['hole', [-6.27, 6.31, 6.26], [0, 1, 0]],
    ['shaftHole', [0, 6.32, 0], [0, 1, 0]],
  ],
  '200 mm Travel Wheel': [
    ['hole', [8.41, 6.31, 3.51], [0, 1, 0]],
    ['hole', [11.52, 6.31, -4.87], [0, 1, 0]],
    ['hole', [3.51, 6.29, -8.42], [0, 1, 0]],
    ['hole', [-8.42, 6.27, -3.51], [0, 1, 0]],
    ['hole', [-4.88, 6.27, -11.53], [0, 1, 0]],
    ['hole', [4.88, 6.3, 11.51], [0, 1, 0]],
    ['hole', [-3.13, 6.29, 8.41], [0, 1, 0]],
    ['hole', [-11.54, 6.27, 4.88], [0, 1, 0]],
    ['shaftHole', [0, 6.29, 0], [0, 1, 0]],
  ],
  'Robot Battery': [
    ['shaftHole', [-49.7, 0.52, 1.38], [1, 0, 0], 5.5],
    ['shaftHole', [-49.7, 0.52, 4.88], [1, 0, 0], 5.5],
  ],
  ...SENSOR_MOUNTS,
  // Explicit front-face mounting pattern around the offset drive socket.
  // The STL's square socket spans x=-11.125..-7.925 and y=-1.6..1.6.
  'Smart Motor': [
    ...[-15.825, -3.225].flatMap(x => [-6.3, 6.3].map(y => ['hole', [x, y, 22.0625], [0, 0, 1], 4.572])),
    ['shaftHole', [-9.525, 0, 22.2375], [0, 0, 1], 6],
  ],
}
const malePointMm = (type, face, axis, depth = 5.28) => {
  const normal = new Vector3(...axis).normalize()
  const faceLocal = new Vector3(...face.map(sceneMm))
  return {
    local: faceLocal.clone().addScaledVector(normal, sceneMm(depth)),
    alignmentLocal: faceLocal,
    axis: normal,
    kind: type,
    span: sceneMm(depth),
    up: snapReferenceForAxis(normal),
  }
}
const NAMED_MALE_POINTS = {
  '0.5x Pitch Standoff Extender': [
    malePointMm('pin', [0, 0, -0.52], [0, 0, -1]),
    malePointMm('pin', [0, 0, 0.52], [0, 0, 1]),
  ],
}
const trustedReceiverTemplates = (item) => {
  if (isMaleConnector(item)) return []
  if (NAMED_RECEIVER_POINTS[item.name]) return NAMED_RECEIVER_POINTS[item.name].map(([type, position, axis, depth]) => snapPointMm(type, position, axis, depth))
  const thickness = Math.max(sceneMm(.1), visualDimensions(item)[1] * item.scale)
  const grid = flatGridSpec(item)
  if (grid) {
    const positions = centeredPitchPositions(grid.x).flatMap(x => centeredPitchPositions(grid.z).map(z => new Vector3(x, 0, z)))
    // 2x beams also have a staggered center row, halfway between the outer
    // columns: a 2xN beam has 2N outer holes plus N-1 center holes.
    if (/^2[×x]\d+ Beam$/i.test(item.name) || /Plate$/i.test(item.name)) positions.push(...centeredPitchPositions(grid.x - 1).flatMap(x => centeredPitchPositions(grid.z - 1).map(z => new Vector3(x, 0, z))))
    return positions.map(local => ({ local, axis: new Vector3(0, 1, 0), kind: grid.kind, span: thickness, up: new Vector3(1, 0, 0) }))
  }

  if (/^(?:\d+ Tooth Gear|\d+ Tooth Sprocket|.*Hub.*|.*Wheel|Rubber Shaft Collar|Washer|.*Shaft Spacer)$/i.test(item.name)) return [{
    local: new Vector3(),
    axis: new Vector3(0, 1, 0),
    kind: 'shaftHole',
    span: thickness,
    up: new Vector3(1, 0, 0),
  }]
  return null
}
const cleanedGeneratedPoints = (item, pins) => {
  const points = meshHolePoints.get(item.model)?.filter(point => pins ? isMaleSnapType(point.kind) : !isMaleSnapType(point.kind)) ?? []
  const seen = new Set()
  return points.filter(point => {
    const axis = point.axis.clone().normalize()
    const firstComponent = [axis.x, axis.y, axis.z].find(value => Math.abs(value) > .0001)
    if (!pins && firstComponent < 0) axis.negate()
    const local = point.local
    const key = [
      point.kind,
      Math.round(axis.x * 100) / 100,
      Math.round(axis.y * 100) / 100,
      Math.round(axis.z * 100) / 100,
      Math.round(local.x * 2) / 2,
      Math.round(local.y * 2) / 2,
      Math.round(local.z * 2) / 2,
    ].join(':')
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}
// Connector pin prong centers measured from the normalized connector meshes.
// Coordinates are millimeters in the connector's rendered X/Z plane.  The
// visible/clickable halo belongs on the exposed prong center; the contact face
// is half a prong length behind it. Treating these as body faces or as rotated
// copies of another side put one side of L/box connectors visibly off the pins.
export const CONNECTOR_PIN_TIPS = {
  1: [['-z', -6.43, -18.18, 0], ['-z', 5.93, -17.97, 0], ['+z', -6.44, 20.2, .02], ['+z', 6.25, 20.05, .11]],
  2: [['-x', -3.31, -17.02, 0], ['-x', 9.39, -16.91, .09], ['+x', -3.31, 17.03, .01], ['+x', 9.36, 16.88, .1], ['-z', -6.43, -13.86, 0], ['-z', 6.27, -13.73, .07]],
  3: [['-x', -6.35, -9.56], ['-x', 6.35, -9.56], ['-z', -6.43, -16.99, .03], ['-z', 6.25, -16.84, .09], ['+z', -6.44, 16.99, .02], ['+z', 6.25, 16.83, .1]],
  4: [['-x', -6.43, -23.34, .04], ['-x', 6.2, -23.15, .13], ['+x', -6.43, 23.34, .03], ['+x', 6.27, 23.21, .09]],
  5: [['+z', -6.69, 16.91, 0], ['+z', 6.35, 16.84, .1]],
  6: [['+x', -6.15, 14.21, .05], ['+x', 6.5, 14.13, .06]],
  7: [['+x', -6.11, 16.26, .04], ['+x', 6.54, 15.73, .11]],
  8: [['+x', -3.17, 13.75, 0], ['+x', 9.49, 13.65, .1], ['-z', -9.7, -13.58, -.01], ['-z', 2.89, -13.69, .08]],
  9: [['-x', -6.44, -17.02, .02], ['-x', 6.25, -16.87, .11]],
  10: [['+z', -6.69, 13.74, 0], ['+z', 6.35, 13.67, .1]],
  11: [['+x', -6.11, 10.87, .02], ['+x', 6.54, 10.33, .1]],
  12: [['-z', -6.43, -10.64, .04], ['-z', 6.28, -10.52, .09], ['+z', -6.43, 10.64, .03], ['+z', 6.28, 10.52, .09]],
  13: [['+z', -6.69, 10.56, 0], ['+z', 6.35, 10.49, .1]],
  14: [['+z', -6.44, 7.5, .02], ['+z', 6.25, 7.35, .1]],
  15: [['+z', -.13, 10.62, 1.01]],
  16: [['+x', 3.22, 7.32, .03], ['-z', -3.32, -7.44, .03]],
  17: [['+z', -.13, 7.45, 1.01]],
}
const meshHolePoints = new Map(Object.entries({ ...generatedSnapPoints, ...officialSnapPoints, ...officialCadSnapPoints }).map(([model, points]) => [model, points.map(point => ({
  local: new Vector3(...point.position),
  axis: new Vector3(...point.axis).normalize(),
  up: point.up ? new Vector3(...point.up).normalize() : null,
  kind: point.type,
  span: point.depth,
}))]))
const meshHoleAnalysisPromises = new Map()
const meshHoleConsumers = new Map()
let meshHoleAnalysisQueue = Promise.resolve()
const detectMeshHoles = async (geometry, shouldContinue = () => true, axisIndices = [0, 1, 2], discoverAxes = true) => {
  const positions = geometry.getAttribute('position')
  geometry.computeBoundingBox()
  const geometryBounds = geometry.boundingBox.clone().expandByScalar(.08)
  const boundsTree = new MeshBVH(geometry, { indirect: true })
  let workSinceYield = 0
  const yieldIfNeeded = async (amount = 1) => {
    if (!shouldContinue()) throw new Error('hole-analysis-cancelled')
    workSinceYield += amount
    if (workSinceYield < 240) return
    workSinceYield = 0
    await new Promise(resolve => window.setTimeout(resolve, 0))
    if (!shouldContinue()) throw new Error('hole-analysis-cancelled')
  }
  // Measured from the supplied isolated profiles. The regular hole has a
  // 2.1 mm inner radius. The shaft-hole sample also has a circular 2.49 mm
  // outer boss, but its actual opening is the inner 3.23 mm square prism.
  // Match the openings—not their surrounding reinforcement rings.
  const profiles = [
    { radius: 2.1, kind: 'hole' },
  ]
  const detected = []
  const pointIsInsideSolid = async (point) => {
    const ray = new Ray(point, new Vector3(.913, .371, .167).normalize())
    await yieldIfNeeded()
    const distances = boundsTree.raycast(ray, DoubleSide).map(hit => hit.distance).filter(distance => distance > 1e-4).sort((a, b) => a - b)
      .filter((distance, index, values) => index === 0 || Math.abs(distance - values[index - 1]) >= 1e-3)
    return distances.length % 2 === 1
  }
  // A shaft hole is established from its four actual inner planes. Two pairs
  // must oppose one another, the pairs must be orthogonal, and their spacing
  // must match the 3.23 mm square from the supplied reference. This avoids
  // mistaking the round reinforcement boss for the shaft opening.
  for (const axisIndex of axisIndices) {
    const planar = [0, 1, 2].filter(value => value !== axisIndex)
    const planeBins = new Map()
    for (let index = 0; index < positions.count; index += 3) {
      if (index % 192 === 0) await yieldIfNeeded(192)
      const vertices = [0, 1, 2].map(offset => new Vector3().fromBufferAttribute(positions, index + offset))
      const normal = vertices[1].clone().sub(vertices[0]).cross(vertices[2].clone().sub(vertices[0])).normalize()
      if (Math.abs(normal.getComponent(axisIndex)) > .12) continue
      const radial = normal.clone().setComponent(axisIndex, 0).normalize()
      const center = vertices[0].clone().add(vertices[1]).add(vertices[2]).multiplyScalar(1 / 3)
      const axialMin = Math.min(...vertices.map(vertex => vertex.getComponent(axisIndex)))
      const axialMax = Math.max(...vertices.map(vertex => vertex.getComponent(axisIndex)))
      if (axialMax - axialMin < .4) continue
      // Canonicalize the plane normal so opposite-facing triangles land in
      // the same orientation bucket, then merge coplanar triangles once.
      if (radial.getComponent(planar[0]) < -1e-6 || (Math.abs(radial.getComponent(planar[0])) <= 1e-6 && radial.getComponent(planar[1]) < 0)) radial.negate()
      const angle = Math.atan2(radial.getComponent(planar[1]), radial.getComponent(planar[0]))
      const projection = center.dot(radial)
      const key = `${Math.round(angle / .04)}:${Math.round(projection / .1)}`
      const plane = planeBins.get(key) ?? { normal: radial, projection: 0, count: 0, axialMin: Infinity, axialMax: -Infinity }
      plane.projection += projection
      plane.count += 1
      plane.axialMin = Math.min(plane.axialMin, axialMin)
      plane.axialMax = Math.max(plane.axialMax, axialMax)
      planeBins.set(key, plane)
    }
    // A real prism wall contains multiple coplanar triangles. Single-triangle
    // planes are curved tessellation noise and make the pair search explode.
    const planes = [...planeBins.values()]
      .filter(plane => plane.count >= 2)
      .map(plane => ({ ...plane, projection: plane.projection / plane.count }))
    const opposingPairs = []
    for (let first = 0; first < planes.length; first += 1) for (let second = first + 1; second < planes.length; second += 1) {
      await yieldIfNeeded()
      const a = planes[first], b = planes[second]
      if (a.normal.dot(b.normal) < .96) continue
      const separation = Math.abs(b.projection - a.projection)
      if (separation < 3.0 || separation > 3.5) continue
      const axialMin = Math.max(a.axialMin, b.axialMin)
      const axialMax = Math.min(a.axialMax, b.axialMax)
      if (axialMax - axialMin < 2.5) continue
      opposingPairs.push({
        normal: a.normal,
        projection: (a.projection + b.projection) / 2,
        axialMin,
        axialMax,
      })
    }
    for (let first = 0; first < opposingPairs.length; first += 1) for (let second = first + 1; second < opposingPairs.length; second += 1) {
      await yieldIfNeeded()
      const a = opposingPairs[first], b = opposingPairs[second]
      if (Math.abs(a.normal.dot(b.normal)) > .12) continue
      const ax = a.normal.getComponent(planar[0]), ay = a.normal.getComponent(planar[1])
      const bx = b.normal.getComponent(planar[0]), by = b.normal.getComponent(planar[1])
      const determinant = ax * by - ay * bx
      if (Math.abs(determinant) < .8) continue
      const local = new Vector3()
      local.setComponent(planar[0], (a.projection * by - ay * b.projection) / determinant)
      local.setComponent(planar[1], (ax * b.projection - a.projection * bx) / determinant)
      const axialMin = Math.max(a.axialMin, b.axialMin), axialMax = Math.min(a.axialMax, b.axialMax)
      const span = axialMax - axialMin
      if (span < 2.5 || span > 30) continue
      local.setComponent(axisIndex, (axialMin + axialMax) / 2)
      if (!geometryBounds.containsPoint(local)) continue
      const faces = new Set()
      for (const plane of planes) [a.normal, b.normal].forEach((normal, basis) => {
        if (Math.abs(plane.normal.dot(normal)) < .96) return
        const offset = plane.projection - local.dot(plane.normal)
        if (Math.abs(offset) >= 1.45 && Math.abs(offset) <= 1.8) faces.add(`${basis}:${Math.sign(offset)}`)
      })
      if (faces.size !== 4 || await pointIsInsideSolid(local)) continue
      if (!detected.some(point => point.kind === 'shaftHole' && point.local.distanceTo(local) < .75)) {
        detected.push({ local, axis: new Vector3().setComponent(axisIndex, 1), up: a.normal.clone(), kind: 'shaftHole', span })
      }
    }
  }
  for (const axisIndex of axisIndices) {
    for (const profile of profiles) {
      const bins = new Map()
      for (let index = 0; index < positions.count; index += 3) {
        if (index % 192 === 0) await yieldIfNeeded(192)
        const a = new Vector3().fromBufferAttribute(positions, index)
        const b = new Vector3().fromBufferAttribute(positions, index + 1)
        const c = new Vector3().fromBufferAttribute(positions, index + 2)
        const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize()
        if (Math.abs(normal.getComponent(axisIndex)) > .18) continue
        const radial = normal.clone().setComponent(axisIndex, 0)
        if (radial.lengthSq() < .64) continue
        radial.normalize()
        const triangleCenter = a.clone().add(b).add(c).multiplyScalar(1 / 3)
        const planar = [0, 1, 2].filter(value => value !== axisIndex)
        const angle = Math.round((Math.atan2(radial.getComponent(planar[1]), radial.getComponent(planar[0])) + Math.PI) * 8 / (2 * Math.PI)) % 8
        for (const direction of [-1, 1]) {
          const center = triangleCenter.clone().addScaledVector(radial, profile.radius * direction)
          const key = planar.map(component => Math.round(center.getComponent(component) * 2) / 2).join(',')
          const bin = bins.get(key) ?? { count: 0, axial: 0, axialMin: Infinity, axialMax: -Infinity, angleCounts: new Map(), samples: [], center }
          bin.count += 1
          bin.axial += center.getComponent(axisIndex)
          bin.axialMin = Math.min(bin.axialMin, a.getComponent(axisIndex), b.getComponent(axisIndex), c.getComponent(axisIndex))
          bin.axialMax = Math.max(bin.axialMax, a.getComponent(axisIndex), b.getComponent(axisIndex), c.getComponent(axisIndex))
          bin.angleCounts.set(angle, (bin.angleCounts.get(angle) ?? 0) + 1)
          bin.samples.push({ center: triangleCenter, normal: normal.clone() })
          bins.set(key, bin)
        }
      }
      const clusters = []
      const clusterGrid = new Map()
      for (const bin of bins.values()) {
        await yieldIfNeeded()
        const planar = [0, 1, 2].filter(component => component !== axisIndex)
        const cell = planar.map(component => Math.floor(bin.center.getComponent(component) / 1.25))
        const neighbors = []
        for (let x = -1; x <= 1; x += 1) for (let y = -1; y <= 1; y += 1) neighbors.push(...(clusterGrid.get(`${cell[0] + x}:${cell[1] + y}`) ?? []))
        const nearby = neighbors.find(cluster => cluster.center.clone().setComponent(axisIndex, 0).distanceTo(bin.center.clone().setComponent(axisIndex, 0)) < 1.25)
        if (!nearby) {
          const cluster = { ...bin, angleCounts: new Map(bin.angleCounts) }
          clusters.push(cluster)
          const key = `${cell[0]}:${cell[1]}`
          clusterGrid.set(key, [...(clusterGrid.get(key) ?? []), cluster])
          continue
        }
        const total = nearby.count + bin.count
        nearby.center.multiplyScalar(nearby.count / total).addScaledVector(bin.center, bin.count / total)
        nearby.axial += bin.axial; nearby.count = total
        nearby.axialMin = Math.min(nearby.axialMin, bin.axialMin); nearby.axialMax = Math.max(nearby.axialMax, bin.axialMax)
        bin.angleCounts.forEach((count, angle) => nearby.angleCounts.set(angle, (nearby.angleCounts.get(angle) ?? 0) + count))
        nearby.samples.push(...bin.samples)
      }
      for (const bin of clusters) {
        const span = bin.axialMax - bin.axialMin
        const dominant = [...bin.angleCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4)
        const dominantAngles = new Set(dominant.map(([angle]) => angle))
        const dominance = dominant.reduce((sum, [, count]) => sum + count, 0) / bin.count
        const opposingPairs = [...dominantAngles].filter(angle => dominantAngles.has((angle + 4) % 8)).length / 2
        const matchesProfile = profile.kind === 'hole'
          ? bin.angleCounts.size >= 7 && dominance < .72
          : dominantAngles.size === 4 && opposingPairs >= 2 && dominance >= .68
        if (bin.count < 24 || span < 2.5 || span > 30 || !matchesProfile) continue
        const local = bin.center.clone(); local.setComponent(axisIndex, bin.axial / bin.count)
        const inwardSamples = bin.samples.filter(sample => {
          const towardCenter = local.clone().sub(sample.center).setComponent(axisIndex, 0)
          return towardCenter.lengthSq() > .25 && Math.abs(towardCenter.normalize().dot(sample.normal)) > .45
        })
        if (inwardSamples.length / bin.samples.length < .72 || await pointIsInsideSolid(local)) continue
        const up = profile.kind === 'shaftHole' ? inwardSamples[0].normal.clone().setComponent(axisIndex, 0).normalize() : null
        const candidate = { local, axis: new Vector3().setComponent(axisIndex, 1), up, kind: profile.kind, span }
        const duplicateIndex = detected.findIndex(point => point.local.distanceTo(local) < 1.2)
        if (duplicateIndex < 0) detected.push(candidate)
        else if (candidate.kind === 'shaftHole' || candidate.span < detected[duplicateIndex].span) detected[duplicateIndex] = candidate
      }
    }
  }
  const surroundedBySolid = async candidate => {
    const axis = candidate.axis.clone().normalize()
    const first = new Vector3(1, 0, 0)
    if (Math.abs(first.dot(axis)) > .85) first.set(0, 1, 0)
    first.addScaledVector(axis, -first.dot(axis)).normalize()
    const second = axis.clone().cross(first).normalize()
    const ringRadius = candidate.kind === 'shaftHole' ? 2.15 : 2.75
    let solidSamples = 0
    for (let index = 0; index < 12; index += 1) {
      const angle = index * Math.PI * 2 / 12
      const sample = candidate.local.clone().addScaledVector(first, Math.cos(angle) * ringRadius).addScaledVector(second, Math.sin(angle) * ringRadius)
      if (await pointIsInsideSolid(sample)) solidSamples += 1
    }
    // Verify the void continues through the wall rather than ending in a
    // pocket or merely sitting beside a curved exterior surface.
    const halfDepth = candidate.span * .35
    const throughVoid = !await pointIsInsideSolid(candidate.local.clone().addScaledVector(axis, halfDepth))
      && !await pointIsInsideSolid(candidate.local.clone().addScaledVector(axis, -halfDepth))
    return solidSamples >= 9 && throughVoid
  }
  const preliminary = detected.filter(candidate => candidate.kind === 'shaftHole' || !detected.some(shaft => shaft.kind === 'shaftHole' && shaft.local.distanceTo(candidate.local) < 1.2))
  const result = []
  for (const candidate of preliminary) if (await surroundedBySolid(candidate)) result.push(candidate)
  if (!discoverAxes) return result

  // Holes are not restricted to the model's principal axes. Build a compact
  // set of arbitrary candidate axes from actual planar face normals, rotate
  // each candidate into the detector's Z frame, then transform hits back.
  const normalBins = new Map()
  for (let index = 0; index < positions.count; index += 3) {
    if (index % 192 === 0) await yieldIfNeeded(192)
    const a = new Vector3().fromBufferAttribute(positions, index)
    const b = new Vector3().fromBufferAttribute(positions, index + 1)
    const c = new Vector3().fromBufferAttribute(positions, index + 2)
    const cross = b.clone().sub(a).cross(c.clone().sub(a))
    const area = cross.length() / 2
    if (area < .08) continue
    const normal = cross.normalize()
    if (normal.x < -1e-6 || (Math.abs(normal.x) <= 1e-6 && (normal.y < -1e-6 || (Math.abs(normal.y) <= 1e-6 && normal.z < 0)))) normal.negate()
    if (Math.max(Math.abs(normal.x), Math.abs(normal.y), Math.abs(normal.z)) > .995) continue
    const key = [normal.x, normal.y, normal.z].map(value => Math.round(value / .08)).join(':')
    const bin = normalBins.get(key) ?? { normal: new Vector3(), area: 0 }
    bin.normal.addScaledVector(normal, area); bin.area += area
    normalBins.set(key, bin)
  }
  const arbitraryAxes = [...normalBins.values()]
    .sort((a, b) => b.area - a.area)
    .slice(0, 12)
    .map(bin => bin.normal.normalize())
    .filter((axis, index, axes) => !axes.slice(0, index).some(existing => Math.abs(existing.dot(axis)) > .985))
  const zAxis = new Vector3(0, 0, 1)
  for (const candidateAxis of arbitraryAxes) {
    await yieldIfNeeded(240)
    const toZ = new Quaternion().setFromUnitVectors(candidateAxis, zAxis)
    const fromZ = toZ.clone().invert()
    const rotated = geometry.clone().applyQuaternion(toZ)
    const angled = await detectMeshHoles(rotated, shouldContinue, [2], false)
    for (const candidate of angled) {
      candidate.local.applyQuaternion(fromZ)
      candidate.axis.applyQuaternion(fromZ).normalize()
      candidate.up?.applyQuaternion(fromZ).normalize()
      const duplicate = result.some(existing => existing.local.distanceTo(candidate.local) < 1.2 && Math.abs(existing.axis.dot(candidate.axis)) > .96)
      if (!duplicate) result.push(candidate)
    }
    rotated.dispose()
  }
  return result
}
const orderedAxes = (dimensions) => dimensions.map((value, axis) => ({ value, axis })).sort((a, b) => a.value - b.value).map(entry => entry.axis)
const principalAxes = (positions) => {
  const mean = new Vector3()
  for (let i = 0; i < positions.count; i += 1) mean.add(new Vector3(positions.getX(i), positions.getY(i), positions.getZ(i)))
  mean.multiplyScalar(1 / positions.count)
  const matrix = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]
  for (let i = 0; i < positions.count; i += 1) {
    const v = [positions.getX(i) - mean.x, positions.getY(i) - mean.y, positions.getZ(i) - mean.z]
    for (let row = 0; row < 3; row += 1) for (let column = row; column < 3; column += 1) matrix[row][column] += v[row] * v[column]
  }
  matrix[1][0] = matrix[0][1]; matrix[2][0] = matrix[0][2]; matrix[2][1] = matrix[1][2]
  const vectors = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]
  for (let pass = 0; pass < 18; pass += 1) {
    let p = 0; let q = 1
    if (Math.abs(matrix[0][2]) > Math.abs(matrix[p][q])) { p = 0; q = 2 }
    if (Math.abs(matrix[1][2]) > Math.abs(matrix[p][q])) { p = 1; q = 2 }
    if (Math.abs(matrix[p][q]) < 1e-8) break
    const angle = .5 * Math.atan2(2 * matrix[p][q], matrix[q][q] - matrix[p][p])
    const c = Math.cos(angle); const s = Math.sin(angle)
    for (let k = 0; k < 3; k += 1) {
      const mkp = matrix[k][p]; const mkq = matrix[k][q]
      matrix[k][p] = c * mkp - s * mkq; matrix[k][q] = s * mkp + c * mkq
    }
    for (let k = 0; k < 3; k += 1) {
      const mpk = matrix[p][k]; const mqk = matrix[q][k]
      matrix[p][k] = c * mpk - s * mqk; matrix[q][k] = s * mpk + c * mqk
      const vkp = vectors[k][p]; const vkq = vectors[k][q]
      vectors[k][p] = c * vkp - s * vkq; vectors[k][q] = s * vkp + c * vkq
    }
  }
  return [0, 1, 2].map(index => ({ value: matrix[index][index], vector: new Vector3(vectors[0][index], vectors[1][index], vectors[2][index]).normalize() })).sort((a, b) => a.value - b.value).map(entry => entry.vector)
}
const visualDimensions = (item) => {
  const [short, middle, long] = orderedAxes(item.dimensions)
  return isUprightPart(item)
    ? [item.dimensions[middle], item.dimensions[long], item.dimensions[short]]
    : [item.dimensions[long], item.dimensions[short], item.dimensions[middle]]
}
export const partGroundHeight = (item) => visualDimensions(item)[1] * item.scale / 2
// oxlint-disable-next-line react/only-export-components -- shared geometry for placement and rendering
export const connectionPoints = (item, pins) => {
  item = { ...item, name: geometryNames.get(item.model) ?? item.name }
  const rotation = new Quaternion().setFromEuler(new Euler(...(item.rotation ?? [0, 0, 0]), 'XYZ'))
  const renderedLength = visualDimensions(item)[1] * item.scale
  const worldPoint = (local, axis, hitLocal = local, kind = null, span = null, up = null, alignmentLocal = local) => {
    const localAxis = axis.clone().normalize()
    const worldAxis = localAxis.clone().applyQuaternion(rotation).normalize()
    const localUp = (up?.clone() ?? snapReferenceForAxis(localAxis)).projectOnPlane(localAxis).normalize()
    const worldUp = localUp.lengthSq() > .0001 ? localUp.applyQuaternion(rotation).projectOnPlane(worldAxis).normalize() : null
    return {
      local,
      alignmentLocal,
      kind,
      span,
      up: worldUp,
      axis: worldAxis,
      position: new Vector3(...item.position).add(local.clone().applyQuaternion(rotation)),
      hitPosition: new Vector3(...item.position).add(hitLocal.clone().applyQuaternion(rotation)),
      alignmentPosition: new Vector3(...item.position).add(alignmentLocal.clone().applyQuaternion(rotation)),
    }
  }
  const authored = manualSnapCatalog[item.model]
  if (authored?.length) return authored
    .filter(point => pins ? isMaleSnapType(point.type) : !isMaleSnapType(point.type))
    .map(point => worldPoint(
      new Vector3(...point.position),
      new Vector3(...point.axis).normalize(),
      new Vector3(...point.position),
      point.type,
      point.depth ?? PLATE_STEP,
      point.up ? new Vector3(...point.up) : null,
    ))
  // Legacy standoff accessory meshes are receivers, not split-pin bodies.
  // These bore axes are registered from matching CAD and checked against the
  // normalized STL; the End connector's cross-hole is measured directly.
  const cad = standoffConnectorHoles[item.model] ?? officialCadSnapPoints[item.model]
  if (cad?.length) {
    const points = cad.filter(point => pins ? isMaleSnapType(point.type) : !isMaleSnapType(point.type)).map(point => {
    const local = new Vector3(...point.position).multiplyScalar(item.scale)
    const alignment = point.alignmentPosition ? new Vector3(...point.alignmentPosition).multiplyScalar(item.scale) : local
    const span = !pins && flatGridSpec(item) && Math.abs(point.axis[1]) > .995 ? visualDimensions(item)[1] * item.scale : point.depth * item.scale
    return worldPoint(local, new Vector3(...point.axis), local, point.type, span, point.up ? new Vector3(...point.up) : null, alignment)
    })
    // A motor snap shaft also has a square drive section. Discovering its
    // round locking prongs must not hide the existing drive-shaft ends.
    if (pins && /Pitch.*Shaft/i.test(item.name)) for (const side of [-1,1]) {
      const axis = new Vector3(0,side,0),tip=axis.clone().multiplyScalar(renderedLength/2)
      const alignment = SHAFT_STOP_PLANES_MM[item.model] === undefined ? tip : new Vector3(0,SHAFT_STOP_PLANES_MM[item.model]*item.scale,0)
      points.push(worldPoint(tip,axis,tip,'shaft',null,null,alignment))
    }
    return points
  }
  // Imported meshes have their own origin and orientation. Measurements from
  // an older, same-named model must never override their actual hole locations.
  const official = item.model?.includes('/official-iq-')
  if (official && !pins && isMaleConnector(item)) return []
  if (official && !pins && (!flatGridSpec(item) || item.model === '/models/catalog/official-iq-12x12-plate-228-2500-059.stl') && officialSnapPoints[item.model]?.length) return cleanedGeneratedPoints(item, false).map(point => {
    const local = point.local.clone().multiplyScalar(item.scale)
    const span = flatGridSpec(item) ? visualDimensions(item)[1] * item.scale : point.span * item.scale
    return worldPoint(local, point.axis, local, point.kind, span, point.up)
  })
  if (!official && pins && NAMED_MALE_POINTS[item.name]) return NAMED_MALE_POINTS[item.name].map(point => worldPoint(point.local, point.axis, point.local, point.kind, point.span, point.up, point.alignmentLocal))
  if (pins && isCatalogConnector(item)) {
    // Contact planes and axes measured from the normalized STL collar rings.
    // Picking uses the exposed tip; fitting uses the physical shoulder.
    return (connectorContacts[item.model] ?? []).map(point => {
      const tip = new Vector3(...point.tip).multiplyScalar(item.scale)
      const shoulder = new Vector3(...point.shoulder).multiplyScalar(item.scale)
      return worldPoint(tip, new Vector3(...point.axis), tip, 'pin', tip.distanceTo(shoulder), null, shoulder)
    })
  }
  if (pins && isStandoff(item)) {
    // Standoffs lie along their rendered long axis. Both tips are usable male
    // snap points, unlike pins and shafts whose authored upright axis is Y.
    const authoredPlanes = STANDOFF_PLANES_MM[item.model]
    const width = visualDimensions(item)[0] * item.scale
    return [-1, 1].map(direction => {
      const axis = new Vector3(direction, 0, 0)
      const tipDistance = authoredPlanes ? authoredPlanes.tip * item.scale : width / 2
      const shoulderDistance = authoredPlanes ? authoredPlanes.shoulder * item.scale : width / 2 - PIN_PRONG_LENGTH
      const tip = axis.clone().multiplyScalar(tipDistance)
      const shoulder = axis.clone().multiplyScalar(shoulderDistance)
      return worldPoint(tip, axis, tip, 'pin', null, null, shoulder)
    })
  }
  if (pins && isMaleConnector(item)) {
    const axis = new Vector3(0, 1, 0)
    return [-1, 1].map(direction => {
      // Use the actual rendered ends for every loose pin and shaft.  The old
      // plate-thickness shortcut gave every pin the same imaginary length.
      const offset = direction * renderedLength / 2
      const tipAxis = axis.clone().multiplyScalar(direction)
      const tip = axis.clone().multiplyScalar(offset)
      let alignmentLocal = tip
      if (isPinPart(item)) {
        const planes = PIN_COLLAR_PLANES_MM[item.name]
        alignmentLocal = planes ? axis.clone().multiplyScalar(planes[direction < 0 ? 0 : 1] * item.scale) : tip.clone().addScaledVector(tipAxis, -PIN_PRONG_LENGTH)
      }
      else if (SHAFT_STOP_PLANES_MM[item.model] !== undefined) alignmentLocal = axis.clone().multiplyScalar(SHAFT_STOP_PLANES_MM[item.model] * item.scale)
      return worldPoint(tip, tipAxis, tip, isShaftConnector(item) ? 'shaft' : 'pin', tip.distanceTo(alignmentLocal), null, alignmentLocal)
    }).filter(point => point.kind !== 'pin' || point.position.distanceTo(point.alignmentPosition) > sceneMm(.5))
  }
  if (pins && hasBuiltInPins(item)) {
    if (/traction link/i.test(item.name)) {
      // Measured from the normalized STL: two prongs on the same +Z face.
      // Keep the small mesh-axis tilt and the actual collar contact planes;
      // the opposite face is the rubber tread, not another pair of pins.
      const axis = new Vector3(-.0014362045, .0017213598, .9999974871).normalize()
      return [
        [-6.3513451, .00692993, -.44072351],
        [6.34863954, -.00367247, -.42246545],
      ].map(center => {
        const shoulder = new Vector3(...center).multiplyScalar(item.scale)
        const span = 5.25 * item.scale
        const tip = shoulder.clone().addScaledVector(axis, span)
        return worldPoint(tip, axis, tip, 'pin', span, null, shoulder)
      })
    }
    if (/intake flap/i.test(item.name)) {
      const halfThickness = Math.max(.07, (visualDimensions(item)[1] * item.scale) / 2)
      return [-1, 1].flatMap(side => centeredPitchPositions(2).map(z => {
        const axis = new Vector3(0, side, 0)
        const face = new Vector3(0, side * halfThickness, z)
        const tip = face.clone().addScaledVector(axis, PIN_PRONG_LENGTH * .8)
        return worldPoint(tip, axis, tip, 'pin', PIN_PRONG_LENGTH * .8, null, face)
      }))
    }
    return (CONNECTOR_PIN_TIPS[connectorNumber(item)] ?? []).map(([side, along, edge, y = 0]) => {
      const axis = side === '-x' ? new Vector3(-1, 0, 0) : side === '+x' ? new Vector3(1, 0, 0) : side === '-z' ? new Vector3(0, 0, -1) : new Vector3(0, 0, 1)
      const face = side.endsWith('x') ? new Vector3(edge, y, along) : new Vector3(along, y, edge)
      const local = face.clone().multiplyScalar(item.scale)
      const alignmentLocal = local.clone().addScaledVector(axis, -PIN_PRONG_LENGTH / 2)
      return worldPoint(local, axis, local, 'pin', PIN_PRONG_LENGTH, null, alignmentLocal)
    })
  }
  // Do not expose generated male snap points for arbitrary parts.  The
  // geometry detector is useful for receiving holes and for the isolated
  // connector catalog, but on beams and decorative parts it routinely mistakes
  // ribs, bevels, and bosses for "pins".
  if (pins || isMaleConnector(item)) return []
  const generatedReceivers = cleanedGeneratedPoints(item, false)
  if (generatedReceivers.length && shouldPreferGeneratedReceivers(item)) return generatedReceivers.map(point => {
    const local = point.local.clone().multiplyScalar(item.scale)
    if (/^[12][×x]\d+ Beam$/i.test(item.name) && Math.abs(point.axis.y) > .995) {
      // Detected hole walls end at the recess, inside the beam. Assembly
      // contact faces must use the complete beam body, not the recess depth.
      local.y = 0
      return worldPoint(local, point.axis, local, point.kind, visualDimensions(item)[1] * item.scale, point.up)
    }
    return worldPoint(local, point.axis, local, point.kind, point.span * item.scale, point.up)
  })
  const trustedReceivers = trustedReceiverTemplates(item)
  if (trustedReceivers) return trustedReceivers.map(point => worldPoint(point.local, point.axis, point.local, point.kind, point.span, point.up))
  const geometryHoles = generatedReceivers
  if (geometryHoles?.length) return geometryHoles.map(point => worldPoint(point.local.clone().multiplyScalar(item.scale), point.axis, point.local.clone().multiplyScalar(item.scale), point.kind, point.span * item.scale, point.up))
  return []
}

// oxlint-disable-next-line react/only-export-components -- shared with the manual snap-point editor so it sees the exact rendered orientation
export function normalizePartGeometry(geometry, name, path) {
    name = geometryNames.get(path) ?? name
    const clone = geometry.clone()
    const positions = clone.attributes.position
    // Official grid parts are already axis-aligned. PCA weights the mesh's
    // tessellation, so it can tilt even a square beam away from its hole grid.
    if (isElectronicPart({ name }) || /\bplastic sheet$/i.test(name) || (path?.includes('/official-iq-') && flatGridSpec({ name }))) {
      clone.computeBoundingBox()
      const size = new Vector3(); clone.boundingBox.getSize(size)
      const [shortAxis, middleAxis, longAxis] = orderedAxes(size.toArray())
      for (let index = 0; index < positions.count; index += 1) {
        const point = new Vector3(positions.getX(index), positions.getY(index), positions.getZ(index))
        positions.setXYZ(index, point.getComponent(longAxis), point.getComponent(shortAxis), point.getComponent(middleAxis) * (/plastic sheet/i.test(name) && ((longAxis-shortAxis)*(shortAxis-middleAxis)*(longAxis-middleAxis)>0) ? -1 : 1))
      }
      positions.needsUpdate = true
      clone.center(); clone.computeVertexNormals(); clone.computeBoundingBox(); clone.computeBoundingSphere()
      return clone
    }
    if (isCornerConnectorPart({ name, model: path })) {
      // The connector source sheet uses X/Y for the hole grid and Z for its
      // thickness. Some source meshes are authored diagonally, so square their
      // actual hole grid before mapping that plane onto the workspace floor.
      const yaw = connectorYaw({ model: path })
      const cosine = Math.cos(yaw); const sine = Math.sin(yaw)
      for (let index = 0; index < positions.count; index += 1) {
        const x = positions.getX(index); const y = positions.getY(index); const z = positions.getZ(index)
        const alignedX = x * cosine - y * sine
        const alignedY = x * sine + y * cosine
        positions.setXYZ(index, alignedX, z, -alignedY)
      }
      positions.needsUpdate = true
      clone.center(); clone.computeVertexNormals(); clone.computeBoundingBox(); clone.computeBoundingSphere()
      return clone
    }
    if (needsAuthoredFlatAxes({ name })) {
      for (let index = 0; index < positions.count; index += 1) {
        const x = positions.getX(index); const y = positions.getY(index); const z = positions.getZ(index)
        positions.setXYZ(index, x, z, -y)
      }
      positions.needsUpdate = true
      clone.center(); clone.computeVertexNormals(); clone.computeBoundingBox(); clone.computeBoundingSphere()
      return clone
    }
    const [short, middle, long] = principalAxes(positions)
    if (long.clone().cross(middle).dot(short) < 0) short.negate()
    const pin = isUprightPart({ name })
    for (let index = 0; index < positions.count; index += 1) {
      const point = new Vector3(positions.getX(index), positions.getY(index), positions.getZ(index))
      if (pin) positions.setXYZ(index, point.dot(middle), point.dot(long), point.dot(short))
      else positions.setXYZ(index, point.dot(long), point.dot(short), point.dot(middle))
    }
    positions.needsUpdate = true
    clone.center()
    clone.computeVertexNormals()
    clone.computeBoundingBox()
    clone.computeBoundingSphere()
    return clone
}

function STLPart({ path, name, color, scale = 0.025, opacity = 1, roughness = .38, metalness = .03, interactive = true, edgeColor = null, detectHoles = false }) {
  const geometry = useLoader(STLLoader, path)
  const normalized = useMemo(() => normalizePartGeometry(geometry, name, path), [geometry, name, path])
  useEffect(() => {
    if (!detectHoles || meshHolePoints.has(path)) return undefined
    meshHoleConsumers.set(path, (meshHoleConsumers.get(path) ?? 0) + 1)
    // Hole analysis is deliberately lazy and idle-scheduled. Running every
    // STL scan synchronously while the workspace mounts freezes the page.
    const analyze = () => {
      if (meshHolePoints.has(path) || meshHoleAnalysisPromises.has(path)) return
      const task = meshHoleAnalysisQueue.then(async () => {
        const isNeeded = () => (meshHoleConsumers.get(path) ?? 0) > 0
        if (!isNeeded()) return
        // Arbitrary-axis discovery is intentionally excluded from the live
        // workspace. On production STLs it can take seconds per model and
        // leaves Snap with an empty cache. Angled results belong in the
        // precomputed catalog; the live pass must return immediately.
        const points = await detectMeshHoles(normalized, isNeeded, [0, 1, 2], false)
        if (isNeeded()) meshHolePoints.set(path, points)
      })
      const analysis = task
        .catch(error => { if (error.message !== 'hole-analysis-cancelled') throw error })
        .finally(() => meshHoleAnalysisPromises.delete(path))
      meshHoleAnalysisPromises.set(path, analysis)
      meshHoleAnalysisQueue = analysis.catch(() => undefined)
    }
    const idleId = window.requestIdleCallback?.(analyze, { timeout: 1200 })
    const timeoutId = idleId === undefined ? window.setTimeout(analyze, 16) : null
    return () => {
      const consumers = (meshHoleConsumers.get(path) ?? 1) - 1
      if (consumers > 0) meshHoleConsumers.set(path, consumers)
      else meshHoleConsumers.delete(path)
      if (idleId !== undefined) window.cancelIdleCallback?.(idleId)
      if (timeoutId !== null) window.clearTimeout(timeoutId)
    }
  }, [normalized, path, detectHoles])
  return (
    <mesh geometry={normalized} scale={scale} castShadow={opacity === 1} receiveShadow={opacity === 1} raycast={partRaycast(interactive)}>
      <meshStandardMaterial color={color} roughness={roughness} metalness={metalness} transparent={opacity < 1} opacity={opacity} depthWrite={opacity >= .8} />
      {edgeColor && <Edges color={edgeColor} threshold={24} />}
    </mesh>
  )
}

export function PartModel({ model, name, color, scale, opacity, interactive, edgeColor, detectHoles, category, material, colorOverride }) {
  const appearance=partAppearance({model,name,color,opacity,category,material,colorOverride})
  return <STLPart path={model} name={name} color={appearance.color} scale={scale} opacity={appearance.opacity} roughness={appearance.roughness} metalness={appearance.metalness} interactive={interactive} edgeColor={edgeColor} detectHoles={detectHoles} />
}

function PlacementController({ active, onPreview, onPlace }) {
  const viewCube=useViewCube()
  const { camera, gl } = useThree()
  const pointerDown = useRef(null)
  const updatePreview = useEffectEvent(point => onPreview(point))
  const commitPlacement = useEffectEvent(point => onPlace(point))
  useEffect(() => {
    const canvas = gl.domElement
    const groundPoint = (event) => {
      const bounds = canvas.getBoundingClientRect()
      const pointer = new Vector2(((event.clientX - bounds.left) / bounds.width) * 2 - 1, -((event.clientY - bounds.top) / bounds.height) * 2 + 1)
      const ray = new Raycaster()
      ray.setFromCamera(pointer, camera)
      return ray.ray.intersectPlane(new Plane(new Vector3(0, 1, 0), 0), new Vector3())
    }
    const preview = (event) => {
      if (pointerDown.current && Math.hypot(event.clientX - pointerDown.current.x, event.clientY - pointerDown.current.y) > 4) pointerDown.current.dragged = true
      if (!active || event.buttons) return
      const point = groundPoint(event)
      if (point) updatePreview(point)
    }
    const down = (event) => { const bounds=canvas.getBoundingClientRect(); pointerDown.current = active && !(viewCube && inViewCube(event.clientX-bounds.left,event.clientY-bounds.top)) && event.button === 0 && event.isPrimary !== false ? { id: event.pointerId, x: event.clientX, y: event.clientY } : null }
    const place = (event) => {
      if (!active || !pointerDown.current || pointerDown.current.id !== event.pointerId) return
      const moved = Math.hypot(event.clientX - pointerDown.current.x, event.clientY - pointerDown.current.y)
      const dragged = pointerDown.current.dragged
      pointerDown.current = null
      if (dragged || moved > 4 || event.target !== canvas) return
      const point = groundPoint(event)
      if (point) commitPlacement(point)
    }
    const cancel = () => { pointerDown.current = null }
    canvas.addEventListener('pointercancel', cancel)
    window.addEventListener('blur', cancel)
    canvas.addEventListener('pointermove', preview, true)
    canvas.addEventListener('pointerdown', down, true)
    window.addEventListener('pointerup', place, true)
    return () => {
      cancel()
      canvas.removeEventListener('pointercancel', cancel)
      window.removeEventListener('blur', cancel)
      canvas.removeEventListener('pointermove', preview, true)
      canvas.removeEventListener('pointerdown', down, true)
      window.removeEventListener('pointerup', place, true)
    }
  }, [active, camera, gl, viewCube])
  return null
}

function AttachmentPickController({ active, items, onSelect }) {
  const { scene } = useThree()
  const pick = (ray, select) => {
    if (!select) return
    const caster = new Raycaster(); caster.ray.copy(ray)
    for (const hit of caster.intersectObjects(scene.children, true)) {
      let node = hit.object, id
      while (node) { id ||= node.userData?.geometryPartId || node.userData?.selectablePartId; node = node.parent }
      if (id && items.some(item => item.id === id && !item.ghost)) { onSelect(id, false, hit.point.toArray()); return }
    }
  }
  return <LevelPickController active={active} onProbe={pick} />
}

function LevelPickController({ active, onProbe }) {
  const viewCube=useViewCube()
  const { camera, gl } = useThree()
  const probe = useEffectEvent((event, select = false) => {
    if (!active) return
    const bounds = gl.domElement.getBoundingClientRect()
    if(viewCube && inViewCube(event.clientX-bounds.left,event.clientY-bounds.top))return
    const pointer = new Vector2(((event.clientX - bounds.left) / bounds.width) * 2 - 1, -((event.clientY - bounds.top) / bounds.height) * 2 + 1)
    const raycaster = new Raycaster()
    raycaster.setFromCamera(pointer, camera)
    onProbe(raycaster.ray, select, camera, bounds.height)
  })
  useEffect(() => {
    const canvas = gl.domElement
    let press = null
    const move = event => {
      if (press && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 5) press.dragged = true
      if (!event.buttons) probe(event, false)
    }
    const down = event => {
      if (press) { press = null; return }
      if (active && event.button === 0 && event.isPrimary !== false) press = { id: event.pointerId, x: event.clientX, y: event.clientY, dragged: false }
    }
    const up = event => {
      const start = press
      press = null
      if (start && start.id === event.pointerId && !start.dragged && Math.hypot(event.clientX - start.x, event.clientY - start.y) <= 5 && event.target === canvas) probe(event, true)
    }
    const cancel = () => { press = null }
    canvas.addEventListener('pointermove', move, true)
    canvas.addEventListener('pointerdown', down, true)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
    window.addEventListener('blur', cancel)
    return () => {
      canvas.removeEventListener('pointermove', move, true)
      canvas.removeEventListener('pointerdown', down, true)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
      window.removeEventListener('blur', cancel)
    }
  }, [active, gl])
  return null
}

function ArcHandle({ axis, position, rotation, itemRotation, pivotRef, onRotate, onCommit, onDragChange }) {
  const colors = ['#ef5b45', '#25aee4', '#61a84f']
  const handle = useRef()
  const drag = useRef(null)
  const { camera, gl } = useThree()
  const controls = useThree(state => state.controls)
  const toScreen = (point, bounds) => {
    const projected = point.clone().project(camera)
    return {
      x: bounds.left + (projected.x + 1) * bounds.width / 2,
      y: bounds.top + (1 - projected.y) * bounds.height / 2,
    }
  }
  const angleOnProjectedRing = (clientX, clientY, projection) => {
    const x = clientX - projection.center.x
    const y = clientY - projection.center.y
    const determinant = projection.u.x * projection.v.y - projection.u.y * projection.v.x
    if (Math.abs(determinant) < .0001) return null
    const a = (x * projection.v.y - y * projection.v.x) / determinant
    const b = (projection.u.x * y - projection.u.y * x) / determinant
    return Math.atan2(b, a)
  }
  const beginDrag = (event) => {
    event.stopPropagation()
    event.nativeEvent.stopPropagation?.()
    event.nativeEvent.stopImmediatePropagation?.()
    const pivot = pivotRef.current.getWorldPosition(new Vector3())
    const handleRotation = handle.current.getWorldQuaternion(new Quaternion())
    const normal = new Vector3(0, 0, 1).applyQuaternion(handleRotation).normalize()
    const helper = Math.abs(normal.y) < .9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0)
    const basisU = helper.cross(normal).normalize()
    const basisV = normal.clone().cross(basisU).normalize()
    const bounds = gl.domElement.getBoundingClientRect()
    const center = toScreen(pivot, bounds)
    const projectedU = toScreen(pivot.clone().add(basisU), bounds)
    const projectedV = toScreen(pivot.clone().add(basisV), bounds)
    const projection = {
      center,
      u: { x: projectedU.x - center.x, y: projectedU.y - center.y },
      v: { x: projectedV.x - center.x, y: projectedV.y - center.y },
    }
    const startingPointerAngle = angleOnProjectedRing(event.nativeEvent.clientX, event.nativeEvent.clientY, projection)
    if (startingPointerAngle === null) return
    drag.current = {
      pointerId: event.pointerId,
      projection,
      previousAngle: startingPointerAngle,
      accumulated: 0,
      rotation: [...itemRotation],
      quaternion: new Quaternion().setFromEuler(new Euler(...itemRotation, 'XYZ')),
      next: [...itemRotation],
    }
    if (controls) controls.enabled = false
    event.nativeEvent.target.setPointerCapture?.(event.pointerId)
    onDragChange(true, axis, itemRotation[axis])
  }
  const moveDrag = (clientX, clientY) => {
    if (!drag.current) return
    const currentAngle = angleOnProjectedRing(clientX, clientY, drag.current.projection)
    if (currentAngle === null) return
    let delta = currentAngle - drag.current.previousAngle
    if (delta > Math.PI) delta -= Math.PI * 2
    if (delta < -Math.PI) delta += Math.PI * 2
    drag.current.accumulated += delta
    drag.current.previousAngle = currentAngle
    const snap = Math.PI / 36
    const angle = Math.round(drag.current.accumulated / snap) * snap
    if (Math.abs(angle - (drag.current.appliedAngle ?? 0)) < .000001) return
    drag.current.appliedAngle = angle
    const localAxis = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)][axis]
    const rotated = drag.current.quaternion.clone().multiply(new Quaternion().setFromAxisAngle(localAxis, angle))
    const result = new Euler().setFromQuaternion(rotated, 'XYZ')
    const next = normalizeRotation([result.x, result.y, result.z])
    drag.current.next = next
    onRotate(next, axis, angle)
  }
  const endDrag = (event) => {
    if (!drag.current) return
    event?.stopPropagation?.()
    const nativeEvent = event?.nativeEvent ?? event
    nativeEvent?.stopPropagation?.()
    nativeEvent?.stopImmediatePropagation?.()
    nativeEvent?.target?.releasePointerCapture?.(drag.current.pointerId)
    onCommit(drag.current.next)
    drag.current = null
    if (controls) controls.enabled = true
    onDragChange(false)
  }
  const moveBeforeOrbit = useEffectEvent((event) => {
    if (!drag.current || drag.current.pointerId !== event.pointerId) return
    event.preventDefault()
    event.stopImmediatePropagation()
    moveDrag(event.clientX, event.clientY)
  })
  const finishAnywhere = useEffectEvent((event) => {
    if (!drag.current || (event.pointerId !== undefined && drag.current.pointerId !== event.pointerId)) return
    endDrag()
  })
  useEffect(() => {
    window.addEventListener('pointermove', moveBeforeOrbit, true)
    window.addEventListener('pointerup', finishAnywhere, true)
    window.addEventListener('pointercancel', finishAnywhere, true)
    window.addEventListener('blur', finishAnywhere)
    window.addEventListener('blur', finishAnywhere)
    return () => {
      window.removeEventListener('pointermove', moveBeforeOrbit, true)
      window.removeEventListener('pointerup', finishAnywhere, true)
      window.removeEventListener('pointercancel', finishAnywhere, true)
      window.removeEventListener('blur', finishAnywhere)
      window.removeEventListener('blur', finishAnywhere)
    }
  }, [])
  return (
    <group ref={handle} userData={{transformHandle:true}} position={position} rotation={rotation} onPointerDown={beginDrag}>
      <mesh>
        <torusGeometry args={[.15, .018, 7, 20, Math.PI * 1.28]} />
        <meshBasicMaterial color={colors[axis]} depthTest={false} transparent opacity={.95} />
      </mesh>
      <mesh position={[-.13, -.075, 0]} rotation={[0, 0, -.65]}>
        <coneGeometry args={[.045, .095, 3]} />
        <meshBasicMaterial color={colors[axis]} depthTest={false} />
      </mesh>
      <mesh>
        <sphereGeometry args={[.24, 16, 12]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  )
}

function RotationGuide({ axis, radius }) {
  const rotations = [[0, Math.PI / 2, 0], [-Math.PI / 2, 0, 0], [0, 0, 0]]
  return (
    <group rotation={rotations[axis]}>
      <mesh renderOrder={20}>
        <torusGeometry args={[radius, .014, 8, 72]} />
        <meshBasicMaterial color="#58c8e7" depthTest={false} transparent opacity={.72} />
      </mesh>
      <mesh renderOrder={19}>
        <ringGeometry args={[radius * .56, radius, 72]} />
        <meshBasicMaterial color="#71cce4" depthTest={false} transparent opacity={.11} side={2} />
      </mesh>
    </group>
  )
}

function VerticalHandle({ position, itemPosition, onMove, onCommit, onDragChange }) {
  const drag = useRef(null)
  const begin = (event) => {
    event.stopPropagation()
    event.nativeEvent.stopImmediatePropagation?.()
    drag.current = { pointerId: event.pointerId, y: event.nativeEvent.clientY, start: itemPosition[1], next: [...itemPosition] }
    onDragChange(true)
  }
  const move = useEffectEvent((event) => {
    if (!drag.current || drag.current.pointerId !== event.pointerId) return
    event.preventDefault()
    event.stopImmediatePropagation()
    const steps = Math.round((drag.current.y - event.clientY) / 12)
    const height = drag.current.start + steps * PLATE_STEP
    if (height === drag.current.next[1]) return
    drag.current.next = [itemPosition[0], height, itemPosition[2]]
    onMove(drag.current.next)
  })
  const finish = useEffectEvent((event) => {
    if (!drag.current || (event.pointerId !== undefined && drag.current.pointerId !== event.pointerId)) return
    onCommit(drag.current.next)
    drag.current = null
    onDragChange(false)
  })
  useEffect(() => {
    window.addEventListener('pointermove', move, true)
    window.addEventListener('pointerup', finish, true)
    window.addEventListener('pointercancel', finish, true)
    window.addEventListener('blur', finish)
    return () => {
      window.removeEventListener('pointermove', move, true)
      window.removeEventListener('pointerup', finish, true)
      window.removeEventListener('pointercancel', finish, true)
      window.removeEventListener('blur', finish)
    }
  }, [])
  return (
    <group position={position} userData={{transformHandle:true}} onPointerDown={begin}>
      <mesh position={[0, .17, 0]}><coneGeometry args={[.1, .2, 4]} /><meshBasicMaterial color="#26343a" depthTest={false} /></mesh>
      <mesh position={[0, -.06, 0]}><cylinderGeometry args={[.018, .018, .3, 8]} /><meshBasicMaterial color="#26343a" depthTest={false} /></mesh>
      <mesh><sphereGeometry args={[.2, 12, 8]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
    </group>
  )
}

function useLocalSelectionBounds(item,geometryRef){
  const [bounds,setBounds]=useState(null)
  useEffect(()=>{
    let frame,attempts=0
    const measure=()=>{
      const root=geometryRef?.current
      root?.updateWorldMatrix(true,true)
      const next=root&&collectPartBounds(root,new Set([item.id]))[item.id]
      if(next)setBounds(next)
      else if(++attempts<120)frame=requestAnimationFrame(measure)
    }
    measure();return()=>cancelAnimationFrame(frame)
  },[geometryRef,item.id,item.model,item.scale])
  const fallback=visualDimensions(item).map(v=>v*item.scale)
  return axisAlignedSelectionBox(bounds?.localMin||fallback.map(v=>-v/2),bounds?.localMax||fallback.map(v=>v/2),item.rotation)
}

function SelectionFrame({ geometryRef, item, angle, draggingAxis, onRotate, onCommit, onDragChange, onMove, onMoveCommit }) {
  const pivot = useRef()
  const frame = useLocalSelectionBounds(item,geometryRef)
  const size = visualDimensions(item).map(value => Math.max(.35, value * item.scale + .2))
  const corners = [-1, 1].flatMap(x => [-1, 1].flatMap(y => [-1, 1].map(z => [x * frame.size[0] / 2, y * frame.size[1] / 2, z * frame.size[2] / 2])))
  const offset = .38
  const guideRadius = Math.max(...size) * .62 + .32
  return (
    <group ref={pivot}>
      <group position={frame.center}>
        <mesh raycast={()=>null}><boxGeometry args={frame.size} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /><Edges color="#21c5ee" lineWidth={2.4} /></mesh>
        {corners.map((position, index) => <mesh key={index} position={position}><boxGeometry args={[.13, .13, .13]} /><meshBasicMaterial color="#ffffff" /><Edges color="#26343a" lineWidth={1.8} /></mesh>)}
      </group>
      <VerticalHandle position={[frame.center[0], frame.center[1] + frame.size[1] / 2 + .75, frame.center[2]]} itemPosition={item.position} onMove={onMove} onCommit={onMoveCommit} onDragChange={(active) => onDragChange(active, -1, 0)} />
      <group rotation={item.rotation}>
        {/* Axis anchors, matching Tinkercad: left end, centered above, right end. */}
        <ArcHandle axis={0} position={[-size[0] / 2 - offset, 0, 0]} rotation={[0, Math.PI / 2, 0]} itemRotation={item.rotation} pivotRef={pivot} onRotate={onRotate} onCommit={onCommit} onDragChange={onDragChange} />
        <ArcHandle axis={2} position={[0, size[1] / 2 + offset, 0]} rotation={[0, 0, 0]} itemRotation={item.rotation} pivotRef={pivot} onRotate={onRotate} onCommit={onCommit} onDragChange={onDragChange} />
        <ArcHandle axis={1} position={[size[0] / 2 + offset, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} itemRotation={item.rotation} pivotRef={pivot} onRotate={onRotate} onCommit={onCommit} onDragChange={onDragChange} />
      </group>
      {Number.isInteger(draggingAxis) && draggingAxis >= 0 && <group rotation={item.rotation}><RotationGuide axis={draggingAxis} radius={guideRadius} /></group>}
      {Number.isInteger(draggingAxis) && draggingAxis >= 0 && <Html center position={[0, guideRadius + .28, 0]} style={{ pointerEvents: 'none' }}>
        <div className="angle-readout dragging">{angle}<small>5° snap</small></div>
      </Html>}
    </group>
  )
}

function SelectionOutline({ item, geometryRef }) {
  const frame=useLocalSelectionBounds(item,geometryRef)
  return <group position={frame.center}><mesh raycast={()=>null}><boxGeometry args={frame.size}/><meshBasicMaterial transparent opacity={0} depthWrite={false}/><Edges color="#21c5ee" lineWidth={2.4}/></mesh></group>
}

function RotateAxisPicker({ item, onPick }) {
  const size = visualDimensions(item).map(value => Math.max(.35, value * item.scale + .2))
  const length = Math.max(...size) * .46 + .42
  const axes = [
    { index: 0, label: 'X', color: '#ff3232', position: [length, 0, 0], rotation: [0, 0, -Math.PI / 2] },
    { index: 1, label: 'Y', color: '#28c76f', position: [0, length, 0], rotation: [0, 0, 0] },
    { index: 2, label: 'Z', color: '#2f6bff', position: [0, 0, length], rotation: [Math.PI / 2, 0, 0] },
  ]
  return (
    <group rotation={item.rotation}>
      <mesh><boxGeometry args={size} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /><Edges color="#21c5ee" lineWidth={2.4} /></mesh>
      {axes.map(axis => <group
        key={axis.label}
        position={axis.position}
        rotation={axis.rotation}
        onPointerDown={event => {
          event.stopPropagation()
          event.nativeEvent.stopImmediatePropagation?.()
          onPick?.(axis.index)
        }}
      >
        <mesh position={[0, .24, 0]} renderOrder={1100}>
          <cylinderGeometry args={[.028, .028, .48, 16]} />
          <meshBasicMaterial color={axis.color} depthTest={false} />
        </mesh>
        <mesh position={[0, .54, 0]} renderOrder={1100}>
          <coneGeometry args={[.09, .18, 18]} />
          <meshBasicMaterial color={axis.color} depthTest={false} />
        </mesh>
        <mesh position={[0, .3, 0]} renderOrder={1099}>
          <cylinderGeometry args={[.16, .16, .78, 16]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
        <Html center position={[0, .76, 0]} style={{ pointerEvents: 'none' }}>
          <div style={{ fontFamily: 'monospace', fontWeight: 900, color: axis.color, textShadow: '0 2px 8px white' }}>{axis.label}</div>
        </Html>
      </group>)}
    </group>
  )
}

function MirrorCornerPicker({ item, onPick, geometryRef }) {
  const [measuredBounds, setMeasuredBounds] = useState(null)
  useEffect(() => {
    // Only geometryPartId meshes contribute; selection padding is not geometry.
    let frame, attempts = 0
    const measure = () => {
      const root = geometryRef.current
      root?.updateWorldMatrix(true, true)
      const bounds = root && collectPartBounds(root, new Set([item.id]))[item.id]
      if (bounds) setMeasuredBounds(bounds)
      else if (++attempts < 120) frame = requestAnimationFrame(measure)
    }
    measure()
    return () => cancelAnimationFrame(frame)
  }, [geometryRef, item.id, item.model, item.scale])
  const [hoveredCorner, setHoveredCorner] = useState(null)
  const [armedCorner, setArmedCorner] = useState(null)
  const fallback = visualDimensions(item).map(value => value * item.scale)
  const frame = axisAlignedSelectionBox(measuredBounds?.localMin || fallback.map(v => -v / 2), measuredBounds?.localMax || fallback.map(v => v / 2), item.rotation, 0)
  const size = frame.size
  const boxCenter = frame.center
  const corners = [-1, 1].flatMap(x => [-1, 1].flatMap(y => [-1, 1].map(z => [boxCenter[0] + x * size[0] / 2, boxCenter[1] + y * size[1] / 2, boxCenter[2] + z * size[2] / 2])))
  const axisLength = Math.max(.42, Math.max(...size) * .24)
  const axes = [
    { label: 'X', color: '#ff3232', localAxis: [1, 0, 0], rotation: [0, 0, -Math.PI / 2] },
    { label: 'Y', color: '#28c76f', localAxis: [0, 1, 0], rotation: [0, 0, 0] },
    { label: 'Z', color: '#2f6bff', localAxis: [0, 0, 1], rotation: [Math.PI / 2, 0, 0] },
  ]
  const itemQuaternion = new Quaternion().setFromEuler(new Euler(...item.rotation, 'XYZ'))
  const choose = (corner, axis) => {
    const origin = new Vector3(...corner).add(new Vector3(...item.position))
    const normal = new Vector3(...axis.localAxis).applyQuaternion(itemQuaternion).normalize()
    onPick?.({ origin: origin.toArray(), axis: normal.toArray(), localAxis: axis.localAxis, label: `${axis.label} at corner` })
  }
  const activeCorner = armedCorner ?? hoveredCorner
  return (
    <group>
      <mesh position={boxCenter} raycast={() => null}><boxGeometry args={size} /><meshBasicMaterial transparent opacity={0} /><Edges color="#21c5ee" lineWidth={2.4} /></mesh>
      {corners.map((corner, index) => <group key={index} position={corner}>
        <mesh
          onPointerOver={event => { event.stopPropagation(); setHoveredCorner(index) }}
          onPointerOut={event => { event.stopPropagation(); setHoveredCorner(current => current === index ? null : current) }}
          onPointerDown={event => {
            event.stopPropagation()
            event.nativeEvent.stopImmediatePropagation?.()
            setArmedCorner(index)
          }}
        >
          <boxGeometry args={[.18, .18, .18]} />
          <meshBasicMaterial color={activeCorner === index ? '#ffd400' : '#ffffff'} transparent opacity={activeCorner === index ? .96 : .82} depthTest={false} />
          <Edges color="#26343a" lineWidth={1.8} />
        </mesh>
        {armedCorner === index && <group rotation={item.rotation}>{axes.map(axis => <group
          key={axis.label}
          position={axis.localAxis.map(value => value * axisLength)}
          rotation={axis.rotation}
          onPointerDown={event => {
            event.stopPropagation()
            event.nativeEvent.stopImmediatePropagation?.()
            if (armedCorner !== index) return
            choose(corner, axis)
            setArmedCorner(null)
          }}
        >
          <mesh position={[0, .18, 0]} renderOrder={1120}>
            <cylinderGeometry args={[.022, .022, .36, 14]} />
            <meshBasicMaterial color={axis.color} depthTest={false} />
          </mesh>
          <mesh position={[0, .42, 0]} renderOrder={1120}>
            <coneGeometry args={[.07, .14, 16]} />
            <meshBasicMaterial color={axis.color} depthTest={false} />
          </mesh>
          <mesh position={[0, .24, 0]} renderOrder={1119}>
            <cylinderGeometry args={[.13, .13, .58, 12]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        </group>)}</group>}
      </group>)}
    </group>
  )
}

function PlacedPart({ alignActive, onAlignReference, electronicsMode, item, selected, primary, collective, placementActive, manualSnapActive, rotatePickActive, mirrorPickActive, pickingActive, locked, onSelect, onTransform, onMove, onGizmoDrag, onHoleHover, onRotateAxisPick, onMirrorAxisPick }) {
  const { camera, gl } = useThree()
  const [draggingAxis, setDraggingAxis] = useState(null)
  const [angle, setAngle] = useState('0°')
  const [draftRotation, setDraftRotation] = useState(() => normalizeRotation(item.rotation))
  const moveDrag = useRef(null), geometryRef = useRef(null)
  useEffect(() => { if (draggingAxis === null) setDraftRotation(normalizeRotation(item.rotation)) }, [draggingAxis, item.rotation])
  const rotateFromHandle = (next, axis, dragAngle) => {
    setAngle(`${Math.round(dragAngle * 180 / Math.PI)}°`)
    setDraftRotation(next)
    if (collective) onTransform(item.id, next)
  }
  const commitRotation = (next) => { if (!collective) onTransform(item.id, next) }
  const movePart = (next, options = {}) => onMove(item.id, next.position ?? next, next.rotation ?? null, options)
  const changeDrag = (active, axis) => {
    onGizmoDrag(active)
    setDraggingAxis(active ? axis : null)
    if (active) setAngle('0°')
  }
  const beginMove = (event) => {
    // Picking is committed by the canvas controller on click release, so
    // drags remain available to OrbitControls even over an assembly part.
    if (event.button !== 0 || item.ghost || pickingActive || manualSnapActive) return
    if (alignActive || rotatePickActive || mirrorPickActive) return
    if (locked) {
      return
    }
    if (placementActive || draggingAxis !== null) return
    event.stopPropagation()
    event.nativeEvent.stopPropagation?.()
    event.nativeEvent.stopImmediatePropagation?.()
    const additive = Boolean(event.shiftKey || event.nativeEvent.shiftKey)
    // A press on an already selected part may start a group drag. Defer its
    // click selection until release so it cannot collapse/toggle the group.
    if (!selected) onSelect(item.id, additive, event.point.toArray())
    const plane = new Plane(new Vector3(0, 1, 0), -item.position[1])
    const point = event.ray.intersectPlane(plane, new Vector3())
    if (!point) return
    moveDrag.current = { pointerId: event.pointerId, plane, offset: new Vector3(...item.position).sub(point), startX: event.nativeEvent.clientX, startY: event.nativeEvent.clientY, active: false, selected, additive, point: event.point.toArray() }
  }
  const moveFromScreen = (clientX, clientY) => {
    if (!moveDrag.current) return
    if (!moveDrag.current.active) {
      if (Math.hypot(clientX - moveDrag.current.startX, clientY - moveDrag.current.startY) < 7) return
      moveDrag.current.active = true
      onGizmoDrag(true)
    }
    const bounds = gl.domElement.getBoundingClientRect()
    const pointer = new Vector2(((clientX - bounds.left) / bounds.width) * 2 - 1, -((clientY - bounds.top) / bounds.height) * 2 + 1)
    const ray = new Raycaster()
    ray.setFromCamera(pointer, camera)
    const point = ray.ray.intersectPlane(moveDrag.current.plane, new Vector3())
    if (!point) return
    const proposed = point.add(moveDrag.current.offset)
    const snappedMillimetrePosition = [
      Math.round(proposed.x / MILLIMETRE_STEP) * MILLIMETRE_STEP,
      item.position[1],
      Math.round(proposed.z / MILLIMETRE_STEP) * MILLIMETRE_STEP,
    ]
    movePart(snappedMillimetrePosition)
  }
  const finishMove = (commitClick = false) => {
    if (!moveDrag.current) return
    const wasActive = moveDrag.current.active
    const gesture = moveDrag.current
    moveDrag.current = null
    if (wasActive) onGizmoDrag(false)
    else if (commitClick && gesture.selected) onSelect(item.id, gesture.additive, gesture.point)
  }
  const moveObjectBeforeOrbit = useEffectEvent((event) => {
    if (!moveDrag.current || moveDrag.current.pointerId !== event.pointerId) return
    event.preventDefault()
    event.stopImmediatePropagation()
    moveFromScreen(event.clientX, event.clientY)
  })
  const finishObjectDrag = useEffectEvent((event) => {
    if (!moveDrag.current || (event.pointerId !== undefined && moveDrag.current.pointerId !== event.pointerId)) return
    finishMove(event.type === 'pointerup')
  })
  useEffect(() => {
    window.addEventListener('pointermove', moveObjectBeforeOrbit, true)
    window.addEventListener('pointerup', finishObjectDrag, true)
    window.addEventListener('pointercancel', finishObjectDrag, true)
    window.addEventListener('blur', finishObjectDrag)
    return () => {
      window.removeEventListener('pointermove', moveObjectBeforeOrbit, true)
      window.removeEventListener('pointerup', finishObjectDrag, true)
      window.removeEventListener('pointercancel', finishObjectDrag, true)
      window.removeEventListener('blur', finishObjectDrag)
    }
  }, [])
  const model = (
    <group position={item.position} userData={{selectablePartId:item.id}} onClick={event=>{if(alignActive&&selected&&event.delta<7){event.stopPropagation();onAlignReference(item.id)}}} onPointerDown={beginMove} onPointerMove={event => { if (manualSnapActive && !event.buttons) onHoleHover(event.ray, false, camera, gl.domElement.clientHeight, item.id) }}>
      {selected && !locked && !primary && !manualSnapActive && <SelectionOutline geometryRef={geometryRef} item={item} />}
      {primary && rotatePickActive && <RotateAxisPicker item={{ ...item, rotation: draftRotation }} onPick={onRotateAxisPick} />}
      {mirrorPickActive && !item.ghost && <MirrorCornerPicker geometryRef={geometryRef} item={{ ...item, rotation: draftRotation }} onPick={onMirrorAxisPick} />}
      {primary && !pickingActive && !locked && !manualSnapActive && !alignActive && !rotatePickActive && !mirrorPickActive && <SelectionFrame geometryRef={geometryRef} item={{ ...item, rotation: draftRotation }} angle={angle} draggingAxis={draggingAxis} onRotate={rotateFromHandle} onCommit={commitRotation} onDragChange={changeDrag} onMove={movePart} onMoveCommit={movePart} />}
      <group ref={geometryRef} rotation={draftRotation} userData={{ geometryPartId: item.id }}><PartModel model={item.model} name={item.name} category={item.category} material={item.material} colorOverride={item.colorOverride} color={item.ghost ? '#21c5ee' : electronicsMode && !isElectronicPart({name: geometryNames.get(item.model) ?? item.name}) ? '#92969b' : item.color} scale={item.scale} opacity={item.ghost ? .45 : 1} interactive={!item.ghost} detectHoles={manualSnapActive} /></group>
    </group>
  )
  return model
}

export function AttachmentLoop({ attachment, items, selected, onSelect }) {
  const first = items.find(item => item.id === attachment.firstId)
  const second = items.find(item => item.id === attachment.secondId)
  const curve = useMemo(() => {
    if (!first || !second) return null
    if (attachment.type === 'rubber') return rubberBandCurve(attachment, first, second)
    const firstSocket = connectionPoints(first, false).find(point => point.kind === 'shaftHole')
    const secondSocket = connectionPoints(second, false).find(point => point.kind === 'shaftHole')
    const normal = attachment.type === 'chain' && firstSocket ? firstSocket.axis.clone() : new Vector3(0, 1, 0)
    const a = firstSocket && attachment.type === 'chain' ? firstSocket.position.clone() : new Vector3(...first.position)
    const b = secondSocket && attachment.type === 'chain' ? secondSocket.position.clone() : new Vector3(...second.position)
    const level = (a.dot(normal) + b.dot(normal)) / 2
    a.addScaledVector(normal, level - a.dot(normal)); b.addScaledVector(normal, level - b.dot(normal))
    const direction = b.clone().sub(a).projectOnPlane(normal)
    if (direction.lengthSq() < .01) direction.copy(snapReferenceForAxis(normal))
    direction.normalize()
    const side = direction.clone().cross(normal).normalize()
    const radiusFor = item => {
      const outsideRadius = Math.max(...visualDimensions(item).filter((_, axis) => axis !== 1)) * item.scale / 2
      if (attachment.type === 'chain') {
        const teeth = Number(item.name.match(/(\d+) Tooth Sprocket/i)?.[1])
        // Use the imported model's measured radius for every sprocket size.
        // The ideal tooth-pitch formula is close for 8 teeth but increasingly
        // undersizes the real 16- and 24-tooth VEX parts.
        if (teeth) return outsideRadius
      }
      return Math.max(.16, outsideRadius + .08)
    }
    const ra = radiusFor(first), rb = radiusFor(second), points = []
    for (let index = 0; index <= 8; index += 1) {
      const angle = Math.PI / 2 + index * Math.PI / 8
      points.push(a.clone().add(side.clone().multiplyScalar(Math.sin(angle) * ra)).add(direction.clone().multiplyScalar(Math.cos(angle) * ra)))
    }
    for (let index = 0; index <= 8; index += 1) {
      const angle = -Math.PI / 2 + index * Math.PI / 8
      points.push(b.clone().add(side.clone().multiplyScalar(Math.sin(angle) * rb)).add(direction.clone().multiplyScalar(Math.cos(angle) * rb)))
    }
    const result = new CatmullRomCurve3(points, true, 'centripetal')
    result.planeNormal = normal
    return result
  }, [first, second, attachment])
  if (!curve) return null
  const choose = (event) => { if (!onSelect || event.button !== 0) return; event.stopPropagation(); onSelect(attachment.id) }
  if (attachment.type === 'rubber') return <mesh userData={{attachmentId:attachment.id}} onPointerDown={choose}><tubeGeometry args={[curve, 96, selected ? .055 : .035, 8, true]} /><meshStandardMaterial {...partAppearance({name: 'Silicone Rubber Band', color:selected ? '#21c5ee' : undefined})} /></mesh>
  const chainLink = { model: '/models/catalog/sprockets-and-chain-chain-link-1.stl', name: 'Chain', scale: .025 }
  // The normalized link's Z axis runs from its receiving hole to its snap pin;
  // X is the width across the link. Connect them head-to-tail at half pitch.
  // Neighboring links overlap so one link's pin enters the next link's hole.
  // Their center-to-center advance is half a VEX hole pitch, not the link's
  // nearly 12 mm overall bounding-box length.
  const linkPitch = HOLE_PITCH / 2
  const count = Math.max(8, Math.round(curve.getLength() / linkPitch))
  return <group>
    <mesh userData={{attachmentId:attachment.id}} onPointerDown={choose}>
      <tubeGeometry args={[curve, 96, .105, 8, true]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} />
    </mesh>
    {Array.from({ length: count }, (_, index) => {
    // Offset the linked sequence by half a tooth pitch. Without this phase,
    // the link posts sit on the sprocket teeth instead of placing the openings
    // between adjacent posts over those teeth.
    const t = (index + .5) / count, position = curve.getPointAt(t), tangent = curve.getTangentAt(t).normalize()
    const quaternion = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(
      curve.planeNormal, tangent.clone().cross(curve.planeNormal).normalize(), tangent,
    ))
    return <group key={index} position={position} quaternion={quaternion}><PartModel model={chainLink.model} name={chainLink.name} color={selected ? '#21c5ee' : undefined} scale={chainLink.scale} interactive={false} edgeColor={selected ? '#087f9c' : '#263f91'} /></group>
  })}</group>
}

function ShiftWheelPan({ controls }) {
  const { camera, gl } = useThree()
  useEffect(() => {
    const canvas = gl.domElement
    const pan = (event) => {
      if (!event.shiftKey || !controls.current) return
      event.preventDefault()
      event.stopPropagation()
      const distance = camera.position.distanceTo(controls.current.target)
      const scale = Math.max(.01, distance * .004)
      const right = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0).setY(0)
      const forward = camera.getWorldDirection(new Vector3()).setY(0)
      if (right.lengthSq() < .0001 || forward.lengthSq() < .0001) return
      right.normalize()
      forward.normalize()
      const primaryDelta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY
      const delta = right.multiplyScalar(-primaryDelta * scale).add(forward.multiplyScalar(event.deltaY * scale * .35))
      delta.clampLength(0, 2.8)
      camera.position.add(delta)
      controls.current.target.add(delta)
      controls.current.update()
    }
    canvas.addEventListener('wheel', pan, { passive: false })
    return () => canvas.removeEventListener('wheel', pan)
  }, [camera, controls, gl])
  return null
}

function WorkspaceView({ viewRef, controls }) {
  const { camera, scene } = useThree()
  useEffect(() => {
    if (!viewRef) return
    viewRef.current = () => {
      scene.updateMatrixWorld(true)
      camera.updateMatrixWorld(true)
      const bounds = collectPartBounds(scene)
      return { camera, bounds, target: controls.current?.target.toArray() ?? [0,0,0], reveal(position,radius) {
        if (!controls.current || ghostInView(position,radius,camera)) return
        const previous = controls.current.target.clone()
        const center = previous.clone().add(new Vector3(...position)).multiplyScalar(.5)
        const direction = camera.position.clone().sub(previous).normalize()
        const extent = previous.distanceTo(new Vector3(...position))/2 + radius
        const halfFov = Math.atan(Math.tan(camera.fov*Math.PI/360)*Math.min(1,camera.aspect))
        const distance = Math.max(camera.position.distanceTo(previous), extent/Math.sin(halfFov)*1.4)
        controls.current.target.copy(center)
        controls.current.maxDistance = Math.max(controls.current.maxDistance,distance)
        camera.position.copy(center.addScaledVector(direction,distance))
        controls.current.update()
      } }
    }
    return () => { viewRef.current = null }
  }, [camera, scene, controls, viewRef])
  return null
}

function FocusController({ selected, focusSignal, controls }) {
  const { camera } = useThree()
  const focusSelected = useEffectEvent(() => {
    if (!selected.length || !focusSignal || !controls.current) return
    const target = selected.reduce((sum, item) => sum.add(new Vector3(...item.position)), new Vector3()).multiplyScalar(1 / selected.length)
    const direction = camera.position.clone().sub(controls.current.target).normalize()
    const size = Math.max(...selected.map(item => new Vector3(...item.position).distanceTo(target) + Math.max(...item.dimensions) * item.scale))
    controls.current.target.copy(target)
    camera.position.copy(target.clone().add(direction.multiplyScalar(Math.max(3.5, size * 2.2))))
    controls.current.update()
  })
  useEffect(() => { if (focusSignal) focusSelected() }, [focusSignal])
  return null
}

export default function Builder3D({ alignHoleAnchors=[], onHoleAlign, alignActive=false, alignReference=null, onAlign, onAlignReference, attachmentPickActive = false, electronicsMode = false, sceneOverlay, inspectionMode, onRectangleSelect, onTransformGesture, viewRef, items, groups = [], attachments = [], selectedIds, primaryId, onSelect, onPlace, onTransform, onMove, focusSignal, activePart, manualSnapActive = false, levelPickActive = false, levelConnection = null, onLevelPicked, constraintPickActive = false, constraintPickAxis = null, constraintPickTypes = [], constraintPickOnlyItemIds = null, constraintPickExcludeItemIds = [], onConstraintPick, rotatePickActive = false, rotatePickAngle = 0, onRotateAxisPick, mirrorPickActive = false, onMirrorAxisPick, onManualSnapComplete, onLevelCandidate, locked = false }) {
  const halloween=useSeasonalTheme()
  const xrActive=useVR().active
  const viewCube = useViewCube()
  const automaticSelection = !alignActive && !attachmentPickActive && viewCube && Boolean(onRectangleSelect) && !inspectionMode && !activePart && !manualSnapActive && !levelPickActive && !constraintPickActive && !rotatePickActive && !mirrorPickActive && !locked
  const visibleAttachments = attachments.length ? attachments : (items.attachments ?? [])
  const selectedAttachmentId = items.selectedAttachmentId ?? null
  const onSelectAttachment = items.onSelectAttachment
  const cursor = useMemo(() => activePart ? 'copy' : (rotatePickActive || mirrorPickActive) ? 'crosshair' : 'default', [activePart, rotatePickActive, mirrorPickActive])
  const controls = useRef()
  const [previewPosition, setPreviewPosition] = useState(null)
  const [holeCandidates, setHoleCandidates] = useState([])
  const [levelRegions, setLevelRegions] = useState([])
  const [constraintCandidates, setConstraintCandidates] = useState([])
  const [chosenSnapType, setChosenSnapType] = useState(null)
  const firstSnapCandidate = useRef(null)
  const setGizmoDrag = (active) => {
    onTransformGesture?.(active)
    if (controls.current) {
      controls.current.enabled = !active
      controls.current.enableDamping = !active
    }
  }
  const findHolesOnRay = (ray, select = false, camera = null, viewportHeight = 1) => {
    if (!manualSnapActive) { setHoleCandidates([]); return }
    const candidates = []
    items.forEach(item => [false, true].forEach(pins => connectionPoints(item, pins).forEach(point => {
      const type = point.kind ?? (pins ? 'pin' : 'hole')
      const alignmentPosition = point.alignmentPosition ?? point.position
      const hitPosition = point.hitPosition ?? point.position
      const markerPosition = pins && !isCatalogConnector(item) && (type === 'pin' || type === 'shaft')
        ? alignmentPosition.clone().add(hitPosition).multiplyScalar(.5)
        : hitPosition
      const depth = markerPosition.clone().sub(ray.origin).dot(ray.direction)
      // Keep the picking halo about 18 screen pixels wide regardless of zoom.
      // A fixed world-space radius made distant holes effectively unselectable.
      const pixelRadius = camera?.isPerspectiveCamera
        ? depth * Math.tan(camera.fov * Math.PI / 360) * 36 / Math.max(1, viewportHeight)
        : .14
      const hitRadius = Math.min(.22, Math.max(.08, pixelRadius))
      const screenDistance = Math.sqrt(ray.distanceSqToPoint(markerPosition)) / hitRadius
      if (depth <= 0 || screenDistance > 1) return
      candidates.push({
        itemId: item.id,
        local: point.local.toArray(),
        alignmentLocal: (point.alignmentLocal ?? point.local).toArray(),
        position: markerPosition.toArray(),
        axis: point.axis.toArray(),
        up: point.up?.toArray() ?? null,
        depth,
        screenDistance,
        span: point.span,
        type,
      })
    })))
    candidates.sort((a, b) => a.screenDistance - b.screenDistance || a.depth - b.depth)
    const compatible = chosenSnapType ? candidates.filter(candidate => snapTypesMatch(chosenSnapType, candidate.type)) : candidates
    if (select && compatible.length) {
      chooseSnapCandidate(compatible[0])
      return
    }
    setHoleCandidates(compatible)
  }
  const pickRadiusFor = (camera, depth, viewportHeight, pixels = 40) => camera?.isPerspectiveCamera
    ? depth * Math.tan(camera.fov * Math.PI / 360) * pixels / Math.max(1, viewportHeight)
    : .16
  const findConstraintOnRay = (ray, select = false, camera = null, viewportHeight = 1) => {
    if (!constraintPickActive) { setConstraintCandidates([]); return }
    const allowed = new Set(constraintPickTypes)
    const onlyIds = constraintPickOnlyItemIds ? new Set(constraintPickOnlyItemIds) : null
    const excludeIds = new Set(constraintPickExcludeItemIds)
    const candidates = []
    items.forEach(item => [true, false].forEach(pins => connectionPoints(item, pins).forEach(point => {
      if (onlyIds && !onlyIds.has(item.id)) return
      if (excludeIds.has(item.id)) return
      const type = point.kind ?? (pins ? 'pin' : 'hole')
      if (allowed.size && !allowed.has(type)) return
      const frame = pins ? {
        axis: point.axis.clone(), side: 1,
        position: point.hitPosition ?? point.position,
        markerPosition: point.hitPosition ?? point.position,
      } : receiverPickFrame(point)
      const { axis, side, position, markerPosition } = frame
      if (constraintPickAxis && axis.dot(new Vector3(...constraintPickAxis).normalize()) < .995) return
      const depth = markerPosition.clone().sub(ray.origin).dot(ray.direction)
      const hitRadius = Math.min(.24, Math.max(.08, pickRadiusFor(camera, depth, viewportHeight, 42)))
      const screenDistance = Math.sqrt(ray.distanceSqToPoint(markerPosition)) / hitRadius
      if (depth <= 0 || screenDistance > 1) return
      candidates.push({
        itemId: item.id, local: point.local.toArray(), position: position.toArray(), markerPosition: markerPosition.toArray(),
        alignmentPosition: (pins ? (point.alignmentPosition ?? point.position) : frame.alignmentPosition).toArray(),
        axis: axis.toArray(), span: point.span, type, depth, screenDistance, side,
      })
    })))
    candidates.sort((a, b) => a.screenDistance - b.screenDistance || a.depth - b.depth)
    setConstraintCandidates(candidates.slice(0, 4))
    if (select && candidates[0]) onConstraintPick?.(candidates[0])
  }
  const closestRaySegment = (ray, start, end) => {
    const u = end.clone().sub(start)
    const v = ray.direction.clone().normalize()
    const w0 = start.clone().sub(ray.origin)
    const a = u.dot(u)
    const b = u.dot(v)
    const c = v.dot(v)
    const d = u.dot(w0)
    const e = v.dot(w0)
    const denom = a * c - b * b
    const unclamped = denom < 1e-6 ? 0 : (b * e - c * d) / denom
    const segmentT = Math.max(0, Math.min(1, unclamped))
    const rayT = Math.max(0, (b * segmentT + e) / c)
    const segmentPoint = start.clone().addScaledVector(u, segmentT)
    const rayPoint = ray.origin.clone().addScaledVector(v, rayT)
    return { point: segmentPoint, distance: segmentPoint.distanceTo(rayPoint), depth: rayT, segmentT }
  }
  const shaftRegions = () => {
    if (levelConnection?.entry && Number.isFinite(levelConnection.minDistance) && Number.isFinite(levelConnection.maxDistance)) {
      const axis = new Vector3(...levelConnection.axis).normalize(), entry = new Vector3(...levelConnection.entry)
      const stops = levelStops(levelConnection.minDistance, levelConnection.maxDistance, levelConnection.step, levelConnection.validRanges)
      if (!stops.length) return []
      return [{ itemId: levelConnection.targetId, start: entry.clone().addScaledVector(axis, stops[0]), end: entry.clone().addScaledVector(axis, stops.at(-1)), axis, span: stops.at(-1) - stops[0], stops: stops.map(distance => entry.clone().addScaledVector(axis, distance)) }]
    }
    const connectedIds = new Set([levelConnection?.targetId].filter(Boolean))
    return items.filter(item => !connectedIds.size || connectedIds.has(item.id)).flatMap(item => {
    const shaftPoints = connectionPoints(item, true).filter(point => (point.kind ?? '') === 'shaft')
    if (shaftPoints.length >= 2) {
      let best = null
      shaftPoints.forEach((a, index) => shaftPoints.slice(index + 1).forEach(b => {
        const distance = a.hitPosition.distanceTo(b.hitPosition)
        if (!best || distance > best.distance) best = { a, b, distance }
      }))
      if (best?.distance > .05) {
        const start = best.a.hitPosition.clone()
        const end = best.b.hitPosition.clone()
        const axis = end.clone().sub(start).normalize()
        return [{ itemId: item.id, start, end, axis, span: best.distance }]
      }
    }
    return shaftPoints.map(point => {
      const axis = point.axis.clone().normalize()
      const start = (point.alignmentPosition ?? point.position).clone()
      const span = Math.max(point.span ?? PLATE_STEP * 2, PLATE_STEP)
      const end = point.hitPosition.clone().addScaledVector(axis, -span)
      return { itemId: item.id, start, end, axis, span: start.distanceTo(end) }
    })
  })}
  const snapLevelRegion = (region, pickPoint, axis) => {
    const step = levelConnection?.step ?? PLATE_STEP
    const entry = levelConnection?.entry ? new Vector3(...levelConnection.entry) : new Vector3(...(levelConnection?.contact ?? [0, 0, 0]))
    const rawDistance = pickPoint.clone().sub(entry).dot(axis)
    const startDistance = region.start.clone().sub(entry).dot(axis)
    const endDistance = region.end.clone().sub(entry).dot(axis)
    const minDistance = Math.max(Math.min(startDistance, endDistance), levelConnection?.minDistance ?? -Infinity)
    const maxDistance = Math.min(Math.max(startDistance, endDistance), levelConnection?.maxDistance ?? Infinity)
    const stops = levelStops(minDistance, maxDistance, step, levelConnection?.validRanges)
    if (!stops.length) return null
    const levelDistance = stops.reduce((best, value) => Math.abs(value - rawDistance) < Math.abs(best - rawDistance) ? value : best)
    const contact = entry.clone().addScaledVector(axis, levelDistance)
    return { contact, levelDistance, level: Math.round(levelDistance / step), step }
  }
  const findLevelOnRay = (ray, select = false, camera = null, viewportHeight = 1) => {
    if (!levelPickActive || !levelConnection) { setLevelRegions([]); return }
    const regions = shaftRegions().map(region => {
      const hit = closestRaySegment(ray, region.start, region.end)
      const pixelRadius = camera?.isPerspectiveCamera
        ? hit.depth * Math.tan(camera.fov * Math.PI / 360) * 42 / Math.max(1, viewportHeight)
        : .16
      const hitRadius = Math.min(.24, Math.max(.08, pixelRadius))
      const snapped = snapLevelRegion(region, hit.point, new Vector3(...levelConnection.axis).normalize())
      return { ...region, pickPoint: snapped?.contact ?? hit.point, distance: hit.distance, depth: hit.depth, active: hit.depth > 0 && hit.distance <= hitRadius }
    }).filter(region => region.active).sort((a, b) => a.distance - b.distance || a.depth - b.depth)
    setLevelRegions(regions.slice(0, 3))
    if (!select || !regions[0]) return
    const current = items.find(item => item.id === levelConnection.movingId)
    if (!current) { onLevelPicked?.(null); return }
    const axis = regions[0].axis.clone()
    const priorAxis = new Vector3(...(levelConnection.axis ?? [0, 1, 0])).normalize()
    if (axis.dot(priorAxis) < 0) axis.negate()
    const currentDistance = Number.isFinite(levelConnection.levelDistance) ? levelConnection.levelDistance : (levelConnection.level ?? 0) * (levelConnection.step ?? PLATE_STEP)
    const snapped = snapLevelRegion(regions[0], regions[0].pickPoint, axis)
    if (!snapped) return
    const delta = axis.clone().multiplyScalar(snapped.levelDistance - currentDistance)
    onMove(levelConnection.movingId, new Vector3(...current.position).add(delta).toArray(), null, { exactIds: levelConnection.movingIds ?? [levelConnection.movingId] })
    onLevelPicked?.({ ...levelConnection, axis: axis.toArray(), contact: snapped.contact.toArray(), levelDistance: snapped.levelDistance, level: snapped.level, step: snapped.step })
  }
  useEffect(() => { if (!manualSnapActive) { setHoleCandidates([]); setChosenSnapType(null); firstSnapCandidate.current = null } }, [manualSnapActive])
  useEffect(() => { if (!levelPickActive) setLevelRegions([]) }, [levelPickActive])
  useEffect(() => { if (!constraintPickActive) setConstraintCandidates([]) }, [constraintPickActive])
  const performManualSnap = (request) => {
    const first = items.find(item => item.id === request.firstId)
    const second = items.find(item => item.id === request.secondId)
    if (!first || !second) { onManualSnapComplete?.(false); return }
    // Click order determines which object moves. This makes hole → pin a true
    // reverse snap instead of secretly moving the second-clicked pin.
    const moving = first
    const target = second
    const movingIsMale = isMaleSnapType(request.firstType)
    const pointMatches = (point, type, local) => {
      if ((point.kind ?? type) !== type) return false
      if (!local) return true
      return point.local.distanceTo(new Vector3(...local)) < 1e-5
    }
    const fromPoints = connectionPoints(moving, movingIsMale).filter(point => pointMatches(point, request.firstType, request.firstLocal))
    const toPoints = connectionPoints(target, !movingIsMale).filter(point => pointMatches(point, request.secondType, request.secondLocal))
    const clickedMoving = new Vector3(...request.firstPoint)
    const clickedTarget = new Vector3(...request.secondPoint)
    const from = fromPoints.reduce((nearest, point) => !nearest || (point.hitPosition ?? point.position).distanceTo(clickedMoving) < (nearest.hitPosition ?? nearest.position).distanceTo(clickedMoving) ? point : nearest, null)
    const to = toPoints.reduce((nearest, point) => !nearest || (point.hitPosition ?? point.position).distanceTo(clickedTarget) < (nearest.hitPosition ?? nearest.position).distanceTo(clickedTarget) ? point : nearest, null)
    if (!from || !to) { onManualSnapComplete?.(false); return }
    const sourceQuaternion = new Quaternion().setFromEuler(new Euler(...(moving.rotation ?? [0, 0, 0]), 'XYZ'))
    const currentPosition = new Vector3(...(moving.position ?? [0, 0, 0]))
    const targetUpArray = movingIsMale ? request.secondUp : request.firstUp
    const receiverSpan = (movingIsMale ? to.span : from.span) ?? PLATE_STEP
    const candidateTwists = [0, Math.PI / 2, Math.PI, Math.PI * 1.5]
    const candidates = [to.axis.clone().normalize(), to.axis.clone().normalize().negate()].flatMap(targetAxis => {
      const axisAlignment = new Quaternion().setFromUnitVectors(from.axis, targetAxis)
      let baseQuaternion = axisAlignment.clone().multiply(sourceQuaternion)
      if (from.up && to.up) {
        const alignedFromUp = from.up.clone().applyQuaternion(axisAlignment).projectOnPlane(targetAxis)
        const targetUp = to.up.clone().projectOnPlane(targetAxis)
        if (alignedFromUp.lengthSq() > .0001 && targetUp.lengthSq() > .0001) {
          alignedFromUp.normalize()
          targetUp.normalize()
          const twist = Math.atan2(targetAxis.dot(alignedFromUp.clone().cross(targetUp)), alignedFromUp.dot(targetUp))
          baseQuaternion = new Quaternion().setFromAxisAngle(targetAxis, twist).multiply(baseQuaternion)
        }
      }
      if ((request.firstType === 'shaftHole' || request.secondType === 'shaftHole') && targetUpArray) {
        const targetUp = new Vector3(...targetUpArray).projectOnPlane(targetAxis)
        const alignedShaftFace = new Vector3(1, 0, 0).applyQuaternion(baseQuaternion).projectOnPlane(targetAxis)
        if (targetUp.lengthSq() > .0001 && alignedShaftFace.lengthSq() > .0001) {
          targetUp.normalize()
          alignedShaftFace.normalize()
          const twist = Math.atan2(targetAxis.dot(alignedShaftFace.clone().cross(targetUp)), alignedShaftFace.dot(targetUp))
          baseQuaternion = new Quaternion().setFromAxisAngle(targetAxis, twist).multiply(baseQuaternion)
        }
      }
      return candidateTwists.map(extraTwist => {
        const quaternion = extraTwist ? new Quaternion().setFromAxisAngle(targetAxis, extraTwist).multiply(baseQuaternion) : baseQuaternion.clone()
        // Level zero is the entry face, before the shaft/standoff is advanced
        // through the receiver. Testing both target-axis directions lets a
        // connector choose the outside face instead of burying its body inside
        // the beam.
        const targetAnchor = movingIsMale
          ? to.position.clone().addScaledVector(targetAxis, -receiverSpan / 2)
          : (to.alignmentPosition ?? to.position).clone().addScaledVector(targetAxis, receiverSpan / 2)
        const movingAnchor = (movingIsMale ? (from.alignmentLocal ?? from.local) : from.local).clone().applyQuaternion(quaternion)
        const position = targetAnchor.sub(movingAnchor)
        const transformedMovingPoint = from.local.clone().applyQuaternion(quaternion).add(position)
        const receiverEntry = movingIsMale
          ? to.position.clone().addScaledVector(targetAxis, -receiverSpan / 2)
          : transformedMovingPoint.clone().addScaledVector(targetAxis, -receiverSpan / 2)
        const contactFace = movingIsMale
          ? (from.alignmentLocal ?? from.local).clone().applyQuaternion(quaternion).add(position)
          : (to.alignmentPosition ?? to.position)
        const levelDistance = contactFace.clone().sub(receiverEntry).dot(targetAxis)
        return { axis: targetAxis, quaternion, position, levelDistance, receiverEntry, contactFace }
      })
    })
    const best = candidates.reduce((winner, candidate) => {
      const moveScore = candidate.position.distanceTo(currentPosition)
      const rotateScore = sourceQuaternion.angleTo(candidate.quaternion)
      const score = moveScore + rotateScore * .75
      return !winner || score < winner.score ? { ...candidate, score } : winner
    }, null)
    if (!best) { onManualSnapComplete?.(false); return }
    const snappedEuler = new Euler().setFromQuaternion(best.quaternion, 'XYZ')
    onMove(moving.id, best.position.toArray(), [snappedEuler.x, snappedEuler.y, snappedEuler.z])
    onManualSnapComplete?.({ movingId: moving.id, targetId: target.id, axis: best.axis.toArray(), entry: best.receiverEntry.toArray(), contact: best.contactFace.toArray(), levelDistance: best.levelDistance ?? 0, level: Math.round((best.levelDistance ?? 0) / PLATE_STEP), step: PLATE_STEP, minDistance: 0, maxDistance: movingIsMale ? 0 : Math.max(0, to.position.distanceTo(to.alignmentPosition ?? to.position) - receiverSpan) })
  }
  const chooseSnapCandidate = (candidate) => {
    const first = firstSnapCandidate.current
    if (!first) {
      firstSnapCandidate.current = candidate
      setChosenSnapType(candidate.type)
      onSelect(candidate.itemId, false, candidate.position, candidate.type)
      return
    }
    if (!snapTypesMatch(first.type, candidate.type) || first.itemId === candidate.itemId) return
    firstSnapCandidate.current = null
    performManualSnap({
      firstId: first.itemId,
      firstPoint: first.position,
      firstLocal: first.local,
      firstType: first.type,
      firstUp: first.up,
      secondId: candidate.itemId,
      secondPoint: candidate.position,
      secondLocal: candidate.local,
      secondType: candidate.type,
      secondUp: candidate.up,
    })
  }
  const detectLevelCandidate = useEffectEvent(() => {
    if (!selectedIds.length || manualSnapActive) { onLevelCandidate?.(null); return }
    const selectedMembers = new Set(selectedIds.flatMap(id => groups.find(group => group.includes(id)) ?? [id]))
    const selected = items.filter(item => selectedMembers.has(item.id) && !item.ghost)
    // Search external shafts across the entire group before considering pins.
    // An internal standoff is part of the moving assembly, never its Level rail.
    const receivers = [...selected].sort((a,b) => Number(b.id === primaryId) - Number(a.id === primaryId))
    const shafts = items.filter(item => !item.ghost).sort((a,b) => Number(connectionPoints(b,true).some(p => p.kind === "shaft")) - Number(connectionPoints(a,true).some(p => p.kind === "shaft")))
    for (const shaft of shafts) for (const moving of receivers) {
      const movingIds = groups.find(group => group.includes(moving.id)) ?? [moving.id]
      if (movingIds.includes(shaft.id)) continue
      const ends = connectionPoints(shaft, true).filter(p => p.kind === 'shaft' || p.kind === 'pin')
      if (!ends.length) continue
      const sockets = connectionPoints(moving, false)
      for (const socket of sockets) for (const end of ends) {
        if (!snapTypesMatch(end.kind, socket.kind)) continue
        if (Math.abs(socket.axis.dot(end.axis)) < .995) continue
        const d = socket.position.clone().sub(end.position), along = d.dot(end.axis)
        if (d.addScaledVector(end.axis, -along).length() > .025) continue
        const depth = socket.span ?? PLATE_STEP
        const length = end.kind === 'shaft' && SHAFT_STOP_PLANES_MM[shaft.model] === undefined && ends.length > 1 ? ends[0].position.distanceTo(ends[1].position) : end.position.distanceTo(end.alignmentPosition)
        const distance = along + depth / 2
        const range = mountedLevelRange(end,length,depth,distance,items.filter(item=>item.id!==shaft.id && !movingIds.includes(item.id)).flatMap(item=>connectionPoints(item,false)))
        if (!range || distance < range.minDistance - .025 || distance > range.maxDistance + .025) continue
        onLevelCandidate?.({ movingId:moving.id,movingIds,targetId:shaft.id,axis:end.axis.toArray(),entry:end.position.toArray(),contact:socket.position.clone().addScaledVector(end.axis,depth/2).toArray(),levelDistance:distance,step:PLATE_STEP,...range })
        return
      }
    }
    onLevelCandidate?.(null)
  })
  useEffect(() => { detectLevelCandidate() }, [selectedIds, primaryId, items, groups, manualSnapActive])
  const placementAt = (point) => {
    if (!activePart) return null
    const height = Math.max(.04, partGroundHeight(activePart))
    return [point.x, height, point.z]
  }
  const selected = items.filter(item => selectedIds.includes(item.id))
  return (
    <Canvas gl={{preserveDrawingBuffer:isVRPath(window.location.pathname)}} frameloop={xrActive?'demand':'always'} shadows camera={{ position: [8, 7, 10], fov: 43 }} style={{ cursor }} onPointerMissed={() => { if (!alignActive && !automaticSelection && !inspectionMode && !manualSnapActive && !levelPickActive && !constraintPickActive && !rotatePickActive && !mirrorPickActive) onSelect(null, false) }}>
      <color attach="background" args={[halloween ? '#141323' : '#e8e6df']} />
      <MeasureTools items={items} getSnaps={connectionPoints} key={inspectionMode ?? 'inactive'} mode={inspectionMode || (automaticSelection ? 'drag-select' : null)} automatic={automaticSelection} viewCube={viewCube} onSelect={onSelect} onSelection={onRectangleSelect} />
      <ambientLight intensity={1.25} />
      {sceneOverlay}
      {alignActive && alignHoleAnchors.length>0 && <HoleAlignmentOverlay items={items} groups={groups} anchors={alignHoleAnchors} referenceId={alignReference} onReference={onAlignReference} onAlign={onHoleAlign}/>}
      {alignActive && !alignHoleAnchors.length && <AlignmentOverlay items={items} groups={groups} selectedIds={selectedIds} referenceId={alignReference} onAlign={onAlign}/>}
      <PlacementController active={Boolean(activePart)} onPreview={(point) => setPreviewPosition(placementAt(point))} onPlace={(point) => onPlace(placementAt(point))} />
      <AttachmentPickController active={attachmentPickActive} items={items} onSelect={onSelect} />
      <LevelPickController active={manualSnapActive} onProbe={findHolesOnRay} />
      <LevelPickController active={levelPickActive} onProbe={findLevelOnRay} />
      <LevelPickController active={constraintPickActive} onProbe={findConstraintOnRay} />
      <directionalLight castShadow position={[7, 11, 5]} intensity={2.1} shadow-mapSize={[2048, 2048]} />
      <directionalLight position={[-5, 4, -4]} intensity={0.7} color="#b9ccff" />
      <Grid args={[30, 30]} cellSize={0.5} cellThickness={0.65} cellColor={halloween ? '#383248' : '#bbb9b2'} sectionSize={2.5} sectionThickness={1} sectionColor={halloween ? '#635570' : '#9e9c95'} fadeDistance={28} infiniteGrid />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.03, 0]}>
        <planeGeometry args={[60, 60]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {activePart && previewPosition && <group position={previewPosition.position ?? previewPosition} rotation={previewPosition.rotation ?? activePart.rotation ?? [0, 0, 0]}><PartModel model={activePart.model} name={activePart.name} color="#21c5ee" scale={activePart.scale} opacity={.42} interactive={false} /></group>}
      {items.map(item => <PlacedPart alignActive={alignActive} onAlignReference={onAlignReference} electronicsMode={electronicsMode} key={item.id} item={item} selected={selectedIds.includes(item.id)} primary={item.id === primaryId} collective={selectedIds.length > 1} placementActive={Boolean(activePart)} manualSnapActive={manualSnapActive} rotatePickActive={rotatePickActive} mirrorPickActive={mirrorPickActive} pickingActive={attachmentPickActive || constraintPickActive || levelPickActive} locked={locked || Boolean(inspectionMode) || constraintPickActive || levelPickActive} onSelect={onSelect} onTransform={onTransform} onMove={onMove} onGizmoDrag={setGizmoDrag} onHoleHover={findHolesOnRay} onRotateAxisPick={onRotateAxisPick} onMirrorAxisPick={onMirrorAxisPick} />)}
      {manualSnapActive && holeCandidates.map((hole, index) => {
        const quaternion = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), new Vector3(...hole.axis))
        const highlightLength = Math.max(.16, (hole.span ?? .18) + .04)
        return <group key={`${hole.itemId}-${hole.type}-${index}`} position={hole.position} quaternion={quaternion} >
          <mesh rotation={[Math.PI / 2, 0, 0]} renderOrder={1000}><cylinderGeometry args={[.085, .085, highlightLength, 24]} /><meshBasicMaterial color="#ffd400" transparent opacity={.55} depthTest={false} depthWrite={false} /></mesh>
        </group>
      })}
      {levelPickActive && shaftRegions().map((region, index) => {
        const center = region.start.clone().add(region.end).multiplyScalar(.5)
        const quaternion = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), region.axis)
        return <group key={`${region.itemId}-level-${index}`} position={center} quaternion={quaternion} >
          <mesh renderOrder={1001}><cylinderGeometry args={[.07, .07, Math.max(.08, region.span), 18]} /><meshBasicMaterial color="#ffd400" transparent opacity={index === 0 ? .62 : .32} depthTest={false} depthWrite={false} /></mesh>
          {region.stops?.map((point, stopIndex) => <mesh key={stopIndex} position={point.clone().sub(center).applyQuaternion(quaternion.clone().invert())} renderOrder={1002}><cylinderGeometry args={[.065, .065, .035, 18]} /><meshBasicMaterial color="#ffd400" depthTest={false} depthWrite={false} /></mesh>)}
          {levelRegions.find(hit => hit.itemId === region.itemId)?.pickPoint && <mesh position={levelRegions.find(hit => hit.itemId === region.itemId).pickPoint.clone().sub(center).applyQuaternion(quaternion.clone().invert())} renderOrder={1003}><cylinderGeometry args={[.09, .09, .045, 18]} /><meshBasicMaterial color="#ef402d" depthTest={false} depthWrite={false} /></mesh>}
        </group>
      })}
      {constraintPickActive && constraintCandidates.map((point, index) => {
        const quaternion = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), new Vector3(...point.axis))
        return <group key={`${point.itemId}-constraint-${index}`} position={point.markerPosition ?? point.position} quaternion={quaternion} >
          <mesh rotation={[Math.PI / 2, 0, 0]} renderOrder={1003}><cylinderGeometry args={[.085, .085, Math.max(.16, point.span ?? .18), 24]} /><meshBasicMaterial color={index === 0 ? '#ffd400' : '#fff4a0'} transparent opacity={index === 0 ? .62 : .32} depthTest={false} depthWrite={false} /></mesh>
        </group>
      })}
      {manualSnapActive && holeCandidates.length > 1 && <Html fullscreen style={{ pointerEvents: 'none' }}><div className="hole-depth-picker" onPointerDown={event => event.stopPropagation()} onPointerUp={event => event.stopPropagation()} onClick={event => event.stopPropagation()}><strong>More than one snap point detected</strong>{holeCandidates.map((hole, index) => <button type="button" key={`${hole.itemId}-${hole.type}-choice-${index}`} onPointerDown={event => event.stopPropagation()} onClick={event => { event.preventDefault(); event.stopPropagation(); chooseSnapCandidate(hole) }}>{hole.type === 'shaftHole' ? 'Shaft hole' : hole.type === 'shaft' ? 'Shaft' : hole.type === 'pin' ? 'Pin' : 'Hole'} {index + 1} · {index === 0 ? 'Nearest' : `Depth ${index + 1}`}<b>Select</b></button>)}</div></Html>}
      {visibleAttachments.map(attachment => <AttachmentLoop key={attachment.id} attachment={attachment} items={items} selected={attachment.id === selectedAttachmentId} onSelect={attachmentPickActive || inspectionMode || manualSnapActive || constraintPickActive || levelPickActive || activePart ? null : onSelectAttachment} />)}
      <ContactShadows position={[0, 0, 0]} opacity={0.28} scale={30} blur={2.4} far={8} />
      <ShiftWheelPan controls={controls} />
      <OrbitControls ref={controls} makeDefault zoomToCursor enableRotate={!viewCube} enableDamping dampingFactor={0.08} panSpeed={3.2} zoomSpeed={1.15} keyPanSpeed={24} screenSpacePanning minDistance={2} maxDistance={28} maxPolarAngle={viewCube ? Math.PI : Math.PI / 2.05} />
      {viewCube && <ViewCube/>}
      <WorkspaceView viewRef={viewRef} controls={controls} />
      <FocusController selected={selected.length ? selected : items.filter(item => item.ghost)} focusSignal={focusSignal} controls={controls} />
    </Canvas>
  )
}
