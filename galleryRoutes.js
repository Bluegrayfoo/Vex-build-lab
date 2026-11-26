export function galleryPath(classroomId = '', projectId = '') {
  if (classroomId) return `/classroom/gallery?id=${encodeURIComponent(classroomId)}${projectId ? `&project=${encodeURIComponent(projectId)}` : ''}`
  return projectId ? `/gallery/project?id=${encodeURIComponent(projectId)}` : '/gallery'
}
