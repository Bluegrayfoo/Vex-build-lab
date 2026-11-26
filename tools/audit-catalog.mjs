import fs from 'node:fs'
import parts from '../partsCatalog.js'

const errors = []
const duplicateValues = (key) => {
  const seen = new Map()
  for (const part of parts) seen.set(part[key], [...(seen.get(part[key]) ?? []), part.id])
  return [...seen].filter(([, ids]) => ids.length > 1)
}

for (const [name, ids] of duplicateValues('name')) errors.push(`Duplicate name "${name}": ${ids.join(', ')}`)
for (const [id] of duplicateValues('id')) errors.push(`Duplicate id: ${id}`)
for (const part of parts) {
  if (!fs.existsSync(`public${part.model}`)) errors.push(`Missing model: ${part.model}`)
  if (!fs.existsSync(`public${part.preview}`)) errors.push(`Missing preview: ${part.preview}`)
}

const catalogIds = new Set(parts.map(part => part.id))
for (const file of fs.readdirSync('public/models/catalog').filter(file => file.endsWith('.stl'))) {
  const id = file.slice(0, -4)
  if (!catalogIds.has(id)) errors.push(`Uncataloged model: ${file}`)
}

for (const required of ['1x1 Connector Pin', '1x2 Connector Pin', '2x2 Connector Pin', '0x2 Connector Pin', '0x3 Connector Pin']) {
  if (!parts.some(part => part.name === required)) errors.push(`Missing required part: ${required}`)
}

if (errors.length) {
  console.error(errors.join('\n'))
  process.exit(1)
}
console.log(`Catalog OK: ${parts.length} unique named parts, models, and previews.`)
