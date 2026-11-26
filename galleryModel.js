import catalog from './partsCatalog.js'
const models = new Map(catalog.map(part => [part.model, part]))
const vector = value => Array.isArray(value) && value.length === 3 && value.every(Number.isFinite)
export function galleryBuild(data) {
  if (!Array.isArray(data?.placed) || !data.placed.length) throw new Error('Add parts before exporting to the gallery.')
  const placed = data.placed.map(item => {
    const part = models.get(item.model)
    if (!part || !vector(item.position) || !vector(item.rotation)) throw new Error('This build contains an unsupported part or invalid position.')
    return { ...part, id: String(item.id), stepId: String(item.stepId || ''), name: String(item.name || part.name), color: /^#[0-9a-f]{3,8}$/i.test(item.color) ? item.color : part.color, position: item.position, rotation: item.rotation }
  })
  const ids = new Set(placed.map(part => part.id))
  return { placed, steps: (data.steps || []).map(step => ({ id: String(step.id), name: String(step.name || 'Build step') })), activeStep: 0,
    groups: (data.groups || []).map(group => ({ ids: (group.ids || group).filter(id => ids.has(id)) })).filter(group => group.ids.length > 1),
    attachments: (data.attachments || []).filter(item => ['chain','rubber'].includes(item.type) && ids.has(item.firstId) && ids.has(item.secondId)).map(item => ({ id: String(item.id), type: item.type, firstId: item.firstId, secondId: item.secondId, stepId: String(item.stepId || ''), ...(vector(item.firstAnchor) ? {firstAnchor:item.firstAnchor} : {}), ...(vector(item.secondAnchor) ? {secondAnchor:item.secondAnchor} : {}) })) }
}
export function galleryFGF(name, data) {
  return { format: 'FGF', version: 1, project: name, units: 'millimeters', parts: data.placed.map(part => ({ id: part.id, part: part.model, label: part.name, category: part.category, color: part.color, position: part.position.map(n => n * 40), rotation: part.rotation.map(n => n * 180 / Math.PI) })) }
}
