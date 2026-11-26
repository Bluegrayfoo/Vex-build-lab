import {competitionMatches} from './competitionCatalog.js'
export const catalogModes=['simple','competition','hexbug','all']
export const normalizePartName = name => String(name).toLowerCase().replaceAll('×', 'x').replace(/[^a-z0-9]/g, '')
export function catalogForMode(parts, mode) {
  const simple = parts.filter(part => part.catalogMode !== 'all')
  if (!['competition','hexbug','all'].includes(mode)) return simple
  const official = parts.filter(part => part.catalogMode === 'all')
  const names = new Set(official.map(part => normalizePartName(part.name)))
  const all=[...simple.filter(part => !names.has(normalizePartName(part.name))), ...official]
  if(mode==='all')return all
  const simpleNames=new Set(simple.map(p=>normalizePartName(p.name)))
  const extraIds=new Set(competitionMatches(parts).flatMap(match=>match.parts.map(p=>p.id)))
  const competition=[...simple,...official.filter(p=>extraIds.has(p.id)&&!simpleNames.has(normalizePartName(p.name)))]
  if(mode==='competition')return competition
  const competitionNames=new Set(competition.map(p=>normalizePartName(p.name)))
  return all.filter(p=>!competitionNames.has(normalizePartName(p.name)))
}
export function readCatalogMode(storage) {
  try { const mode=storage.getItem('vex-parts-catalog-mode');return catalogModes.includes(mode)?mode:'simple' } catch { return 'simple' }
}
