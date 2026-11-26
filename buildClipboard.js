import { remapGroups } from './buildGroups.js'

const FORMAT = 'vex-build-lab/selection'
const vector = value => Array.isArray(value) && value.length === 3 && value.every(Number.isFinite)

export function encodeBuildClipboard(selection) {
  return JSON.stringify({ format: FORMAT, version: 1, copiedAt: Date.now(), ...selection })
}

export async function readBuildClipboard(clipboard, storage, models) {
  let saved = null, system = null
  try { saved = decodeBuildClipboard(storage.getItem('vex-build-clipboard-v1'), models) } catch { /* Storage may be disabled. */ }
  try { system = decodeBuildClipboard(await clipboard.readText(), models) } catch { /* Clipboard permission may be denied. */ }
  // A blocked write must not let an older system copy override the latest copy.
  if (!system || (saved && (saved.copiedAt ?? 0) > (system.copiedAt ?? 0))) return saved
  return system
}

export function decodeBuildClipboard(text, models) {
  try {
    const data = JSON.parse(text)
    if (data.format !== FORMAT || data.version !== 1 || !Array.isArray(data.parts) || !data.parts.length) return null
    if (!data.parts.every(part => part && typeof part.id === 'string' && models.has(part.model) && vector(part.position) && vector(part.rotation) && Number.isFinite(part.scale) && part.scale > 0)) return null
    const ids = new Set(data.parts.map(part => part.id))
    if (ids.size !== data.parts.length) return null
    if (!Array.isArray(data.groups) || !data.groups.every(group => Array.isArray(group) && group.every(id => ids.has(id)))) return null
    if (!Array.isArray(data.attachments) || !data.attachments.every(item => item && ['chain', 'rubber'].includes(item.type) && ids.has(item.firstId) && ids.has(item.secondId))) return null
    return data
  } catch {
    return null
  }
}

export function pasteBuildClipboard(data, stepId, newId) {
  const idMap = new Map(data.parts.map(part => [part.id, newId()]))
  return {
    parts: data.parts.map(part => ({ ...part, id: idMap.get(part.id), stepId, position: [part.position[0] + .3175, part.position[1], part.position[2] + .3175] })),
    attachments: data.attachments.map(item => ({ ...item, id: newId(), stepId, firstId: idMap.get(item.firstId), secondId: idMap.get(item.secondId) })),
    groups: remapGroups(data.groups, idMap),
  }
}
