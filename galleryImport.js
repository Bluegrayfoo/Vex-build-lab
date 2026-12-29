import {galleryBuild} from './galleryModel.js'

export async function importGalleryProject({user,entry,id,loadProjects,saveProject}) {
  if(!user)throw new Error('Sign in to import this build into your projects.')
  if(!entry)throw new Error('Wait for the gallery build to finish loading.')
  // Import the complete public snapshot, including its steps and groups.
  const project={id,name:entry.title,data:galleryBuild(entry.data)}
  const existing=await loadProjects(user.uid)
  const saved=await saveProject(user.uid,project,existing)
  return {...project,...saved}
}
