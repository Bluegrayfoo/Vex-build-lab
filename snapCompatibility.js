export function compatibleSnapTypes(type){
  return ({pin:['hole'],shaft:['hole','shaftHole'],hole:['pin','shaft'],shaftHole:['shaft']})[type]??[]
}
export const snapTypesMatch=(first,second)=>compatibleSnapTypes(first).includes(second)
