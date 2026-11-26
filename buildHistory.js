import {stateEqual} from './stateEqual.js'
export function recordBuildSnapshot(entries, index, snapshot, dragging) {
  if (dragging || stateEqual(entries[index], snapshot)) return { entries, index }
  return { entries: [...entries.slice(0, index + 1), snapshot], index: index + 1 }
}
import {applyProjectDelta} from './projectCollaborationModel.js'

export function rebaseBuildSnapshot(snapshot,delta) {
  const rebased=applyProjectDelta({...snapshot,groups:(snapshot.groups??[]).map(ids=>({ids}))},delta)
  // Collaboration includes fields outside build history (for example coding).
  // Keep the same snapshot shape so restoring it cannot create a new edit.
  return {...Object.fromEntries(Object.keys(snapshot).map(key=>[key,rebased[key]])),groups:(rebased.groups??[]).map(g=>Array.isArray(g)?g:g.ids).filter(Array.isArray)}
}

