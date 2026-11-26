import { Euler, Matrix4, Quaternion, Vector3 } from 'three'
import { partAppearance } from './partAppearance.js'

export const SIMULATION_STEP = 1 / 120
// Preserve real time through ordinary slow frames (10–30 FPS). Capping at four
// steps made all motors and gravity run at half speed at 15 FPS. Still bound
// catch-up after a suspended tab; integration stays at the fixed 120 Hz step.
export const MAX_PHYSICS_DELTA = .1
export const boundedPhysicsDelta = delta => Number.isFinite(delta) ? Math.max(0, Math.min(delta, MAX_PHYSICS_DELTA)) : 0

export function assemblyBatches(assembly) {
  const batches = new Map()
  for (const part of assembly.parts) {
    const material = partAppearance(part), color=material.color
    const key = `${part.model}:${part.name}:${JSON.stringify(material)}`
    if (!batches.has(key)) batches.set(key, { key, geometry: part.geometry, color, material, matrices: [] })
    batches.get(key).matrices.push(new Matrix4().compose(
      part.position.clone().sub(assembly.center),
      new Quaternion().setFromEuler(new Euler(...part.rotation)),
      new Vector3(part.scale, part.scale, part.scale),
    ))
  }
  return [...batches.values()]
}
