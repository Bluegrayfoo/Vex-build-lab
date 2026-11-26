// Millimetres in normalizePartGeometry's centered electronic-part frame.
// Measured from closed 2.1 mm-radius bore contours in the supplied STLs.
// Positions are bore midpoints; axes face the accessible mounting side.
const five = (x, depth, yOffset = 0) => [
  ...[-6.35, 6.35].flatMap(y => [-6.35, 6.35].map(z => ['hole', [x, y + yOffset, z], [-1, 0, 0], depth])),
  ['hole', [x, yOffset, 0], [-1, 0, 0], depth],
]
export const SENSOR_MOUNTS = {
  // Brain: eight blind mounting bores per side, measured in the normalized STL.
  // The bore mouths are at Z=±37.1941, bottoms at ±31.7836 (not the housing's
  // outermost Z=±38.1). Use the full bore midpoint/depth so collars meet the mouth.
  'Robot Brain (2nd generation)': Array.from({length:8},(_,i)=>(i-3.5)*12.7).flatMap(x=>[-1,1].map(side=>
    ['hole',[x,-10.9075,side*34.48885],[0,0,side],5.4105])),
  // Bores run from X=-11.811 to -7.239.
  'Optical Sensor': five(-9.525, 4.572),
  'Distance Sensor': five(-9.525, 4.572),
  // Bores run from X=-14.950 to -9.650; CAD center offset is intentional.
  'Touch LED': five(-12.3, 5.3, -0.00134),
  // Bores run from X=-11.775 to -6.475.
  'Gyro Sensor': five(-9.125, 5.3),
  'Bumper Switch': [
    ...[-6.35, 6.35].flatMap(x => [-6.35, 6.35].map(y => ['hole', [x, y, 11.1695], [0, 0, 1], 4.547])),
    ['hole', [0, 0, 11.1695], [0, 0, 1], 4.547],
    ...[-19.05, 19.05].flatMap(x => [-6.35, 6.35].map(y => ['hole', [x, y, -10.393], [0, 0, -1], 4.572])),
  ],
}
