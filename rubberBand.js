import { CatmullRomCurve3, Euler, Quaternion, Vector3 } from 'three'

export function rubberAnchor(item, worldPoint) {
  return new Vector3(...worldPoint).sub(new Vector3(...item.position))
    .applyQuaternion(new Quaternion().setFromEuler(new Euler(...item.rotation)).invert())
    .divideScalar(item.scale || .025).toArray()
}

export function rubberAnchorWorld(item, anchor = [0, 0, 0]) {
  return new Vector3(...anchor).multiplyScalar(item.scale || .025)
    .applyEuler(new Euler(...item.rotation)).add(new Vector3(...item.position))
}

export function rubberBandCurve(attachment, first, second) {
  const a = rubberAnchorWorld(first, attachment.firstAnchor), b = rubberAnchorWorld(second, attachment.secondAnchor)
  const direction = b.clone().sub(a)
  if (direction.lengthSq() < 1e-10) return null
  direction.normalize()
  // Pick a stable plane containing both endpoints, including vertical spans.
  const basis = [new Vector3(0, 0, 1), new Vector3(0, 1, 0), new Vector3(1, 0, 0)]
    .sort((u, v) => Math.abs(u.dot(direction)) - Math.abs(v.dot(direction)))[0]
  const side = direction.clone().cross(basis).normalize(), radius = .08, points = []
  for (const [center, start] of [[a, Math.PI / 2], [b, -Math.PI / 2]]) {
    for (let i = 0; i <= 12; i++) {
      const angle = start + i * Math.PI / 12
      points.push(center.clone().addScaledVector(side, Math.sin(angle) * radius).addScaledVector(direction, Math.cos(angle) * radius))
    }
  }
  return new CatmullRomCurve3(points, true, 'centripetal')
}
