// A straight train spans r(first) + 2*sum(r(idlers)) + r(last).
// Idlers change direction, but the endpoint tooth counts determine the ratio.
export function planGearTrain(gears, ratio, distance, pitch, tolerance, maxGears = 32) {
  const [a, b] = String(ratio).split(':').map(Number)
  if (!(a > 0 && b > 0 && distance > 0 && pitch > 0)) return null
  const catalog = gears.filter(g => Number.isInteger(g.teeth) && g.teeth > 0)
    .sort((a, b) => b.teeth - a.teeth || String(a.part.id).localeCompare(String(b.part.id)))
  const target = distance * 24 / pitch, slack = tolerance * 24 / pitch
  let best = null
  for (const first of catalog) for (const last of catalog) {
    if (Math.abs(first.teeth / last.teeth - a / b) > .001) continue
    const remainder = (target - first.teeth - last.teeth) / 2
    if (remainder < -slack / 2) continue
    const paths = new Map([[0, []]])
    let frontier = [0]
    for (let count = 0; count <= maxGears - 2 && frontier.length; count++) {
      const hit = frontier.find(sum => Math.abs(sum - remainder) <= slack / 2)
      if (hit !== undefined) {
        const sequence = [first, ...paths.get(hit), last]
        const pitchDistance = (first.teeth + last.teeth + 2 * hit) * pitch / 24
        if (!best || sequence.length < best.gears.length || (sequence.length === best.gears.length && Math.abs(pitchDistance-distance) < Math.abs(best.pitchDistance-distance))) best = { gears: sequence, pitchDistance }
        break
      }
      if (best && count + 3 >= best.gears.length) break
      const next = []
      for (const sum of frontier) for (const gear of catalog) {
        const total = sum + gear.teeth
        if (total > remainder + slack / 2 || paths.has(total)) continue
        paths.set(total, [...paths.get(sum), gear]); next.push(total)
      }
      frontier = next
    }
  }
  return best
}
