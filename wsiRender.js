import * as THREE from 'three'
import {depthPoint,viewingFrustum} from './wsiModel'
export async function renderSurroundings(scan,eye=scan.eye) {
  const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(),resources=[]
  scene.background=new THREE.Color('#343b43')
  try{
    const ratio=scan.screenWidth/scan.screenHeight
    renderer.setSize(ratio>=1?1200:Math.round(1200*ratio),ratio>=1?Math.round(1200/ratio):1200)
    renderer.outputColorSpace=THREE.SRGBColorSpace
    camera.matrixAutoUpdate=false
    camera.matrix.fromArray(scan.screenToWorld).multiply(new THREE.Matrix4().makeTranslation(...eye))
    camera.matrixWorld.copy(camera.matrix);camera.matrixWorldInverse.copy(camera.matrix).invert()
    const f=viewingFrustum(scan,eye)
    camera.projectionMatrix.makePerspective(f.left,f.right,f.top,f.bottom,f.near,f.far)
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    for(const frame of scan.frames){
      const texture=await new THREE.TextureLoader().loadAsync(`data:image/jpeg;base64,${frame.jpeg}`)
      resources.push(texture);texture.colorSpace=THREE.SRGBColorSpace
      if(texture.image.width>2048||texture.image.height>2048)throw new Error('Scan texture is too large.')
      const positions=[],uv=[],indices=[],grid=[],step=4
      for(let y=0;y<frame.depthHeight;y+=step){const row=[]
        for(let x=0;x<frame.depthWidth;x+=step){
          row.push({index:positions.length/3,d:frame.depth[y*frame.depthWidth+x]})
          positions.push(...depthPoint(frame,x,y));uv.push((x+.5)/frame.depthWidth,1-(y+.5)/frame.depthHeight)
        }grid.push(row)
      }
      const triangle=(a,b,c)=>{
        const lo=Math.min(a.d,b.d,c.d),hi=Math.max(a.d,b.d,c.d)
        // Do not bridge holes or silhouette discontinuities with invented surfaces.
        if(lo>=.15&&hi-lo<.10+lo*.04)indices.push(a.index,b.index,c.index)
      }
      for(let y=1;y<grid.length;y++)for(let x=1;x<grid[y].length;x++){
        const a=grid[y-1][x-1],b=grid[y-1][x],c=grid[y][x-1],d=grid[y][x]
        triangle(a,c,b);triangle(b,c,d)
      }
      const geometry=new THREE.BufferGeometry()
      geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3))
      geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geometry.setIndex(indices)
      // Captured color already includes room lighting; relighting would double it.
      const material=new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide})
      resources.push(geometry,material)
      const mesh=new THREE.Mesh(geometry,material)
      mesh.matrixAutoUpdate=false;mesh.matrix.fromArray(frame.cameraToWorld);scene.add(mesh)
    }
    renderer.render(scene,camera)
    return await new Promise((resolve,reject)=>renderer.domElement.toBlob(blob=>blob?resolve(blob):reject(new Error('Could not render the scan.')),'image/jpeg',.92))
  }finally{resources.forEach(resource=>resource.dispose());renderer.dispose();renderer.forceContextLoss()}
}
