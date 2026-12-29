export const docsVisitKey = uid => `vex-docs-visited:${uid || 'guest'}`
export function hasVisitedDocs(storage, uid) {
  try { return storage.getItem(docsVisitKey(uid)) === 'yes' } catch { return false }
}
export function markDocsVisited(storage, uid) {
  try { storage.setItem(docsVisitKey(uid), 'yes') } catch { /* Optional preference. */ }
}
