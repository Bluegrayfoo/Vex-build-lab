// Projects use JSON for exports and size accounting. Send that same representation
// to Firestore: absent object fields are omitted and empty array slots become null.
export function projectSaveData(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Project data is missing or invalid. Your project was not overwritten.')
  }
  const payload = JSON.stringify(value)
  const data = JSON.parse(payload)
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('Project data is missing or invalid. Your project was not overwritten.')
  }
  return { data, sizeBytes: new TextEncoder().encode(payload).length }
}
