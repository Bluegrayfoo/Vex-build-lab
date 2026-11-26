// Firestore snapshots repeat documents and may arrive while SDP work is awaiting.
export function createSignalQueue() {
  const seen = new Set()
  let tail = Promise.resolve()
  return (signals, handle, onError) => {
    const timestamp = signal => (signal.createdAt?.seconds || 0) * 1000 + (signal.createdAt?.nanoseconds || 0) / 1e6
    for (const signal of [...signals].sort((a, b) => timestamp(a) - timestamp(b))) {
      if (seen.has(signal.id)) continue
      seen.add(signal.id) // Reserve synchronously, before any asynchronous work.
      tail = tail.then(() => handle(signal)).catch(error => { onError(error) })
    }
    return tail
  }
}

export async function applyMeetingAnswer(pc, description, negotiationId) {
  if (negotiationId && pc.negotiationId !== negotiationId) return false
  await pc.offerReady
  if (pc.signalingState !== 'have-local-offer' && pc.signalingState !== 'have-remote-pranswer') return false
  await pc.setRemoteDescription(description)
  return true
}

export function meetingPeerStatus(pc) {
  if (pc.connectionState === 'closed' || pc.signalingState === 'closed') return 'closed'
  if (pc.connectionState === 'failed' || pc.iceConnectionState === 'failed') return 'failed'
  if (pc.iceConnectionState === 'disconnected' || pc.connectionState === 'disconnected') return 'disconnected'
  if (pc.connectionState === 'connected' || ['connected', 'completed'].includes(pc.iceConnectionState)) return 'connected'
  return 'connecting'
}

export function currentMeetingSignals(signals, since) {
  // Wait for confirmed server timestamps. Historical offers must not replace a
  // fresh connection when Firestore replays the call's entire signal collection.
  return signals.filter(signal => signal.createdAt &&
    signal.createdAt.seconds * 1000 + (signal.createdAt.nanoseconds || 0) / 1e6 >= since)
}

export function callConnectionMessage(pc) {
  if (!pc.remoteDescription) return 'Waiting for the other person’s browser to answer. Both people should refresh and rejoin if this continues.'
  return `Media connection could not get through the network (ICE: ${pc.iceConnectionState}). Try Retry media. A TURN relay is needed if this network blocks direct calls; none is configured yet.`
}
