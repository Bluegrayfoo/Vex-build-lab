export function meetingInvitationPatch(meeting, members, inviter) {
  if (meeting.status === 'ended') throw new Error('This call has ended.')
  if (meeting.participants?.[inviter.uid]?.status !== 'accepted') throw new Error('Join the call before inviting people.')
  const invited = [...new Map(members.map(member => [member.uid, member])).values()]
    .filter(member => member.uid !== inviter.uid && !['accepted', 'ringing'].includes(meeting.participants?.[member.uid]?.status))
  const patch = {
    attendeeUids: [...new Set([...(meeting.attendeeUids || []), ...invited.map(m => m.uid)])],
    invitedUids: [...new Set([...(meeting.invitedUids || []), ...invited.map(m => m.uid)])],
  }
  for (const member of invited) patch[`participants.${member.uid}`] = {
    uid: member.uid, username: member.username, status: 'ringing', invitedByUsername: inviter.username,
  }
  return patch
}
