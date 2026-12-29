import { Euler, Quaternion, Vector3 } from 'three'
import { WORKSPACE_TO_METERS } from './simulatorGeometry.js'
import catalog from './partsCatalog.js'
const catalogNames = new Map(catalog.map(part=>[part.model,part.name]))
const partName = item => catalogNames.get(item.model) || item.name
export const MOTOR_KEYS = ['Digit1','Digit2','Digit3','Digit4','Digit5','Digit6','Digit7','Digit8','Digit9','Digit0','Minus','Equal']
export const MOTOR_LABELS = ['1','2','3','4','5','6','7','8','9','0','−','=']
export const isMotor = item => /^Smart Motor$/i.test(partName(item))
export const isBrain = item => /robot brain/i.test(partName(item))
export const isWheel = item => /wheel|tire|tyre/i.test(partName(item)) && !/hub|sprocket/i.test(partName(item))
export const isRotating = item => isWheel(item) || /shaft|gear|sprocket|hub|pulley|spool|cam|ratchet/i.test(partName(item)) && !/collar|spacer/i.test(partName(item))
export function deviceKind(item) {
  if (isMotor(item)) return 'Motor'
  const name=partName(item)
  if (/ai.*vision/i.test(name)) return 'AiVision'
  if (/vision/i.test(name)) return 'Vision'
  if (/pneumatic/i.test(name)) return 'Pneumatic'
  if (/distance/i.test(name)) return 'Distance'
  if (/optical/i.test(name)) return 'Optical'
  if (/bumper/i.test(name)) return 'Bumper'
  if (/touch.*led/i.test(name)) return 'Touchled'
  if (/gyro/i.test(name)) return 'Gyro'
  if (/color.*sensor/i.test(name)) return 'ColorSensor'
  return null
}
export function wheelForward(wheels) {
  const rolling=wheels.filter(w=>Math.abs(w.axis.y)<.7)
  const bottom=Math.min(...rolling.map(w=>(w.center||w.origin)?.y-(w.radius||0)))
  const ground=rolling.filter(w=>(w.center||w.origin)?.y-(w.radius||0)<=bottom+.015)
  const axes = ground.map(w => w.axis.clone().setY(0).normalize())
  let axle = new Vector3(1,0,0)
  if (axes.length) { axle = axes[0].clone(); for (const a of axes.slice(1)) axle.addScaledVector(a, a.dot(axes[0]) < 0 ? -1 : 1); axle.normalize() }
  const forward = new Vector3().crossVectors(axle, new Vector3(0,1,0)).normalize()
  if ((Math.abs(forward.z) >= Math.abs(forward.x) ? forward.z : forward.x) < 0) forward.negate()
  return forward
}
export function describeDevices(items, getPoints) {
  const parts = items.map(item => {
    const q = new Quaternion().setFromEuler(new Euler(...(item.rotation || [0,0,0])))
    const points = getPoints ? [...getPoints(item, false), ...(isRotating(item) ? getPoints(item, true) : [])] : []
    const socket = points.find(p => p.kind === 'shaftHole') || points.find(p => p.kind === 'shaft')
    const axis = socket?.axis.clone() || new Vector3(0,isMotor(item)?0:1,isMotor(item)?1:0).applyQuaternion(q)
    const origin = (socket?.position.clone() || new Vector3(...item.position)).multiplyScalar(WORKSPACE_TO_METERS)
    return { ...item, axis, origin, localAxis: axis.clone().applyQuaternion(q.clone().invert()), kind: deviceKind(item) }
  })
  const wheels = parts.filter(isWheel), motors = parts.filter(isMotor), rotating = parts.filter(isRotating)
  // Axles have no inherent front/back. Align their signs before averaging;
  // then choose a reproducible rolling direction, with an explicit user flip.
  return { parts, wheels, motors, rotating, brains: parts.filter(isBrain), devices: parts.filter(p => p.kind), forward: wheelForward(wheels) }
}
export function motorTargets(motor, model, config) {
  if (Array.isArray(config?.targets)) return model.rotating.filter(p => config.targets.includes(p.id))
  return model.rotating.filter(p => {
    const d = p.origin.clone().sub(motor.origin)
    return Math.abs(p.axis.dot(motor.axis)) > .98 && d.clone().cross(motor.axis).length() < .004 && Math.abs(d.dot(motor.axis)) < .3 &&
      !model.motors.some(other => other.id!==motor.id && Math.abs(other.axis.dot(p.axis))>.98 && p.origin.clone().sub(other.origin).cross(other.axis).length()<.004 && other.origin.distanceTo(p.origin)<motor.origin.distanceTo(p.origin))
  })
}
export function validatePorts(model, config, brainId) {
  if (!model.brains.some(b => b.id === brainId)) throw new Error('Add and select a Robot Brain before running code.')
  const ports = new Map()
  for (const device of model.devices) {
    const setting = config.devices?.[device.id]
    if (!setting?.port || setting.brainId !== brainId) continue
    if (!Number.isInteger(setting.port) || setting.port < 1 || setting.port > 12) throw new Error('Ports must be 1–12.')
    if (ports.has(setting.port)) throw new Error(`Port ${setting.port} has two devices. Assign each device its own port.`)
    ports.set(setting.port, { ...device, reversed: !!setting.reversed })
  }
  return ports
}
export function motorKeyValue(keys, index, shift) { return keys.has(MOTOR_KEYS[index]) ? (shift ? -1 : 1) : 0 }
