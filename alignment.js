export function alignmentUnits(items,groups,selectedIds,bounds){
 const selected=new Set(selectedIds),available=new Set(items.filter(p=>!p.ghost).map(p=>p.id))
 // Expand complete groups, including any overlapping legacy groups.
 let changed=true
 while(changed){changed=false;for(const group of groups)if(group.some(id=>selected.has(id)))for(const id of group)if(available.has(id)&&!selected.has(id)){selected.add(id);changed=true}}
 const remaining=new Set([...selected].filter(id=>available.has(id))),units=[]
 while(remaining.size){
  const ids=new Set([remaining.values().next().value]);let more=true
  while(more){more=false;for(const group of groups)if(group.some(id=>ids.has(id)))for(const id of group)if(remaining.has(id)&&!ids.has(id)){ids.add(id);more=true}}
  for(const id of ids)remaining.delete(id)
  if([...ids].some(id=>!bounds[id]))return [] // Wait for actual meshes; never guess from catalog dimensions.
  const min=[0,1,2].map(i=>Math.min(...[...ids].map(id=>bounds[id].min[i])))
  const max=[0,1,2].map(i=>Math.max(...[...ids].map(id=>bounds[id].max[i])))
  units.push({ids:[...ids],min,max})
 }
 return units
}
export function alignmentMoves(units,axis,fraction,referenceId=null){
 if(units.length<2||![0,1,2].includes(axis)||![0,.5,1].includes(fraction))return []
 const reference=units.find(u=>u.ids.includes(referenceId))
 const low=reference?reference.min[axis]:Math.min(...units.map(u=>u.min[axis]))
 const high=reference?reference.max[axis]:Math.max(...units.map(u=>u.max[axis]))
 const target=low+(high-low)*fraction
 return units.map(unit=>({unit,delta:[0,1,2].map(i=>i===axis?target-(unit.min[i]+(unit.max[i]-unit.min[i])*fraction):0)}))
}
export function alignParts(items,units,axis,fraction,referenceId){
 const deltas=new Map(alignmentMoves(units,axis,fraction,referenceId).flatMap(({unit,delta})=>unit.ids.map(id=>[id,delta])))
 return items.map(p=>deltas.has(p.id)?{...p,position:p.position.map((v,i)=>v+deltas.get(p.id)[i])}:p)
}
