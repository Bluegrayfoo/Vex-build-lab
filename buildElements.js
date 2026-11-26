export function elementParts(document, catalog) {
  return document.parts.map(entry => {
    const part = catalog.find(part => part.model === entry.part || part.id === entry.part)
    if (!part) throw new Error(`Missing catalog part: ${entry.label || entry.part}`)
    return { ...part, name: entry.label || part.name, color: entry.color || part.color,
      position: entry.position.map(value => value / 40),
      rotation: entry.rotation.map(value => value * Math.PI / 180) }
  })
}
