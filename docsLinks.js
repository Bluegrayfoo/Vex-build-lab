export function documentPath(id, classroomId = '', ownerUid = '') {
  const params = new URLSearchParams({ id, class: classroomId })
  if (!classroomId && ownerUid) params.set('owner', ownerUid)
  return `/docs?${params}`
}
export function readDocumentLink(search) {
  const params = new URLSearchParams(search), id = params.get('id') || '', classroomId = params.get('class') || '', ownerUid = params.get('owner') || ''
  if ((id && !/^doc-[a-zA-Z0-9-]{1,60}$/.test(id)) || [classroomId, ownerUid].some(value => value.includes('/') || value.length > 128)) throw new Error('This document link is invalid.')
  return { id, classroomId, ownerUid, explicitScope: params.has('class') || !!id }
}
