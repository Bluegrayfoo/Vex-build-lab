import catalog from './partsCatalog.js'
import { defaultPartMaterial } from './partMaterials.js'

const byModel=new Map(catalog.map(part=>[part.model,part]))
// Previous releases stored computed defaults on instances. They are not user
// paint choices; migrate them at render time, including copied/imported builds.
const retiredColors=new Set(['#b0b3b2','#d95a3e','#ee4b2b','#5574dd','#397b9b','#e19024','#a5a7a9','#25282b','#168ac4','#dceaf0','#e9c678','#eee8d8','#777d7e','#aeb5bb','#e4e5e2','#d6d7d5','#202427','#e9b632','#303437','#d94732','#e4b834','#eb963c','#448b9b'])
const retiredOpacities=new Set([.28,.58,.72,.82])
export function partAppearance(part) {
  const source=byModel.get(part.model)
  const material=defaultPartMaterial(source||part)
  // Replace old generated category colors without overwriting deliberate recolors.
  const oldDefault=part.color===source?.legacyColor || retiredColors.has(part.color?.toLowerCase())
  const color=part.color && (!oldDefault || part.colorOverride) ? part.color : material.color
  const requestedOpacity=retiredOpacities.has(part.opacity)&&!part.opacityOverride ? 1 : part.opacity
  const opacity=Math.min(material.opacity,Number.isFinite(requestedOpacity)?Math.max(0,Math.min(1,requestedOpacity)):1)
  return {...material,color,opacity,transparent:opacity<1,depthWrite:opacity>=.8}
}
