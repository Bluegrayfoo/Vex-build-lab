import { Component, Suspense, useEffect, useMemo, useRef } from 'react'
import { Canvas, useLoader, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { Box3, Vector3 } from 'three'
import { STLLoader } from 'three/addons/loaders/STLLoader.js'
import { normalizePartGeometry } from './Builder3D'

class ViewBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? <div className="nb-model-fallback">Could not load this 3D view. {this.props.poster && <img src={this.props.poster} alt="Saved build view" />}</div> : this.props.children }
}
function Part({ item }) {
  const source = useLoader(STLLoader, item.model)
  const geometry = useMemo(() => normalizePartGeometry(source, item.name, item.model), [source, item.name, item.model])
  useEffect(() => () => geometry.dispose(), [geometry])
  return <mesh geometry={geometry} position={item.position} rotation={item.rotation} scale={item.scale}><meshStandardMaterial color={item.color || '#7291b9'} roughness={.48} /></mesh>
}
function Scene({ object, api }) {
  const group = useRef(), controls = useRef(), initialView = useRef(object.view)
  const { camera, gl, scene, invalidate } = useThree()
  useEffect(() => {
    const box = new Box3().setFromObject(group.current), center = box.getCenter(new Vector3()), size = box.getSize(new Vector3())
    const radius = Math.max(size.length() / 2, .1)
    const distance = radius / Math.sin(Math.atan(Math.tan(camera.fov * Math.PI / 360) * Math.min(1, camera.aspect))) * 1.2
    camera.position.copy(center).add(new Vector3(1, .7, 1).normalize().multiplyScalar(distance))
    controls.current.target.copy(center)
    const saved = initialView.current
    if (saved?.position?.length === 3 && saved?.target?.length === 3) { camera.position.fromArray(saved.position); controls.current.target.fromArray(saved.target) }
    camera.near = Math.max(.001, radius / 1000); camera.far = Math.max(1000, distance * 20); camera.updateProjectionMatrix()
    controls.current.update(); invalidate()
    api.current = () => {
      gl.render(scene, camera)
      return { poster: gl.domElement.toDataURL('image/webp', .8), view: { position: camera.position.toArray(), target: controls.current.target.toArray() } }
    }
    return () => { api.current = null }
  }, [object.id, camera, gl, scene, invalidate, api]) // Stored view is applied only when mounting, not while orbiting.
  return <><ambientLight intensity={1.8} /><directionalLight position={[8, 12, 5]} intensity={2.5} /><directionalLight position={[-8, 5, -3]} intensity={1} /><group ref={group}>{object.items.map((item, index) => <Part key={index} item={item} />)}</group><OrbitControls ref={controls} makeDefault enableDamping={false} /></>
}
export default function NotebookModelView({ object, onSave, onClose }) {
  const api = useRef()
  return <div className="nb-model-live" onPointerDown={e => e.stopPropagation()} onWheel={e => e.stopPropagation()}><ViewBoundary poster={object.poster}><Canvas frameloop="demand" dpr={[1, 1.5]} gl={{ preserveDrawingBuffer: true }} camera={{ position: [8, 6, 8], fov: 40 }}><color attach="background" args={['#edf1f7']} /><Suspense fallback={null}><Scene object={object} api={api} /></Suspense></Canvas></ViewBoundary><div className="nb-model-controls"><span>Drag to orbit · scroll to zoom</span>{onSave && <button onClick={() => { const result = api.current?.(); if (result) onSave(result) }}>Save this view</button>}<button onClick={onClose}>Done</button></div></div>
}
