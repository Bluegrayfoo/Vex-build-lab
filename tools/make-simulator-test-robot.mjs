import { initializeApp } from 'firebase/app'
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth'
import { collection, doc, getDocs, getFirestore, serverTimestamp, setDoc } from 'firebase/firestore'
import parts from '../partsCatalog.js'

const firebaseConfig = {
  apiKey: 'AIzaSyDaUnlaS9kRJrJtgeI8owbn6lwe370L8yY',
  authDomain: 'gb-vex-build-lab.firebaseapp.com',
  projectId: 'gb-vex-build-lab',
  storageBucket: 'gb-vex-build-lab.firebasestorage.app',
  messagingSenderId: '954536646997',
  appId: '1:954536646997:web:e8dbda08882107380a37dc',
}

const accountEmail = (username) => `${username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '')}@users.gb-vex-build-lab.invalid`
const [username, password, projectName = 'Simulator WASD Test Robot'] = process.argv.slice(2)

if (!username || !password) {
  console.error('Usage: npm run make:sim-test-robot -- <username> <password> [project name]')
  process.exit(1)
}

const app = initializeApp(firebaseConfig)
const auth = getAuth(app)
const db = getFirestore(app)

const byId = new Map(parts.map(part => [part.id, part]))
const mustPart = (id) => {
  const part = byId.get(id)
  if (!part) throw new Error(`Missing catalog part: ${id}`)
  return part
}

const placedPart = (id, instanceId, position, rotation = [0, 0, 0], color = null) => {
  const part = mustPart(id)
  return {
    ...part,
    id: instanceId,
    stepId: 'drive-base-step',
    color: color ?? part.color,
    position,
    rotation,
  }
}

const placed = [
  placedPart('beams-and-plates-2x-beams-folder-7to10-4', 'left-side-rail', [-1.15, 0.32, 0], [0, Math.PI / 2, 0], '#ef402d'),
  placedPart('beams-and-plates-2x-beams-folder-7to10-4', 'right-side-rail', [1.15, 0.32, 0], [0, Math.PI / 2, 0], '#ef402d'),
  placedPart('beams-and-plates-2x-beams-folder-2to6-2', 'front-cross-rail', [0, 0.48, -1.05], [0, 0, 0], '#ef402d'),
  placedPart('beams-and-plates-2x-beams-folder-2to6-2', 'rear-cross-rail', [0, 0.48, 1.05], [0, 0, 0], '#ef402d'),
  placedPart('beams-and-plates-1x-beams-folder-1x1to6-2', 'top-left-brace', [-0.58, 1.12, 0], [0, Math.PI / 2, 0], '#ef402d'),
  placedPart('beams-and-plates-1x-beams-folder-1x1to6-2', 'top-right-brace', [0.58, 1.12, 0], [0, Math.PI / 2, 0], '#ef402d'),
  placedPart('supplied-robot-brain-2nd-generation', 'brain', [0, 1.82, -0.12], [0, 0, 0], '#202327'),
  placedPart('supplied-robot-battery', 'battery', [0, 1.22, 0.68], [0, Math.PI / 2, 0], '#30343b'),
  placedPart('supplied-smart-motor', 'left-drive-motor', [-1.62, 0.92, 0.58], [0, Math.PI / 2, 0], '#202327'),
  placedPart('supplied-smart-motor', 'right-drive-motor', [1.62, 0.92, 0.58], [0, -Math.PI / 2, 0], '#202327'),
  placedPart('rotation-shaftset-5', 'front-left-axle', [-1.55, 0.72, -0.82], [0, 0, -Math.PI / 2], '#2563eb'),
  placedPart('rotation-shaftset-5', 'front-right-axle', [1.55, 0.72, -0.82], [0, 0, -Math.PI / 2], '#2563eb'),
  placedPart('rotation-shaftset-5', 'rear-left-axle', [-1.55, 0.72, 0.82], [0, 0, -Math.PI / 2], '#2563eb'),
  placedPart('rotation-shaftset-5', 'rear-right-axle', [1.55, 0.72, 0.82], [0, 0, -Math.PI / 2], '#2563eb'),
  placedPart('assembled-200-mm-travel-wheel', 'front-left-wheel', [-1.98, 0.75, -0.82], [0, 0, -Math.PI / 2], '#111827'),
  placedPart('assembled-200-mm-travel-wheel', 'front-right-wheel', [1.98, 0.75, -0.82], [0, 0, -Math.PI / 2], '#111827'),
  placedPart('assembled-200-mm-travel-wheel', 'rear-left-wheel', [-1.98, 0.75, 0.82], [0, 0, -Math.PI / 2], '#111827'),
  placedPart('assembled-200-mm-travel-wheel', 'rear-right-wheel', [1.98, 0.75, 0.82], [0, 0, -Math.PI / 2], '#111827'),
  placedPart('pins-and-standoffs-pinset-1', 'front-left-frame-pin', [-1.15, 0.72, -1.05], [0, 0, 0], '#111827'),
  placedPart('pins-and-standoffs-pinset-1', 'front-right-frame-pin', [1.15, 0.72, -1.05], [0, 0, 0], '#111827'),
  placedPart('pins-and-standoffs-pinset-1', 'rear-left-frame-pin', [-1.15, 0.72, 1.05], [0, 0, 0], '#111827'),
  placedPart('pins-and-standoffs-pinset-1', 'rear-right-frame-pin', [1.15, 0.72, 1.05], [0, 0, 0], '#111827'),
]

const projectId = `sim-wasd-test-${Date.now()}`
const data = {
  placed,
  attachments: [],
  steps: [{ id: 'drive-base-step', name: 'Box drivetrain with electronics' }],
  activeStep: 0,
  magicStep: 0,
  simulator: { driveType: 'fourWheel' },
  groups: [{ ids: placed.map(part => part.id) }],
}

const credential = await signInWithEmailAndPassword(auth, accountEmail(username), password)
const existing = (await getDocs(collection(db, 'users', credential.user.uid, 'projects'))).docs.map(snapshot => ({ id: snapshot.id, ...snapshot.data() }))
const sizeBytes = new TextEncoder().encode(JSON.stringify(data)).length
const usedBytes = existing.reduce((sum, project) => sum + (project.sizeBytes ?? 0), 0) + sizeBytes

await setDoc(doc(db, 'users', credential.user.uid, 'projects', projectId), {
  name: projectName,
  data,
  sizeBytes,
  updatedAt: serverTimestamp(),
}, { merge: true })
await setDoc(doc(db, 'users', credential.user.uid), {
  usedBytes,
  quotaBytes: 1024 ** 3,
}, { merge: true })

console.log(`Created project "${projectName}" (${projectId}) for ${username}.`)
console.log('Reload Build Lab, open the project from Studio, then click Simulator and use WASD.')
