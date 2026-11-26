import {Vector3,Quaternion,Euler} from 'three'
import {fitPairs,fitPattern,fitBeamCandidates,assemblyOutsideFace,instantiateParts,accessoryLevelRange,shaftAccessoryPose,connectionContact,connectionPair,fitConnectionBatch,pointInPose,vector,FIT_TOLERANCE} from './assemblyMath.js'
import {planGearTrain} from './gearTrain.js'
const PLATE_STEP=6.35*.025,HOLE_PITCH=12.7*.025,PIN_PRONG_LENGTH=5.28*.025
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
// Shared implementation for toolbar previews and RoboCoach transactions.
export function runWorkspaceBuildTool({data,parts,connectionPoints,operation,tool,targets=[],pairs=[],mode,reverse=false,newId=()=>crypto.randomUUID()}){
 const {placed,steps,activeStep,groups}=data
 const constraintToolPart=tool,constraintPickMode=mode
 let preview=null,notice='',level=null
 const showToolbarNotice=text=>{notice=text}
 const setAssemblyPreview=value=>{preview=typeof value==='function'?value(preview):value}
 const setLevelConnection=value=>{level=value}
 const noop=()=>{}
 const setConnectionPairs=noop,setConstraintTargets=noop,setConstraintPickMode=noop,setConstraintToolPart=noop,setSelectedIds=noop,setPrimaryId=noop,setToolbarNotice=noop
 const expandGroups=ids=>[...new Set(ids.flatMap(id=>groups.find(g=>g.includes(id))||[id]))]
 const beamGridMatch=part=>/^\s*([12])\s*[x×]\s*(\d+)\s+Beam\b/i.exec(part?.name||'')
 const addGeneratedParts=(items,primary=null,message='')=>{const created=instantiateParts(items,steps[activeStep].id,newId);preview={additions:created,replacements:[],notice:message};return created}
  const candidateItemId = (candidate) => candidate?.itemId ?? candidate?.id ?? null
  const candidateWorld = (candidate) => new Vector3(...(candidate?.position ?? [0, 0, 0]))
  const candidateAlignmentWorld = (candidate) => new Vector3(...(candidate?.alignmentPosition ?? candidate?.position ?? [0, 0, 0]))
  const candidateAxis = (candidate, fallback = [0, 1, 0]) => {
    const axis = new Vector3(...(candidate?.axis ?? fallback))
    return axis.lengthSq() > 0.0001 ? axis.normalize() : new Vector3(...fallback).normalize()
  }

  const connectorPinOneByOne = () => parts.find(part => part.id === 'pins-and-standoffs-pinset-3')

  const localSnaps = (part, male = false) => connectionPoints({ ...part, position: [0, 0, 0], rotation: [0, 0, 0] }, male)
  const receiverFaces = (part, side = -1, kind = 'hole') => localSnaps(part).filter(p => p.kind === kind).map(p => ({
    position: p.position.clone().addScaledVector(p.axis, side * (p.span ?? PLATE_STEP) / 2),
    axis: p.axis.clone().multiplyScalar(-side), span: p.span,
  }))
  const targetFrame = candidate => ({ position: candidateAlignmentWorld(candidate), axis: candidateAxis(candidate) })
  const pinPoseOnHole = (pin, target) => {
    const ends = localSnaps(pin, true)
    // Insert the long end; the chosen physical shoulder rests on the picked face.
    const end = ends.sort((a, b) => (pin.insertionEnd === 'short' ? -1 : 1) * (b.position.distanceTo(b.alignmentPosition) - a.position.distanceTo(a.alignmentPosition)))[0]
    if (!end) return null
    return fitPairs([{ source: { position: end.alignmentPosition, axis: end.axis }, target: { position: candidateAlignmentWorld(target), axis: candidateAxis(target).negate() } }])
  }
  const fitBeam = (first, second, fixedBeam = null) => {
    const targets = [first, second].map(targetFrame)
    if (candidateAxis(first).dot(candidateAxis(second)) < .995) return null
    const candidates = fixedBeam ? [fixedBeam] : parts.filter(beamGridMatch).sort((a, b) => Number(beamGridMatch(a)[1]) * Number(beamGridMatch(a)[2]) - Number(beamGridMatch(b)[1]) * Number(beamGridMatch(b)[2]))
    const fit = fitBeamCandidates(candidates.map(part => ({ part, sources: receiverFaces(part) })), targets)
    return fit ? { ...fit.part, ...fit.pose } : null
  }
  const outsideAssemblyFace = target => {
    return { ...target, alignmentPosition: assemblyOutsideFace(candidateAlignmentWorld(target), candidateAxis(target), placed.flatMap(item => connectionPoints(item, false))).toArray() }
  }

  const createBeamFromPins = (first, second) => {
    const faces = [first, second].map(outsideAssemblyFace)
    const beam = fitBeam(faces[0], faces[1], constraintToolPart?.beam)
    if (!beam) { showToolbarNotice('Beam: those assembly faces do not match an available 1× or 2× beam. Choose parallel ends.'); return false }
    const exposed = [first, second].every((target, index) => candidateWorld(target).sub(candidateAlignmentWorld(faces[index])).dot(candidateAxis(target)) > .075)
    if (!exposed) { showToolbarNotice('Beam: there is not enough exposed pin beyond the assembly face. Choose the other end or a longer pin.'); return false }
    addGeneratedParts([beam], null, `Beam: fitted ${beam.name} to the chosen pin ends.`)
    return true
  }
  const createBeamWithPins = (first, second) => {
    first = outsideAssemblyFace(first)
    second = outsideAssemblyFace(second)
    const pin = constraintToolPart?.pin
    const ends = pin ? localSnaps(pin, true) : []
    const collarWidth = ends.length === 2 ? ends[0].alignmentPosition.distanceTo(ends[1].alignmentPosition) : 0
    const outside = target => ({ ...target, alignmentPosition: candidateAlignmentWorld(target).addScaledVector(candidateAxis(target), collarWidth).toArray() })
    const beam = fitBeam(outside(first), outside(second))
    const pinPoses = pin && [first, second].map(target => pinPoseOnHole(pin, target))
    if (ends.some(end => end.position.distanceTo(end.alignmentPosition) < .025)) { showToolbarNotice('Beam with pins: choose a pin with an insertion end on both sides.'); return false }
    if (!beam || !pinPoses?.every(Boolean)) { showToolbarNotice('Beam with pins: choose two parallel faces with a matching catalog hole pattern.'); return false }
    // Place the pin shoulder at the mating faces. Its opposite prong enters
    // the new beam, while the chosen prong enters the existing assembly.
    addGeneratedParts([beam, ...pinPoses.map(pose => ({ ...pin, ...pose }))], null, `Beam with pins: fitted ${beam.name} and ${pin.name} to the selected faces.`)
    return true
  }
  const placePinOnHole = (pin, candidate) => {
    if (!pin || candidate?.type !== 'hole') { showToolbarNotice('Pin: choose an end of a round hole.'); return false }
    const pose = pinPoseOnHole(pin, candidate)
    if (!pose) { showToolbarNotice('Pin: no measured insertion end is available.'); return false }
    addGeneratedParts([{ ...pin, ...pose }], null, `Pin: seated ${pin.name} against the chosen hole face.`)
    return true
  }
  const pinThroughHolesPose = targets => {
    const pin = constraintToolPart.pin, first = targets[0]
    const axis = candidateAxis(first).negate(), origin = candidateAlignmentWorld(first)
    const ends = localSnaps(pin, true).sort((a, b) => (pin.insertionEnd === 'short' ? -1 : 1) * (b.position.distanceTo(b.alignmentPosition) - a.position.distanceTo(a.alignmentPosition)))
    const reach = ends[0]?.position.distanceTo(ends[0].alignmentPosition) ?? 0
    const valid = targets.every(target => {
      const d = candidateAlignmentWorld(target).sub(origin), depth = d.dot(axis)
      // A 1x1 prong locks inside one beam; it need not emerge from its far face.
      return Math.abs(candidateAxis(target).dot(axis)) > .995 && d.addScaledVector(axis, -depth).length() < FIT_TOLERANCE && depth >= -FIT_TOLERANCE && depth + Math.min(target.span ?? PLATE_STEP, PIN_PRONG_LENGTH) <= reach + FIT_TOLERANCE
    })
    if (!valid) { showToolbarNotice('Pin: choose coaxial holes behind the entry face and a pin long enough to pass through them.'); return false }
    return pinPoseOnHole(pin, first)
  }
  const placeRotatingPartOnShaft = (part, candidate, title = 'Part') => {
    if (!part || candidate?.type !== 'shaft') { showToolbarNotice(`${title}: choose a shaft end.`); return false }
    const socket = localSnaps(part).find(p => p.kind === 'shaftHole')
    const shaftItem = placed.find(item => item.id === candidateItemId(candidate))
    const ends = shaftItem && connectionPoints(shaftItem, true).filter(p => p.kind === 'shaft')
    if (!socket || !ends?.length) { showToolbarNotice(`${title}: this part has no measured shaft socket.`); return false }
    const end = ends.sort((a, b) => a.position.distanceTo(candidateWorld(candidate)) - b.position.distanceTo(candidateWorld(candidate)))[0]
    const depth = socket.span ?? PLATE_STEP
    const length = SHAFT_STOP_PLANES_MM[shaftItem.model] === undefined
      ? ends[0].position.distanceTo(ends[1]?.position ?? ends[0].position)
      : end.position.distanceTo(end.alignmentPosition)
    if (depth > length + FIT_TOLERANCE) { showToolbarNotice(`${title}: the shaft is shorter than this part’s socket.`); return false }
    const range = accessoryLevelRange(end, length, depth, placed.filter(item => item.id !== shaftItem.id).flatMap(item => connectionPoints(item, false)))
    if (!range) { showToolbarNotice(`${title}: this shaft end is occupied. Choose the other end or make room first.`); return false }
    const pose = shaftAccessoryPose(socket, end, -range.minDistance, part.flipSocket)
    if (!pose) return false
    const created = addGeneratedParts([{ ...part, ...pose }], null, `${title}: seated flush after the current assembly.`)
    setLevelConnection(constraintPickMode === 'place-at-shaft-end' ? null : { movingId: created[0].id, targetId: shaftItem.id, axis: end.axis.toArray(), entry: end.position.toArray(), contact: end.position.clone().addScaledVector(end.axis, range.minDistance).toArray(), levelDistance: range.minDistance, level: 0, step: PLATE_STEP, ...range })
    return true
  }
  const itemQuaternion = (item) => new Quaternion().setFromEuler(new Euler(...(item?.rotation ?? [0, 0, 0]), 'XYZ'))
  const mountedOnShaftItems = (shaftItem) => {
    if (!shaftItem) return []
    const ends = connectionPoints(shaftItem, true).filter(p => p.kind === 'shaft')
    if (ends.length < 2) return []
    const origin = ends[0].position, axis = ends[1].position.clone().sub(origin).normalize()
    const length = ends[0].position.distanceTo(ends[1].position)
    return placed.filter(item => item.id !== shaftItem.id && /gear|wheel|collar|spacer/i.test(item.name)).flatMap(item => {
      const socket = connectionPoints(item, false).find(p => p.kind === 'shaftHole')
      if (!socket || Math.abs(socket.axis.dot(axis)) < .995) return []
      const d = socket.position.clone().sub(origin), axial = d.dot(axis)
      if (d.addScaledVector(axis, -axial).length() > FIT_TOLERANCE || axial < 0 || axial > length) return []
      return [{ item, axial, socket }]
    })
  }

  const shaftBetweenFacingHolesSpan = (first, second) => {
    const start = candidateAlignmentWorld(first), end = candidateAlignmentWorld(second)
    const direction = end.clone().sub(start).normalize()
    if (candidateAxis(first).dot(direction) < .995 || candidateAxis(second).dot(direction) > -.995) return null
    return { center: start.clone().add(end).multiplyScalar(.5), direction, distance: start.distanceTo(end), start, end }
  }
  const gearTeeth = (part) => Number(part?.name?.match(/(\d+)\s*Tooth Gear/i)?.[1] ?? 0)
  const availableGearParts = () => parts
    .map(part => ({ part, teeth: gearTeeth(part) }))
    .filter(({ teeth }) => teeth > 0)
    .sort((a, b) => a.teeth - b.teeth)
  const shaftPoseOnHole = (shaft, candidate) => {
    const ends = localSnaps(shaft, true).filter(p => p.kind === 'shaft')
    const stop = SHAFT_STOP_PLANES_MM[shaft.model]
    // The usable end extends away from the stop, regardless of STL sign.
    const end = ends.sort((a, b) => b.position.distanceTo(b.alignmentPosition) - a.position.distanceTo(a.alignmentPosition))[0]
    if (!end) return null
    const anchor = stop === undefined ? end.position.clone().addScaledVector(end.axis, -(candidate.span ?? PLATE_STEP)) : end.alignmentPosition
    return fitPairs([{ source: { position: anchor, axis: end.axis }, target: { position: candidateAlignmentWorld(candidate), axis: candidateAxis(candidate).negate() } }])
  }
  const placeShaftOnHole = (shaft, candidate) => {
    if (!shaft || !['hole', 'shaftHole'].includes(candidate?.type)) return false
    const pose = shaftPoseOnHole(shaft, candidate)
    if (!pose) { showToolbarNotice('Shaft: no measured shaft end is available.'); return false }
    addGeneratedParts([{ ...shaft, ...pose }], null, `Shaft: aligned ${shaft.name} with the chosen hole and seated its stop.`)
    return true
  }
  const createMotorShaftAssembly = (targets) => {
    const { motor, shaft } = constraintToolPart ?? {}
    const pin = connectorPinOneByOne()
    if (!motor || !shaft || !pin) return false
    const sources = receiverFaces(motor, 1).map(p => ({ ...p, axis: p.axis.clone().negate() }))
    const pinEnds = localSnaps(pin, true)
    const collarWidth = pinEnds[0].alignmentPosition.distanceTo(pinEnds[1].alignmentPosition)
    const pose = fitPattern(sources, targets.map(t => ({ position: candidateAlignmentWorld(t).addScaledVector(candidateAxis(t), collarWidth), axis: candidateAxis(t).negate() })))
    if (!pose) { showToolbarNotice('Motor: the four selected holes do not match its real mounting pattern. Choose four matching holes on one face.'); return false }
    const motorItem = { ...motor, position: pose.position, rotation: pose.rotation }
    const socket = connectionPoints(motorItem, false).find(p => p.kind === 'shaftHole')
    if (!socket) { showToolbarNotice('Motor: its drive socket is missing from the snap catalog.'); return false }
    const beamAxis = candidateAxis(targets[0])
    const beamFace = socket.position.clone().addScaledVector(beamAxis, candidateAlignmentWorld(targets[0]).sub(socket.position).dot(beamAxis))
    const shaftPose = shaftPoseOnHole(shaft, { alignmentPosition: beamFace.toArray(), axis: beamAxis.toArray(), span: targets[0].span })
    const pins = targets.map(t => pinPoseOnHole(pin, t))
    if (!shaftPose || !pins.every(Boolean)) return false
    addGeneratedParts([motorItem, { ...shaft, ...shaftPose }, ...pins.map(p => ({ ...pin, ...p }))], null, 'Motor: fitted four mounting holes, seated four pins, and aligned the shaft with the drive socket.')
    return true
  }
  const createGearTrain = (targets) => {
    const ratio = String(constraintToolPart?.ratio ?? '1:1')
    if (targets.length !== 2 || targets.some(target => target.type !== 'shaft') || targets[0].itemId === targets[1].itemId) {
      showToolbarNotice('Gear Train: choose ends on two different shafts.'); return false
    }
    const shafts = targets.map(target => placed.find(item => item.id === target.itemId))
    const ends = shafts.map((shaft, index) => connectionPoints(shaft, true).filter(p => p.kind === 'shaft').sort((a,b) => a.position.distanceTo(candidateWorld(targets[index])) - b.position.distanceTo(candidateWorld(targets[index])))[0])
    const axis = ends[0].axis
    if (axis.dot(ends[1].axis) < .995) { showToolbarNotice('Gear Train: select parallel shaft ends facing the same direction.'); return false }
    const distance = ends[1].position.clone().sub(ends[0].position).projectOnPlane(axis).length()
    const train = planGearTrain(availableGearParts(), ratio, distance, HOLE_PITCH, FIT_TOLERANCE)
    if (!train) {
      showToolbarNotice('Gear Train: no straight catalog train (up to 32 gears) fits this spacing and ratio. Adjust the shaft spacing or ratio.'); return false
    }
    const gears = [train.gears[0].part, train.gears.at(-1).part]
    const sockets = gears.map(part => localSnaps(part).find(p => p.kind === 'shaftHole'))
    if (sockets.some(socket => !socket)) return false
    const centerLevels = sockets.map((socket, i) => ends[i].position.dot(axis) - socket.span / 2)
    const level = Math.min(...centerLevels)
    const created = gears.map((part, i) => {
      const inward = centerLevels[i] - level
      const allEnds = connectionPoints(shafts[i], true).filter(p=>p.kind === 'shaft')
      const length = SHAFT_STOP_PLANES_MM[shafts[i].model] === undefined ? allEnds[0].position.distanceTo(allEnds[1].position) : ends[i].position.distanceTo(ends[i].alignmentPosition)
      const range = accessoryLevelRange(ends[i], length, sockets[i].span, placed.filter(item => item.id !== shafts[i].id).flatMap(item => connectionPoints(item, false)))
      if (!range || -inward < range.minDistance - FIT_TOLERANCE) return null
      return { ...part, ...shaftAccessoryPose(sockets[i], ends[i], inward) }
    })
    if (created.some(item => !item)) { showToolbarNotice('Gear Train: these shafts have no shared depth that holds both gears.'); return false }
    const direction = ends[1].position.clone().sub(ends[0].position).projectOnPlane(axis).normalize()
    const origin = ends[0].position.clone().addScaledVector(axis, level - ends[0].position.dot(axis))
    let offset = 0
    for (let i = 1; i < train.gears.length - 1; i++) {
      offset += (train.gears[i-1].teeth + train.gears[i].teeth) * HOLE_PITCH / 24
      const gear = train.gears[i].part
      const socket = localSnaps(gear).find(point => point.kind === 'shaftHole')
      if (!socket) { showToolbarNotice('Gear Train: an intermediate gear has no measured shaft socket.'); return false }
      const center = origin.clone().addScaledVector(direction, offset)
      // Reuse the first shaft's measured geometry, with its chosen tip at the
      // outer gear face, so every idler has an actual supporting axle.
      const tip = center.clone().addScaledVector(axis, socket.span / 2)
      const translated = vector(shafts[0].position).add(tip.clone().sub(ends[0].position))
      const usable = ends[0].position.distanceTo(ends[0].alignmentPosition)
      if (SHAFT_STOP_PLANES_MM[shafts[0].model] !== undefined && usable < socket.span) {
        showToolbarNotice('Gear Train: choose the longer shaft end to support the intermediate gears.'); return false
      }
      const template = parts.find(part => part.model === shafts[0].model)
      if (!template) return false
      created.push({ ...template, position: translated.toArray(), rotation: [...shafts[0].rotation] })
      created.push({ ...gear, ...shaftAccessoryPose(socket, { ...ends[0], position: tip }) })
    }
    addGeneratedParts(created, null, `Gear Train: ${train.gears.map(g => `${g.teeth}T`).join(' → ')} on a shared mesh plane.${train.gears.length > 2 ? ' Mount the added intermediate shafts to your structure.' : ''}`)
    return true
  }
  const finishConnectionBatch = (pairs = connectionPairs, mode = constraintPickMode, tool = constraintToolPart, reverse = false) => {
    const part = tool?.part ?? tool
    const additions = [], batches = new Map(), fixedIds = new Set()
    for (const [fixed, moving] of pairs) {
      if(!placed.some(item=>item.id===candidateItemId(fixed))||!placed.some(item=>item.id===candidateItemId(moving))){showToolbarNotice('A picked part was removed. Cancel and pick the connection again.');return}
      const moveIds = expandGroups([candidateItemId(moving)]).sort()
      fixedIds.add(candidateItemId(fixed))
      const key = moveIds.join('|')
      const batch = batches.get(key) ?? { ids: moveIds, pairs: [] }
      const contact = connectionContact(fixed, moving, placed.find(item => item.id === candidateItemId(moving))?.position, reverse, placed.filter(item => item.id !== candidateItemId(fixed) && !moveIds.includes(item.id)).flatMap(item => connectionPoints(item, false)))
      const axis = contact.axis
      let targetPosition = contact.position
      if (!['snap-batch', 'add-connector'].includes(mode)) {
        const ends = localSnaps(part, true), first = ends[0]
        const second = first && ends.find(end => end.axis.dot(first.axis) < -.995)
        if (!second) { showToolbarNotice('Choose a connector with opposite insertion ends.'); return }
        const pose = fitPairs([{ source: { position: first.alignmentPosition, axis: first.axis }, target: { position: targetPosition, axis: axis.clone().negate() } }])
        if (!pose) return
        additions.push(...instantiateParts([{ ...part, ...pose }], steps[activeStep].id, newId))
        targetPosition = pointInPose(second.alignmentPosition, pose)
      }
      batch.pairs.push({ ...connectionPair(moving, targetPosition, axis.negate(), reverse && ['pin', 'shaft'].includes(fixed.type)), targetId: candidateItemId(fixed) })
      batches.set(key, batch)
    }
    const replacements = fitConnectionBatch(placed, [...batches.values()], fixedIds)
    if (!replacements) { showToolbarNotice('The pairs conflict: fixed assemblies must stay fixed, and all holes on a moving assembly must fit together. Undo a pair to correct it.'); return }
    setAssemblyPreview({ additions, replacements, notice: `Connected ${pairs.length} pairs.`, connectionBatch: { pairs, mode, tool, reverse } })
    setConnectionPairs([]); setConstraintTargets([]); setConstraintPickMode(null); setConstraintToolPart(null)
    setSelectedIds([]); setPrimaryId(null); setLevelConnection(null); setToolbarNotice('')
  }
  const createShaftBetweenBeams = (targets) => {
    const shaft = constraintToolPart?.shaft ?? constraintToolPart
    const shaftId = constraintToolPart?.existingShaftId
    if (!shaft || !shaftId || targets.length < 2) { showToolbarNotice('Mount Shaft Between Beams: select an existing shaft, then pick two facing holes.'); return false }
    const span = shaftBetweenFacingHolesSpan(targets[0], targets[1])
    if (!span) { showToolbarNotice('Mount Shaft Between Beams: pick two holes that face each other.'); return false }
    const shaftItem = placed.find(item => item.id === shaftId)
    if (!shaftItem) return false
    const oldEnds = connectionPoints(shaftItem, true).filter(p => p.kind === 'shaft')
    if (oldEnds.length < 2) return false
    const oldAxis = oldEnds[1].position.clone().sub(oldEnds[0].position).normalize()
    const required = span.distance + (targets[0].span ?? PLATE_STEP) + (targets[1].span ?? PLATE_STEP)
    if (oldEnds[0].position.distanceTo(oldEnds[1].position) + FIT_TOLERANCE < required) {
      showToolbarNotice('The shaft must pass through both beams, not just reach their inside faces. Choose a longer existing shaft.'); return false
    }
    const delta = new Quaternion().setFromUnitVectors(oldAxis, span.direction)
    const oldCenter = oldEnds[0].position.clone().add(oldEnds[1].position).multiplyScalar(.5)
    const newCenter = span.start.clone().addScaledVector(span.direction, -(targets[0].span ?? PLATE_STEP)).add(span.end.clone().addScaledVector(span.direction, targets[1].span ?? PLATE_STEP)).multiplyScalar(.5)
    const transform = item => ({ ...item, position: vector(item.position).sub(oldCenter).applyQuaternion(delta).add(newCenter).toArray(), rotation: new Euler().setFromQuaternion(delta.clone().multiply(itemQuaternion(item))).toArray().slice(0,3) })
    const mounted = mountedOnShaftItems(shaftItem)
    const accessories = mounted.map(({item}) => transform(item))
    const intervals = accessories.map(item => {
      const socket = connectionPoints(item, false).find(p => p.kind === 'shaftHole')
      const d = socket.position.clone().sub(span.start).dot(span.direction)
      return [d - socket.span / 2, d + socket.span / 2]
    })
    const low = Math.min(...intervals.map(i => i[0])), high = Math.max(...intervals.map(i => i[1]))
    if (intervals.length && high - low > span.distance + FIT_TOLERANCE) { showToolbarNotice('The mounted parts do not fit between these beams. Increase the gap first.'); return false }
    const shift = intervals.length ? Math.max(-low, Math.min(0, span.distance - high)) : 0
    const replacements = [transform(shaftItem), ...accessories.map(item => ({ ...item, position: vector(item.position).addScaledVector(span.direction, shift).toArray() }))]
    setAssemblyPreview({ additions: [], replacements, notice: `Mounted ${shaft.name} through both beams and retained its ${accessories.length} mounted parts between them.` })
    setSelectedIds([]); setPrimaryId(null); setLevelConnection(null)
    return true
  }

 const handlers={
  'beam-from-pins':()=>createBeamFromPins(...targets),
  'beam-with-pins':()=>createBeamWithPins(...targets),
  shaft:()=>placeShaftOnHole(tool,targets[0]),
  pin:()=>{const pose=pinThroughHolesPose(targets);if(pose)addGeneratedParts([{...tool.pin,...pose}],null,'Inserted pin through selected holes.')},
  'motor-shaft':()=>createMotorShaftAssembly(targets),
  'add-at-end':()=>placeRotatingPartOnShaft(tool,targets[0],tool.name),
  'gear-train':()=>createGearTrain(targets),
  connect:()=>finishConnectionBatch(pairs,mode,tool,reverse),
  'shaft-between-beams':()=>createShaftBetweenBeams(targets),
 }
 if(!handlers[operation])throw new Error('Unknown build tool: '+operation)
 handlers[operation]()
 if(!preview)throw new Error(notice||'The selected parts or attachment points cannot fit this tool.')
 return {...preview,level}
}
