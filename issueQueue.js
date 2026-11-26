// Queue only a reference. The authenticated worker reads the immutable report
// and constructs the trusted prompt itself; browser text is never executable.
export function issueQueueRequest(issueId, user, createdAt) {
  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(issueId)) throw new Error('Invalid issue ID.')
  return {source:'issue',issueId,ownerUid:user.uid,loginName:user.email.split('@')[0].toLowerCase(),conversationId:`issue-${issueId}`,text:'',status:'queued',response:'',createdAt}
}
