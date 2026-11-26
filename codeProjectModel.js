import {newId} from './browserCompat'
import {makeDefaultStack,getProjectStacks,syncRenderedBlockToDevices,getDevices,slugifyIdentifier,buildDevicePython,buildProjectPython} from './granolaCodeModel'
import {codePython} from './legacyCodeModel'
export function newProgram(name='Untitled Program') {
  return {id:newId(),name,stacks:[makeDefaultStack()],arrangeBlocks:[],devices:[],variables:[],customBlocks:[],updatedAt:Date.now(),format:'vex-code-v2'}
}
export function mergeConnectedDevices(project, connected) {
  const devices=getDevices(project)
  for(const device of getDevices({devices:connected})) {
    const existing=devices.findIndex(d=>d.physicalId===device.physicalId&&device.physicalId || d.type===device.type&&d.ports?.length===1&&d.ports[0]===device.ports?.[0])
    if(existing>=0) devices[existing]={...devices[existing],...device,id:devices[existing].id,name:devices[existing].name}
    else if(!devices.some(d=>d.ports?.some(port=>device.ports?.includes(port)))) {
      const next={...device};let suffix=2
      while(devices.some(d=>d.name===next.name))next.name=`${device.name}_${suffix++}`
      devices.push(next)
    }
  }
  return {...project,devices}
}
export function migrateProgram(project) {
  if(project.stacks?.length)return {...project,id:project.id||newId(),name:project.name||project.title||'Imported program'}
  if(project.blocks?.some(block=>block.blockId))return {...newProgram(project.name),...project,stacks:[makeDefaultStack()],python:codePython(project),pythonMode:true,migrationNote:'Earlier Build Lab program preserved as editable Python.'}
  return {...newProgram(project.name),...project,id:project.id||newId(),stacks:[makeDefaultStack(project.blocks)]}
}
export function simulationSource(project) {
  if(project.pythonMode)return project.python||''
  const devices=getDevices(project),stacks=getProjectStacks(project).map(stack=>({...stack,blocks:(stack.blocks||[]).map(block=>syncRenderedBlockToDevices(block,devices))}))
  const variables=(project.variables||[]).map(v=>slugifyIdentifier(typeof v==='string'?v:v.name,'myVariable'))
  const program=buildProjectPython(stacks).replace(/^when_started(\d+)\(\)$/gm,'Thread(when_started$1)').replace(/global ([^\n]+)/g,(_,names)=>'global '+[...new Set([...names.split(',').map(n=>n.trim()),...variables])].join(', '))
  return ['# Build Lab blocks','from vex import *','import math','import urandom','brain = Brain()','controller = Controller()','drivetrain = DriveTrain()','brain_inertial = Inertial()',buildDevicePython(devices),...variables.map(name=>`${name} = 0`),program].join('\n')
}
