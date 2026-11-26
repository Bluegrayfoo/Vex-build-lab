// Default IQ material families. Color variants can still be chosen per part.
// STL has no material channels, so assembled electronics use their housing finish.
export function defaultPartMaterial(part) {
  const name=(part.name||part.label||'').toLowerCase().replaceAll('×','x')
  const kind=`${name} ${part.material||''} ${part.category||''}`.toLowerCase()
  // Colors sampled from VEX's IQ Gen 2 parts-poster SVG fills, not UI categories.
  // See docs/part-materials.md for source files and the verified exceptions.
  const plastic={color:'#b0b3b2',opacity:1,roughness:.72,metalness:0}
  const rubber={...plastic,color:'#25282a',roughness:.88,metalness:0}
  const blue={...plastic,color:'#0075c9'}
  if(/plastic sheet/.test(name)) return {...plastic,color:'#a9ccdf',opacity:.85}
  if(/windscreen|windshield|clear|transparent|glass/.test(kind)) return {...plastic,color:'#a9cbd9'}
  if(/wood|plywood/.test(kind))return {...plastic,color:'#b88a54',roughness:.85,metalness:0}
  if(/steel|alumin|metal/.test(kind))return {...plastic,color:'#aeb5bb',roughness:.28,metalness:.75}
  if(/silicone|rubber band(?! anchor)/.test(name))return {...rubber,color:'#ff6b00',opacity:1}
  if(/rubber band anchor/.test(name))return {...plastic,color:'#2175bc'}
  if(/rubber shaft collar/.test(name))return {...rubber,color:'#3e3e3e'}
  if(/tire|intake flap|traction link|rubber|belt/.test(kind)&&!/anchor/.test(name))return rubber
  if(/rope/.test(name))return {...rubber,color:'#eee8d8'}
  if(/sensor|brain|battery|radio|touch led|bumper switch|smart motor/.test(name))return {...plastic,color:'#878c8c'}
  if(/shaft/.test(name)&&!/collar|bushing|spacer/.test(name)) {
    if(/snap shaft/.test(name))return {...plastic,color:'#f26728'}
    if(/plastic/.test(name))return {...plastic,color:'#898d8d'}
    return {...plastic,color:'#cdd0cd',roughness:.28,metalness:.75}
  }
  if(/1x1 idler pin/.test(name))return {...plastic,color:'#f26629'}
  if(/0x2 idler pin/.test(name))return {...plastic,color:'#98ca3d'}
  if(/1x1 connector pin/.test(name))return blue
  if(/1x2 connector pin/.test(name))return {...plastic,color:'#b3b4b2'}
  if(/2x2 connector pin/.test(name))return {...plastic,color:'#555959'}
  if(/0x2 connector pin/.test(name))return {...plastic,color:'#898d8d'}
  if(/0x3 connector pin/.test(name))return {...plastic,color:'#555959'}
  if(/0\.25x pitch standoff/.test(name))return {...plastic,color:'#d9d8d6'}
  if(/standoff connector/.test(name))return blue
  if(/standoff|shaft spacer|pitch spacer/.test(name))return {...plastic,color:'#25282a'}
  if(/cable anchor/.test(name))return {...plastic,color:'#3d3d3d'}
  if(/chain|tread|track tiebar/.test(name))return {...plastic,color:'#555859'}
  if(/connector|bushing|collar/.test(name))return {...plastic,color:'#d9d8d6'}
  if(/sprocket/.test(name))return {...plastic,color:'#f26728'}
  if(/washer/.test(name))return {...plastic,color:'#898d8d'}
  if(/hub/.test(name))return {...plastic,color:'#b3b4b2'}
  if(/gear|pulley|spool|lock beam/.test(name))return blue
  if(/wheel/.test(name))return /low.friction|smooth wheel/.test(name)?plastic:rubber
  if(/smooth panel/.test(name))return {...plastic,color:'#d9d8d6'}
  if(/cable|wire/.test(name))return {...rubber,color:'#202427'}
  if(/electronics/.test(kind))return {...plastic,color:'#777d7e'}
  // Only the standard kit's straight beams and plates are verified here.
  // A specialty part containing "beam", "plate" or "truss" is not evidence
  // that its manufactured color is gray.
  if(/^[12]x(?:[1-9]|1[0-468]|20) beam$/.test(name) || /^(?:3x3|4x4|4x8) plate$/.test(name))return plastic
  return {...plastic,color:'#ee4b2b'}
}
