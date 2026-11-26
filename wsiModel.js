export const MAX_SCAN_BYTES = 32 * 1024 * 1024
const fail = message => { throw new Error(`Invalid W-SI scan: ${message}`) }
const finite = (a, n) => Array.isArray(a) && a.length === n && a.every(Number.isFinite)
function pose(a) {
  if (!finite(a,16) || a.some(v=>Math.abs(v)>10000) || Math.abs(a[15]-1)>.001 || [3,7,11].some(i=>Math.abs(a[i])>.001)) return false
  for(let c=0;c<3;c++)for(let d=0;d<3;d++){
    const dot=a[c*4]*a[d*4]+a[c*4+1]*a[d*4+1]+a[c*4+2]*a[d*4+2]
    if(Math.abs(dot-(c===d?1:0))>.02)return false
  }
  return true
}
export function validateScan(scan) {
  if(scan?.format!=='vex-wsi'||scan.version!==1)fail('expected a version 1 .wsi.json file.')
  if(!Array.isArray(scan.frames)||!scan.frames.length||scan.frames.length>24)fail('expected 1–24 captured views.')
  if(!pose(scan.screenToWorld))fail('screen calibration is missing.')
  if(!Number.isFinite(scan.screenWidth)||!Number.isFinite(scan.screenHeight)||scan.screenWidth<.05||scan.screenWidth>.4||scan.screenHeight<.05||scan.screenHeight>.4)fail('screen dimensions must be in meters.')
  if(!finite(scan.eye,3)||scan.eye[2]<.15||scan.eye[2]>1.5||scan.eye.slice(0,2).some(v=>Math.abs(v)>.5))fail('invalid viewing position.')
  let pixels=0, imageBytes=0
  for(const f of scan.frames){
    if(!pose(f.cameraToWorld)||!finite(f.intrinsics,4)||f.intrinsics[0]<=0||f.intrinsics[1]<=0)fail('invalid camera calibration.')
    for(const key of ['depthWidth','depthHeight','imageWidth','imageHeight'])if(!Number.isInteger(f[key])||f[key]<2||f[key]>(key.startsWith('depth')?512:8192))fail('invalid image dimensions.')
    pixels+=f.depthWidth*f.depthHeight
    if(pixels>2000000||!finite(f.depth,f.depthWidth*f.depthHeight)||f.depth.some(d=>d<0||d>8))fail('invalid or oversized depth map.')
    if(typeof f.jpeg!=='string'||f.jpeg.length>1500000||!/^\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(f.jpeg))fail('expected an embedded JPEG image.')
    imageBytes+=f.jpeg.length
    if(imageBytes>16000000)fail('image payload is too large.')
  }
  return scan
}
// ARKit optical depth uses +x right, +y down, +z forward in image space.
// Its camera world transform uses +x right, +y up, -z forward.
export function depthPoint(frame,x,y) {
  const d=frame.depth[y*frame.depthWidth+x]
  const [fx,fy,cx,cy]=frame.intrinsics
  const u=(x+.5)*frame.imageWidth/frame.depthWidth
  const v=(y+.5)*frame.imageHeight/frame.depthHeight
  return [(u-cx)*d/fx,-(v-cy)*d/fy,-d]
}
export function viewingFrustum(scan,eye=scan.eye,near=.01) {
  const [x,y,z]=eye
  return {left:(-scan.screenWidth/2-x)*near/z,right:(scan.screenWidth/2-x)*near/z,
    top:(scan.screenHeight/2-y)*near/z,bottom:(-scan.screenHeight/2-y)*near/z,near,far:30}
}
