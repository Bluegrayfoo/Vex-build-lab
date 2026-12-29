import {meshMassProperties} from './robotAnalysis.js'

// Material densities are engineering estimates (kg/m³), not weighed part data.
// Unknown/imported parts get ABS instead of disappearing from the simulation.
export function physicalMaterial(part) {
 const n=`${part.name||''} ${part.material||''}`.toLowerCase()
 if(/steel|metal shaft/.test(n)||(/shaft/.test(n)&&!/plastic|collar|spacer|bushing|motor|snap/.test(n)))return {density:7850,friction:.3,kind:'steel estimate'}
 if(/alumin/.test(n))return {density:2700,friction:.3,kind:'aluminum estimate'}
 if(/rubber|silicone|tire|tyre|intake.*belt|traction/.test(n))return {density:1100,friction:1,kind:'rubber estimate'}
 if(/low.friction|idler/.test(n))return {density:1150,friction:.15,kind:'nylon estimate'}
 if(/sheet|pet\b/.test(n))return {density:1380,friction:.3,kind:'PET estimate'}
 if(/rope/.test(n))return {density:900,friction:.6,kind:'braided fiber estimate'}
 if(/motor|brain|battery/.test(n))return {density:1600,friction:.4,kind:'electronics bulk estimate'}
 return {density:1040,friction:.4,kind:'ABS estimate'}
}
const masses=new WeakMap()
export function measuredPartMass(part,geometry,scale) {
 let measured=masses.get(geometry)
 if(!measured){measured=meshMassProperties(geometry);masses.set(geometry,measured)}
 if(!geometry.boundingBox)geometry.computeBoundingBox()
 const box=geometry.boundingBox,size=box.max.clone().sub(box.min),envelope=size.x*size.y*size.z
 const volume=measured.volume>1e-12?Math.min(envelope,measured.volume):envelope
 return Math.max(1e-6,volume*Math.abs(scale)**3*physicalMaterial(part).density)
}
export function gearProfile(part) {
 const n=part.name||''
 if(!/gear/i.test(n)||/rack|landing|washer|bushing/i.test(n))return null
 if(/worm/i.test(n))return {kind:'worm',teeth:1,radius:null}
 const teeth=Number(n.match(/(\d+)\s*(?:Tooth|T\b)/i)?.[1])
 if(!teeth)return null
 const pitch=/34\s*DP/i.test(n)?34:24
 return {kind:/internal|ring/i.test(n)?'internal':/bevel|crown/i.test(n)?'bevel':'spur',teeth,radius:teeth*.0254/(2*pitch),pitch}
}
export const pulleyRadius=part=>{const n=part.name||'';const mm=Number(n.match(/(\d+(?:\.\d+)?)\s*mm.*pulley/i)?.[1]);const pitch=Number(n.match(/([.\d]+)x\s*Pitch.*Pulley/i)?.[1]);return /pulley|spool/i.test(n)?(mm?mm/2000:pitch?pitch*.0127/2:null):null}

