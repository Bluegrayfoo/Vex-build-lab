import {isVRPath} from './vrState'
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useLoader } from '@react-three/fiber'
import { ContactShadows, Html, OrbitControls } from '@react-three/drei'
import { MathUtils } from 'three'
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js'
import { normalizePartGeometry } from './Builder3D'

const FIELD_LENGTH = 2438
const FIELD_WIDTH = 1829
const ROBOT_SIZE = { width: 330, length: 380, height: 180 }
const TOP_SPEED = 720
const TURN_SPEED = 2.8
const BUILDER_TO_MM = 40
const DRIVE_TYPES = {
  fourWheel: { label: 'Four-wheel / tank drive', hint: 'W/S rolls both sides. A/D drives the left and right sides opposite directions to turn.' },
  hDrive: { label: 'H-drive', hint: 'W/S forward-back, A/D strafes left-right, Q/E turns.' },
  xDrive: { label: 'X-drive', hint: 'W/S forward-back, A/D strafes, Q/E turns.' },
  kiwi: { label: 'Kiwi drive', hint: 'W/S forward-back, A/D strafes, Q/E rotates.' },
  custom: { label: 'Custom / unknown', hint: 'Uses simple arcade movement until configured.' },
}

function FieldPaint() {
  const line = '#15171b'
  const xLines = Array.from({ length: 9 }, (_, index) => -FIELD_LENGTH / 2 + index * FIELD_LENGTH / 8)
  const zLines = Array.from({ length: 7 }, (_, index) => -FIELD_WIDTH / 2 + index * FIELD_WIDTH / 6)
  const yellowMarkers = [
    ...xLines.slice(1, -1).flatMap(x => [[x, -FIELD_WIDTH / 2], [x, FIELD_WIDTH / 2]]),
    ...zLines.slice(1, -1).flatMap(z => [[-FIELD_LENGTH / 2, z], [FIELD_LENGTH / 2, z]]),
  ]
  return <group>
    <mesh position={[0, -5, 0]} receiveShadow><boxGeometry args={[FIELD_LENGTH, 10, FIELD_WIDTH]} /><meshStandardMaterial color="#f3f2ea" roughness={0.78} /></mesh>
    {Array.from({ length: 8 }, (_, xIndex) => Array.from({ length: 6 }, (_, zIndex) => <mesh key={`tile-${xIndex}-${zIndex}`} position={[xLines[xIndex] + FIELD_LENGTH / 16, 1, zLines[zIndex] + FIELD_WIDTH / 12]}><boxGeometry args={[FIELD_LENGTH / 8 - 8, 3, FIELD_WIDTH / 6 - 8]} /><meshStandardMaterial color={(xIndex + zIndex) % 2 ? '#e9e7dd' : '#f8f7f0'} roughness={0.82} /></mesh>))}
    {xLines.map((offset, index) => <mesh key={`v-${offset}`} position={[offset, 18, 0]}><boxGeometry args={[index === 0 || index === xLines.length - 1 ? 28 : 14, 8, FIELD_WIDTH]} /><meshStandardMaterial color={line} roughness={0.62} /></mesh>)}
    {zLines.map((offset, index) => <mesh key={`h-${offset}`} position={[0, 19, offset]}><boxGeometry args={[FIELD_LENGTH, 8, index === 0 || index === zLines.length - 1 ? 28 : 14]} /><meshStandardMaterial color={line} roughness={0.62} /></mesh>)}
    {yellowMarkers.map(([x, z], index) => {
      const edgeMarker = index < 14
      const markerX = MathUtils.clamp(x, -FIELD_LENGTH / 2 + 26, FIELD_LENGTH / 2 - 26)
      const markerZ = MathUtils.clamp(z, -FIELD_WIDTH / 2 + 26, FIELD_WIDTH / 2 - 26)
      return <mesh key={`yellow-${index}`} position={[markerX, 27, markerZ]}><boxGeometry args={[edgeMarker ? 18 : 76, 6, edgeMarker ? 76 : 18]} /><meshStandardMaterial color="#f4d40b" roughness={0.42} /></mesh>
    })}
    <mesh position={[0, 28, -FIELD_WIDTH / 2]}><boxGeometry args={[FIELD_LENGTH, 30, 18]} /><meshStandardMaterial color="#3b3d3f" roughness={0.65} /></mesh>
    <mesh position={[0, 28, FIELD_WIDTH / 2]}><boxGeometry args={[FIELD_LENGTH, 30, 18]} /><meshStandardMaterial color="#3b3d3f" roughness={0.65} /></mesh>
    <mesh position={[-FIELD_LENGTH / 2, 28, 0]}><boxGeometry args={[18, 30, FIELD_WIDTH]} /><meshStandardMaterial color="#3b3d3f" roughness={0.65} /></mesh>
    <mesh position={[FIELD_LENGTH / 2, 28, 0]}><boxGeometry args={[18, 30, FIELD_WIDTH]} /><meshStandardMaterial color="#3b3d3f" roughness={0.65} /></mesh>
  </group>
}

function ProjectPart({ item, center }) {
  const geometry = useLoader(STLLoader, item.model)
  const normalized = useMemo(() => normalizePartGeometry(geometry, item.name, item.model), [geometry, item.name, item.model])
  const position = [
    (item.position?.[0] ?? 0) * BUILDER_TO_MM - center.x,
    (item.position?.[1] ?? 0) * BUILDER_TO_MM,
    (item.position?.[2] ?? 0) * BUILDER_TO_MM - center.z,
  ]
  return <mesh geometry={normalized} scale={(item.scale ?? 0.025) * BUILDER_TO_MM} position={position} rotation={item.rotation ?? [0, 0, 0]} castShadow receiveShadow>
    <meshStandardMaterial color={item.color || '#ef402d'} roughness={0.38} metalness={0.03} />
  </mesh>
}

const movementForDrive = (drive, type) => {
  const forward = MathUtils.clamp(drive.forward, -1, 1)
  const strafe = MathUtils.clamp(drive.strafe, -1, 1)
  const turn = MathUtils.clamp(drive.turn, -1, 1)
  if (type === 'fourWheel') {
    const leftWheels = MathUtils.clamp(forward - turn, -1, 1)
    const rightWheels = MathUtils.clamp(forward + turn, -1, 1)
    return {
      localX: 0,
      localZ: (leftWheels + rightWheels) / 2,
      turn: (rightWheels - leftWheels) / 2,
      leftWheels,
      rightWheels,
    }
  }
  if (type === 'custom') return { localX: 0, localZ: forward, turn }
  return { localX: strafe, localZ: forward, turn }
}

function SimRobot({ robot, active, drive }) {
  const root = useRef(null)
  const pose = useRef({ x: robot.x ?? 0, z: robot.z ?? 0, heading: robot.heading ?? 0 })
  useEffect(() => { pose.current = { x: robot.x ?? 0, z: robot.z ?? 0, heading: robot.heading ?? 0 } }, [robot.id, robot.x, robot.z, robot.heading])
  useFrame((_, delta) => {
    if (!active || !root.current) return
    const movement = movementForDrive(drive, robot.driveType)
    pose.current.heading += movement.turn * TURN_SPEED * delta
    const sin = Math.sin(pose.current.heading)
    const cos = Math.cos(pose.current.heading)
    pose.current.x += (sin * movement.localZ + cos * movement.localX) * TOP_SPEED * delta
    pose.current.z += (cos * movement.localZ - sin * movement.localX) * TOP_SPEED * delta
    pose.current.x = MathUtils.clamp(pose.current.x, -FIELD_LENGTH / 2 + 180, FIELD_LENGTH / 2 - 180)
    pose.current.z = MathUtils.clamp(pose.current.z, -FIELD_WIDTH / 2 + 180, FIELD_WIDTH / 2 - 180)
    root.current.position.set(pose.current.x, ROBOT_SIZE.height / 2 + 12, pose.current.z)
    root.current.rotation.y = pose.current.heading
  })
  return <group ref={root} position={[pose.current.x, 12, pose.current.z]} rotation={[0, pose.current.heading, 0]}>
    {robot.parts?.length ? robot.parts.map(item => <ProjectPart key={item.id} item={item} center={robot.center} />) : <group position={[0, ROBOT_SIZE.height / 2, 0]}>
      <mesh castShadow><boxGeometry args={[ROBOT_SIZE.width, ROBOT_SIZE.height, ROBOT_SIZE.length]} /><meshStandardMaterial color={active ? '#ef402d' : '#64748b'} roughness={0.62} /></mesh>
      <mesh position={[0, 96, -45]} castShadow><boxGeometry args={[210, 80, 150]} /><meshStandardMaterial color="#202327" roughness={0.5} /></mesh>
      <mesh position={[-190, -48, 118]} rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[64, 64, 52, 32]} /><meshStandardMaterial color="#111827" /></mesh>
      <mesh position={[190, -48, 118]} rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[64, 64, 52, 32]} /><meshStandardMaterial color="#111827" /></mesh>
      <mesh position={[-190, -48, -118]} rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[64, 64, 52, 32]} /><meshStandardMaterial color="#111827" /></mesh>
      <mesh position={[190, -48, -118]} rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[64, 64, 52, 32]} /><meshStandardMaterial color="#111827" /></mesh>
    </group>}
    <Html position={[0, 170, 0]} center distanceFactor={8}><div className={`sim-robot-label ${active ? 'active' : ''}`}>{robot.name}</div></Html>
  </group>
}

function SimulatorScene({ robots, selectedRobotId, drive }) {
  return <Canvas gl={{preserveDrawingBuffer:isVRPath(window.location.pathname)}} shadows camera={{ position: [0, 1500, 1850], fov: 42, near: 1, far: 8000 }}>
    <ambientLight intensity={0.55} />
    <directionalLight castShadow position={[1400, 2600, 1200]} intensity={1.1} shadow-mapSize={[2048, 2048]} />
    <FieldPaint />
    <Suspense fallback={<Html position={[0, 380, 0]} center><div className="sim-loading">Loading robot…</div></Html>}>
      {robots.map(robot => <SimRobot key={robot.id} robot={robot} active={robot.id === selectedRobotId} drive={drive} />)}
    </Suspense>
    <ContactShadows position={[0, 6, 0]} scale={3000} opacity={0.24} blur={2.2} far={650} />
    <OrbitControls makeDefault enableDamping dampingFactor={0.08} target={[0, 0, 0]} minDistance={700} maxDistance={4200} maxPolarAngle={Math.PI * .49} />
  </Canvas>
}

const robotFromProject = (project, index = 0) => {
  const placed = project?.data?.placed ?? []
  const center = placed.length
    ? placed.reduce((sum, item) => ({ x: sum.x + (item.position?.[0] ?? 0) * BUILDER_TO_MM, z: sum.z + (item.position?.[2] ?? 0) * BUILDER_TO_MM }), { x: 0, z: 0 })
    : { x: 0, z: 0 }
  if (placed.length) { center.x /= placed.length; center.z /= placed.length }
  return {
    id: `${project?.ownerUid ?? 'me'}-${project?.id ?? `test-${index}`}`,
    name: project?.name || `Robot ${index + 1}`,
    x: -500 + index * 360,
    z: index % 2 ? -300 : 300,
    heading: index % 2 ? Math.PI : 0,
    parts: placed,
    center,
    driveType: project?.data?.simulator?.driveType ?? guessDriveType(placed),
  }
}

const guessDriveType = (placed) => {
  const wheels = placed.filter(item => /wheel|omni/i.test(item.name))
  if (wheels.length >= 4) return 'fourWheel'
  if (wheels.length === 3) return 'kiwi'
  return 'custom'
}

export default function Simulator({ project = null, projects = [], onBack, onConfigChange = null }) {
  const robots = useMemo(() => {
    const source = project ? [project] : projects
    const seeded = source.map(robotFromProject)
    return seeded.length ? seeded : [{ id: 'test-bot', name: 'Test Arcade Bot', x: 0, z: 0, heading: 0 }]
  }, [project, projects])
  const [selectedRobotId, setSelectedRobotId] = useState(robots[0]?.id)
  const [driveType, setDriveType] = useState(project?.data?.simulator?.driveType ?? robots[0]?.driveType ?? 'custom')
  const keys = useRef(new Set())
  const [keyboard, setKeyboard] = useState({ forward: 0, strafe: 0, turn: 0 })
  const updateKeyboardDrive = () => {
    setKeyboard({
      forward: (keys.current.has('KeyW') ? 1 : 0) - (keys.current.has('KeyS') ? 1 : 0),
      strafe: (keys.current.has('KeyD') ? 1 : 0) - (keys.current.has('KeyA') ? 1 : 0),
      turn: (keys.current.has('KeyQ') ? 1 : 0) - (keys.current.has('KeyE') ? 1 : 0),
    })
  }
  useEffect(() => {
    if (!robots.some(robot => robot.id === selectedRobotId)) setSelectedRobotId(robots[0]?.id)
  }, [robots, selectedRobotId])
  useEffect(() => {
    const down = event => { if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE'].includes(event.code)) { event.preventDefault(); keys.current.add(event.code); updateKeyboardDrive() } }
    const up = event => { keys.current.delete(event.code); updateKeyboardDrive() }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up) }
  }, [])
  const drive = {
    forward: keyboard.forward,
    strafe: driveType === 'fourWheel' || driveType === 'custom' ? 0 : keyboard.strafe,
    turn: driveType === 'fourWheel' || driveType === 'custom' ? (keyboard.strafe * -1) : keyboard.turn,
  }
  const drivePreview = movementForDrive(drive, driveType)
  const configuredRobots = robots.map(robot => robot.id === selectedRobotId ? { ...robot, driveType } : robot)
  const chooseDriveType = (value) => {
    setDriveType(value)
    onConfigChange?.({ driveType: value })
  }
  const wheelCount = robots.find(robot => robot.id === selectedRobotId)?.parts?.filter(item => /wheel|omni/i.test(item.name)).length ?? 0
  return <main className="sim-page"><header className="sim-header"><button className="back navigation-back-button" onClick={onBack}>← <span>{project ? 'Project' : 'Studio'}</span></button><div className="brand"><span className="brand-mark">V</span><span>BUILD LAB</span></div><strong>SIMULATOR</strong><span>{DRIVE_TYPES[driveType]?.label ?? 'Drive setup'}</span></header><section className="sim-layout"><aside className="sim-panel"><span className="eyebrow"><i /> Simulator setup</span><h1>Tell the simulator what drivetrain this is.</h1><p>The app can count wheels, but it cannot reliably know whether your build is tank, H-drive, X-drive, kiwi, or custom just from loose 3D parts. Choose the drivetrain type, then drive with the matching keys.</p><label>Robot<select value={selectedRobotId || ''} onChange={event => setSelectedRobotId(event.target.value)}>{robots.map(robot => <option key={robot.id} value={robot.id}>{robot.name}</option>)}</select></label><label>Drivetrain<select value={driveType} onChange={event => chooseDriveType(event.target.value)}>{Object.entries(DRIVE_TYPES).map(([value, details]) => <option key={value} value={value}>{details.label}</option>)}</select></label><div className="sim-drive-detect"><b>{wheelCount}</b><span>wheel-like parts detected</span><small>Guess: {DRIVE_TYPES[robots.find(robot => robot.id === selectedRobotId)?.driveType]?.label ?? 'Custom / unknown'}</small></div>{driveType === 'fourWheel' ? <div className="sim-drive-output"><span>Left wheels <b>{Math.round((drivePreview.leftWheels ?? 0) * 100)}%</b></span><span>Right wheels <b>{Math.round((drivePreview.rightWheels ?? 0) * 100)}%</b></span></div> : null}<div className="sim-wasd-card"><span>{DRIVE_TYPES[driveType]?.label}</span><div><kbd>Q</kbd><kbd>W</kbd><kbd>E</kbd></div><div><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></div><p>{DRIVE_TYPES[driveType]?.hint}</p></div><small>W/S always move forward/back. Four-wheel uses A/D to turn by opposing the two sides. H, X, and Kiwi use A/D to strafe and Q/E to rotate.</small></aside><section className="sim-canvas"><SimulatorScene robots={configuredRobots} selectedRobotId={selectedRobotId} drive={drive} /></section></section></main>
}
