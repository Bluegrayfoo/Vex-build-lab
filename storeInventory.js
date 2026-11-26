import catalogParts from './partsCatalog.js'

const KIT_STORE_LINES = `
Structure|1x2 Beam
Structure|1x3 Beam
Structure|1x4 Beam
Structure|1x5 Beam
Structure|1x6 Beam
Structure|1x7 Beam
Structure|1x8 Beam
Structure|1x9 Beam
Structure|1x10 Beam
Structure|1x11 Beam
Structure|1x12 Beam
Structure|1x13 Beam
Structure|1x14 Beam
Structure|1x16 Beam
Structure|1x18 Beam
Structure|1x20 Beam
Structure|2x2 Beam
Structure|2x3 Beam
Structure|2x4 Beam
Structure|2x5 Beam
Structure|2x6 Beam
Structure|2x7 Beam
Structure|2x8 Beam
Structure|2x9 Beam
Structure|2x10 Beam
Structure|2x12 Beam
Structure|2x14 Beam
Structure|2x16 Beam
Structure|2x18 Beam
Structure|2x20 Beam
Structure|3x3 Plate
Structure|3x4 Plate
Structure|3x6 Plate
Structure|3x10 Plate
Structure|3x16 Plate
Structure|4x4 Plate
Structure|4x8 Plate
Structure|1x1 Connector Pin
Structure|1x2 Connector Pin
Structure|2x2 Connector Pin
Structure|0.25x Pitch Standoff
Structure|0.5x Pitch Standoff
Structure|1x Pitch Standoff
Structure|2x Pitch Standoff
Structure|4x Pitch Standoff
Structure|6x Pitch Standoff
Structure|1x1 Idler Pin
Structure|2x Pitch Plastic Motor Shaft
Structure|4x Pitch Plastic Motor Shaft
Structure|3x Pitch Capped Plastic Shaft
Structure|5x Pitch Capped Plastic Shaft
Structure|0x2 Idler Pin
Structure|0x2 Connector Pin
Structure|0x3 Connector Pin
Structure|3x Pitch Plastic Motor Shaft
Structure|0x1 Sheet Pin
Structure|0.5x Pitch Standoff Extender
Structure|Washer
Structure|0.25x Pitch Spacer
Structure|4x Pitch Shaft
Structure|6x Pitch Shaft
Structure|Large Chassis Corner Connector
Structure|Small Chassis Corner Connector
Structure|2x Wide, 1x2 Corner Connector
Structure|1x Wide, 1x1 Corner Connector
Structure|1x Wide, 1x1 Offset Corner Connector
Structure|2x Wide, 2x1 Offset Corner Connector
Structure|2x Wide, 2x1 Corner Connector
Structure|2x Wide, 1x1 Offset Corner Connector
Structure|2x Wide, 2x2 Corner Connector
Structure|2x Wide, 1x2 Offset Corner Connector
Structure|2x Wide, 2x2 Offset Corner Connector
Structure|2x Wide, 3x2 Corner Connector
Structure|Rubber Shaft Collar
Structure|3x4 Tee Beam
Structure|2x3 Right Angle Beam
Structure|3x3 Right Angle Beam
Structure|3x3 30 Degree Angle Beam
Structure|3x3 45 Degree Angle Beam
Structure|3x3 60 Degree Angle Beam
Structure|3x5 Right Angle Beam
Structure|4x4 Offset Right Angle Beam
Structure|1x1 Beam
Structure|Rubber Band Anchor
Structure|Cable Anchor
Structure|Mini Standoff Connector
Structure|Straight Standoff Connector
Structure|End Standoff Connector
Structure|45 Degree Standoff Connector
Structure|90 Degree Standoff Connector
Structure|2x11 Beam
Motion|Tire (200 mm Travel)
Motion|12 Tooth Gear
Motion|36 Tooth Gear
Motion|60 Tooth Gear
Motion|Worm Gear
Motion|Double 2x Wide, 2x2 Corner Connector
Motion|24 Tooth Gear
Motion|48 Tooth Gear
Motion|Chain Link
Motion|Tank Tread Attachment Link
Motion|8 Tooth Sprocket
Motion|16 Tooth Sprocket
Motion|24 Tooth Sprocket
Motion|Traction Link
Motion|Short Intake Flap
Motion|Medium Intake Flap
Motion|Long Intake Flap
Motion|1x4 Crank Arm with 23 Tooth Gear
Motion|12t Hybrid Gear
Motion|24t Hybrid Gear
Motion|36t Hybrid Gear
Motion|12x Pitch Shaft
Motion|Double 1x Wide, 1x1 Corner Connector
Motion|Double 2x Wide, 1x2 Corner Connector
Motion|Double 1x Wide, 2x1 Corner Connector
Motion|Double 2x Wide, 1x2 Offset Corner Connector
Motion|Double 2x Wide, 2x2 Double Offset Corner Connector
Motion|1x Wide, 1x2 Corner Connector
Motion|2x Wide, 1x3 Offset Corner Connector
Motion|1x Pitch Plastic Motor Shaft
Motion|2x Wide, 60 Degree Omni 1x2 Corner Connector
Motion|2x Wide, 30 Degree Right 1x2 Corner Connector
Motion|2x Wide, 30 Degree Left 1x2 Corner Connector
Motion|1x1 Left Corner Beam
Motion|1x1 Right Corner Beam
Motion|2x1 Left Corner Beam
Motion|2x1 Right Corner Beam
Motion|2x2 Left Corner Beam
Motion|2x2 Right Corner Beam
Motion|2x1 Extended Left Corner Beam
Motion|2x1 Extended Right Corner Beam
Motion|2x2 Extended Left Corner Beam
Motion|2x2 Extended Right Corner Beam
Motion|1x Wide Spool
Motion|2x Wide Spool
Motion|12x Pitch Rope
Motion|24x Pitch Rope
Motion|48x Pitch Rope
Motion|Silicone Rubber Band #32
Motion|Silicone Rubber Band #117B
Motion|6x2x2 Tee Beam
Motion|2x8 Smooth Panel
Motion|8x Pitch Standoff
Motion|Truss Standoff Connector
Motion|1x6 (3-4-5 Triangle) Diagonal Offset Truss Beam
Motion|7x9x11 (6-8-10 Triangle) Truss Plate
Motion|1x3 Center Lock Beam
Motion|3x3 Wye Lock Beam
Motion|2x3 Delta Tee Beam
Motion|2x4x2 Double 60 Degree Beam
Motion|Small Wheel Hub (44mm)
Motion|2x30 mm Square Silicone Band
Motion|2x4 Wedge Beam
Motion|3x5 Wedge Beam
Motion|Triple 1x Wide, 1x1 Corner Connector
Motion|Triple 2x Wide, 2x2 Corner Connector
Motion|1x2 Left Chassis Corner Connector
Motion|1x2 Right Chassis Corner Connector
Motion|Quad 2x Wide, 2x2 Corner Connector
Motion|2x Wide, 3x3 60 Degree Angle Beam
Motion|Cam Follower
Motion|Small 2x Pitch Drop Cam
Motion|Large 1x Pitch Drop Cam
Motion|4x3 1x Offset Trapezoid Beam
Motion|6x Pitch Flywheel (75g)
Motion|16 Tooth Ratchet
Motion|Short Low-Profile Pawl
Motion|.5x Pitch Idler Pulley
Motion|1x6 Linear Motion Beam
Motion|1x8 Linear Motion Beam
Motion|2x Pitch Linear Motion Bracket
Motion|1x Pitch Linear Motion Bracket (Snap)
Motion|1x6 Continuous Linear Motion Rack Gear
Motion|2x Pitch Shock Absorber (Strong)
Motion|2x2 30 Degree Beam
Motion|2x2 45 Degree Angle Beam
Motion|1x4 Low-Profile End Lock Beam
Motion|2x6x2 30 Degree Jogged Beam
Motion|2x Pitch Shock Absorber (Weak)
Motion|3x12 Girder Plate; 2x8 2x Offset Trapezoid
Motion|Ball Pin Bushing
Motion|1x3 Ball Socket Linkage
Motion|1x4 Ball Socket Linkage
Motion|1x4 Single-Ended Ball Socket Beam
Motion|2x2 Center Offset Round Lock Beam
Motion|2x Wide, Ø32.2mm Diameter Hub
Motion|2x Wide, Ø48.5mm Diameter Hub
Motion|2x Wide, 3.5x Pitch Diameter Balloon Tire (Trapezoid Offroad Tread)
Motion|2x Wide, 5x Pitch Diameter Balloon Tire (Racing Slick Tread)
Motion|Small Rubber Intake Belt
Motion|Large Rubber Intake Belt
Motion|2x Pitch Capped Shaft
Motion|3x Pitch Capped Shaft
Motion|4x Pitch Capped Shaft
Motion|5x Pitch Capped Shaft
Motion|2x Pitch Motor Shaft
Motion|3x Pitch Motor Shaft
Motion|4x Pitch Motor Shaft
Motion|2x12 Plastic Sheet
Motion|6x6 Plastic Sheet
Motion|6x12 Plastic Sheet
Motion|Omni Wheels
`

const STORE_EXCLUDED_NAME_TERMS = [
  'brain',
  'smart motor',
  'controller',
  'battery',
  'touch led',
  'bumper',
  'optical',
  'distance',
  'sensor',
  'pin tool',
]

const storeNameKey = (name) => name
  .toLowerCase()
  .replaceAll('×', 'x')
  .replaceAll('degree', '°')
  .replace(/\bplastic\b/g, '')
  .replace(/(?<![\d.])\.5x/g, '0.5x')
  .replace(/\b(\d+)t\b/g, '$1 tooth')
  .replace(/[(),]/g, ' ')
  .replace(/\s*mm\b/g, ' mm')
  .replace(/\s+/g, ' ')
  .trim()

// Only equivalent names belong here. Different geometry must remain a separate Store item.
const STORE_NAME_ALIASES = new Map(Object.entries({
  '4x4 offset right angle beam': 'offset right angle beam',
  '2x wide 1x2 corner connector': '2x wide 1x2 connector',
  '1x wide 1x1 corner connector': '1x wide 1x1 connector',
  '1x wide 1x1 offset corner connector': '1x wide offset 1x1 connector',
  '2x wide 2x1 offset corner connector': '2x wide offset 2x1 connector',
  '2x wide 2x1 corner connector': '2x wide 2x1 connector',
  '2x wide 1x1 offset corner connector': '2x wide offset 1x1 connector',
  '2x wide 2x2 corner connector': '2x wide 2x2 connector',
  '2x wide 1x2 offset corner connector': '2x wide offset 1x2 connector',
  '2x wide 2x2 offset corner connector': '2x wide offset 2x2 connector',
  'double 2x wide 2x2 corner connector': '2x2 double connector',
  '2x wide 60 ° omni 1x2 corner connector': 'omni connector',
  'tire 200 mm travel': '200 mm travel tire',
  'small wheel hub 44 mm': 'wheel hub 44 mm',
  '2x wide ø48.5 mm diameter hub': '2x wide 48.5 mm diameter hub',
  '2x wide 5x pitch diameter balloon tire racing slick tread': '5x pitch diameter balloon tire',
  'chain link': 'chain',
  '0.25x pitch spacer': '0.25x pitch shaft spacer',
  '1x pitch motor shaft': '1x pitch motor snap shaft',
}))


const compactStoreNameKey = (name) => storeNameKey(name).replace(/\s+/g, '')

const catalogKeyVariants = (name) => {
  const key = storeNameKey(name)
  return [
    key,
    key.replace(/ corner connector\b/g, ' connector'),
    key.replace(/ø/g, ''),
  ]
}

const storeCandidateKeys = (name) => {
  const base = storeNameKey(name)
  const withoutCorner = base.replace(/ corner connector\b/g, ' connector')
  const withoutPlastic = withoutCorner.replace(/\bplastic\b/g, '').replace(/\s+/g, ' ').trim()
  const alias = STORE_NAME_ALIASES.get(base) || STORE_NAME_ALIASES.get(withoutCorner) || STORE_NAME_ALIASES.get(withoutPlastic)
  return [
    base,
    withoutCorner,
    withoutPlastic,
    alias,
    alias && storeNameKey(alias),
  ].filter(Boolean)
}

const storeIdFor = (name) => `store-${storeNameKey(name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`

const storeCategoryFor = (part) => {
  const name = storeNameKey(part.name)
  if (
    name.includes('connector') ||
    name.includes('pin') ||
    name.includes('standoff') ||
    name.includes('spacer') ||
    name.includes('washer') ||
    name.includes('bushing')
  ) return 'Connectors'
  if (
    name.includes('rubber') ||
    name.includes('tire') ||
    name.includes('traction') ||
    name.includes('intake flap') ||
    name.includes('belt') ||
    name.includes('silicone')
  ) return 'Rubber'
  if (
    name.includes('gear') ||
    name.includes('sprocket') ||
    name.includes('chain') ||
    name.includes('shaft') ||
    name.includes('wheel') ||
    name.includes('hub') ||
    name.includes('cam') ||
    name.includes('ratchet') ||
    name.includes('pawl') ||
    name.includes('pulley') ||
    name.includes('flywheel') ||
    name.includes('linear motion') ||
    name.includes('shock absorber') ||
    name.includes('rope') ||
    name.includes('spool')
  ) return 'Motion'
  if (
    name.includes('beam') ||
    name.includes('plate') ||
    name.includes('sheet') ||
    name.includes('panel') ||
    name.includes('anchor') ||
    name.includes('truss') ||
    name.includes('girder')
  ) return 'Structure'
  return part.category || 'Structure'
}

const isStoreExcluded = (part) => {
  const name = storeNameKey(part.name)
  const category = storeNameKey(part.category || '')
  return category === 'electronics' || STORE_EXCLUDED_NAME_TERMS.some(term => name.includes(term))
}

const catalogByName = new Map()
catalogParts
  .filter(part => !isStoreExcluded(part))
  .forEach(part => {
    catalogKeyVariants(part.name).forEach(key => catalogByName.set(key, part))
    catalogByName.set(compactStoreNameKey(part.name), part)
  })

const findCatalogPartForStorePart = (part) => {
  for (const key of storeCandidateKeys(part.name)) {
    const exact = catalogByName.get(key) || catalogByName.get(compactStoreNameKey(key))
    if (exact) return exact
  }
  return null
}

const kitParts = KIT_STORE_LINES
  .trim()
  .split('\n')
  .map(line => line.trim())
  .filter(Boolean)
  .map(line => {
    const [category, ...nameParts] = line.split('|')
    return { category, name: nameParts.join('|').trim() }
  })
  .filter(part => part.name && !isStoreExcluded(part))

const catalogStoreParts = catalogParts
  .filter(part => !isStoreExcluded(part))
  .map(part => ({ ...part, storeOnly: false }))

const catalogStoreIds = new Set(catalogStoreParts.map(part => part.id))
const kitStoreNames = new Set()

const kitOnlyStoreParts = kitParts
  .filter(part => {
    const key = storeNameKey(part.name)
    if (kitStoreNames.has(key)) return false
    kitStoreNames.add(key)
    const catalogPart = findCatalogPartForStorePart(part)
    return !catalogPart || !catalogStoreIds.has(catalogPart.id)
  })
  .map(part => ({ id: storeIdFor(part.name), name: part.name, category: storeCategoryFor(part), preview: '', storeOnly: true }))

const storeParts = [...catalogStoreParts, ...kitOnlyStoreParts]

export default storeParts
