// IQ tiles are 12.5 mm thick above the field base. Their individual CAD hulls
// overlap at the jigsaw edges: keep those visual details out of wheel contacts.
// Allow 1 mm for tile molding/CAD rounding above the nominal top. Retain walls
// and game obstacles above the floor, with the original display mesh unchanged.
export function fieldCollisionSurface(data) {
  const top = .015, bottom = .0025
  const indices = []
  for (let i=0; i<data.indices.length; i+=3) {
    const triangle = data.indices.slice(i,i+3)
    if (triangle.every(index => data.vertices[index*3+1] <= top+.001)) continue
    indices.push(...triangle)
  }
  return {
    vertices: Float32Array.from(data.vertices), indices: Uint32Array.from(indices),
    floorHalfSize: [.92235,(top-bottom)/2,1.22715],
    floorPosition: [0,(top+bottom)/2,0],
  }
}
