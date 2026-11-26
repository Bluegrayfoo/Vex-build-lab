// A shared, gesture-unlocked audio context keeps the ringtone consistent across pages.
let context
const getContext = () => {
  const Audio = window.AudioContext || window.webkitAudioContext
  if (!context && Audio) context = new Audio()
  return context
}
export function unlockCallAudio() {
  const audio = getContext()
  if (audio?.state === 'suspended') audio.resume().catch(() => {})
}
export const RING_NOTES = [
  [0, 659.25], [.22, 830.61], [.44, 987.77], [.82, 659.25], [1.04, 830.61], [1.26, 987.77],
]
export function startCallRingtone() {
  let stopped = false
  const active = new Set()
  const ring = () => {
    if (stopped) return
    const audio = getContext()
    if (!audio || audio.state !== 'running') return
    for (const [offset, frequency] of RING_NOTES) {
      const oscillator = audio.createOscillator(), gain = audio.createGain()
      const start = audio.currentTime + offset
      oscillator.type = 'sine'; oscillator.frequency.value = frequency
      gain.gain.setValueAtTime(0, start)
      gain.gain.linearRampToValueAtTime(.12, start + .015)
      gain.gain.exponentialRampToValueAtTime(.001, start + .38)
      oscillator.connect(gain); gain.connect(audio.destination)
      active.add(oscillator)
      oscillator.onended = () => { active.delete(oscillator); oscillator.disconnect(); gain.disconnect() }
      oscillator.start(start); oscillator.stop(start + .4)
    }
  }
  const unlock = () => { unlockCallAudio(); }
  window.addEventListener('pointerdown', unlock)
  window.addEventListener('keydown', unlock)
  unlockCallAudio(); ring()
  const timer = window.setInterval(ring, 3400)
  return () => {
    stopped = true; window.clearInterval(timer)
    window.removeEventListener('pointerdown', unlock); window.removeEventListener('keydown', unlock)
    for (const oscillator of active) { try { oscillator.stop() } catch {} }
    active.clear()
  }
}
