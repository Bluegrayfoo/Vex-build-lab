import {completeAccess,verifyAccess} from './accessClient.js'
import {createSessionGuard,requireVerifiedSession} from './sessionGuard.js'
import { initializeApp } from 'firebase/app'
import { createUserWithEmailAndPassword, getAuth, reload, onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth'
import { addDoc, arrayUnion, collection, deleteDoc, doc, getDoc, getDocFromServer, getDocs, getFirestore, onSnapshot, query, serverTimestamp, setDoc, updateDoc, where, writeBatch } from './moderatedFirestore'
import { newId } from './browserCompat'
import { projectSaveData } from './projectSaveData'
import {issueQueueRequest} from './issueQueue'
import { runTransaction } from './moderatedFirestore'
import { meetingInvitationPatch } from './meetingInvites'

import { firebaseConfig } from './firebaseConfig'

const app = initializeApp(firebaseConfig)
export const auth = getAuth(app)
export const db = getFirestore(app)
export const USER_QUOTA_BYTES = 1024 ** 3
const ADMIN_DOC_ID = 'UmCuhyWNA94CA1PhAtta'
const accountEmail = (username) => `${username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '')}@users.gb-vex-build-lab.invalid`

let registrationPending = false
const profileVerifiedAt=new Map()
const accountDeleted = () => Object.assign(new Error('This account has been deleted or disabled. Please sign in with an active account.'), {code:'account/deleted'})
async function verifyActiveAccount(user,waitForEnrollment=true) {
  while(waitForEnrollment&&registrationPending)await new Promise(resolve=>setTimeout(resolve,50))
  // These independent server checks need not wait on each other's round trips.
  const identity=Promise.all([reload(user),user.getIdToken(true)])
  if(Date.now()-(profileVerifiedAt.get(user.uid)||0)<300000){await identity;return}
  const [,revoked,profile]=await Promise.all([identity,
    getDocFromServer(doc(db,'deletedAccounts',user.uid)),
    getDocFromServer(doc(db,'users',user.uid)),verifyAccess(db,user)])
  if(!profile.exists()||profile.data().deletedAt||profile.data().disabled===true||revoked.exists())throw accountDeleted()
  profileVerifiedAt.set(user.uid,Date.now())
  return profile
}
const guardedSession=createSessionGuard({
  subscribeAuth:callback=>onAuthStateChanged(auth,callback),verify:verifyActiveAccount,
  observe:(user,notify)=>{
    const changed=()=>{profileVerifiedAt.delete(user.uid);notify()}
    const stops=[onSnapshot(doc(db,'users',user.uid),{includeMetadataChanges:true},s=>{if(!s.metadata.fromCache&&!s.metadata.hasPendingWrites&&(!s.exists()||s.data()?.disabled||s.data()?.deletedAt))changed()},changed),
      onSnapshot(doc(db,'deletedAccounts',user.uid),s=>{if(!s.metadata.fromCache&&s.exists())changed()},changed),
      onSnapshot(doc(db,'accessPolicy','current'),s=>{if(!s.metadata.fromCache)changed()},changed),
      onSnapshot(doc(db,'accessGrants',user.uid),s=>{if(!s.metadata.fromCache&&!s.metadata.hasPendingWrites)changed()},changed)]
    return()=>stops.forEach(stop=>stop())
  },
  logout:async user=>{profileVerifiedAt.delete(user.uid);if(auth.currentUser?.uid===user.uid)await signOut(auth)},
  onRejected:error=>{const message=error.code==='access/required'?error.message:'Your account is no longer active. Please sign in again.';try{localStorage.removeItem('vex-release-user');sessionStorage.setItem('vex-session-message',message)}catch{};if(typeof window!=='undefined')window.dispatchEvent(new CustomEvent('vex-session-rejected',{detail:message}))}
})
export const watchAuth = callback => guardedSession.subscribe(callback)
if(typeof window!=='undefined'){
  window.addEventListener('focus',()=>void guardedSession.check())
  window.addEventListener('online',()=>void guardedSession.check())
  setInterval(()=>void guardedSession.check(),30000)
}
export const watchBuildLabSettings = (callback, onError) => onSnapshot(
  doc(db, 'blsettings', 'set'),
  snapshot => callback({ offline: Boolean(snapshot.data()?.offline) }),
  onError,
)
export const registerUser = async (username, password, accessOptions) => {
  const clean = username.trim().toLowerCase()
  const displayUsername = username.trim()
  if (!/^[a-z0-9][a-z0-9._-]{2,23}$/.test(clean)) throw new Error('Use 3–24 letters, numbers, dots, dashes, or underscores.')
  registrationPending = true
  let createdUser
  try {
  const credential = await createUserWithEmailAndPassword(auth, accountEmail(clean), password)
  createdUser=credential.user
  await setDoc(doc(db, 'users', credential.user.uid), { username: displayUsername, loginUsername: clean, usedBytes: 0, quotaBytes: USER_QUOTA_BYTES, createdAt: serverTimestamp() })
  await completeAccess(db,credential.user,accessOptions)
  await verifyActiveAccount(credential.user,false)
  registrationPending=false
  await requireVerifiedSession(guardedSession,credential.user)
  return credential.user
  } catch(error){if(createdUser&&auth.currentUser?.uid===createdUser.uid)await signOut(auth);throw error} finally { registrationPending = false }
}
export const loginUser = async (username, password, accessOptions) => {
  registrationPending=true
  let signingInUser
  try {
    const credential = await signInWithEmailAndPassword(auth, username.includes('@') ? username.trim() : accountEmail(username), password)
    signingInUser=credential.user
    profileVerifiedAt.delete(credential.user.uid)
    await completeAccess(db,credential.user,accessOptions)
    await verifyActiveAccount(credential.user,false)
    registrationPending=false
    await requireVerifiedSession(guardedSession,credential.user)
    return credential.user
  }catch(error){if(signingInUser&&auth.currentUser?.uid===signingInUser.uid)await signOut(auth);throw error}
  finally{registrationPending=false}
}
export const logoutUser = () => signOut(auth)
// Listen for visibility changes without replacing an editor on each autosave.
export function watchProjectVisibility(uid, onChange, onError) {
  let previous
  return onSnapshot(collection(db,'users',uid,'projects'), snapshot=>{
    const hidden=snapshot.quarantinedIds
    if (previous && hidden.size===previous.size && [...hidden].every(id=>previous.has(id))) return
    previous=hidden
    onChange(snapshot.docs.map(item=>({id:item.id,...item.data()})))
  },onError)
}
export const loadProjects = async (uid) => (await getDocs(collection(db, 'users', uid, 'projects'))).docs.map(snapshot => ({ id: snapshot.id, ...snapshot.data() }))
export const loadProject = async (uid, projectId) => {
  const snapshot = await getDoc(doc(db, 'users', uid, 'projects', projectId))
  return snapshot.exists() ? { id: snapshot.id, ...snapshot.data(), ownerUid: uid } : null
}
export const saveProject = async (uid, project, allProjects) => {
  const { data, sizeBytes } = projectSaveData(project.data)
  const previousSize = allProjects.find(item => item.id === project.id)?.sizeBytes ?? 0
  const usedBytes = allProjects.reduce((sum, item) => sum + (item.sizeBytes ?? 0), 0) - previousSize + sizeBytes
  if (usedBytes > USER_QUOTA_BYTES) throw new Error('This save would exceed your 1 GB studio quota.')
  await setDoc(doc(db, 'users', uid, 'projects', project.id), { name: project.name, data, sizeBytes, updatedAt: serverTimestamp() }, { merge: true })
  await setDoc(doc(db, 'users', uid), { usedBytes, quotaBytes: USER_QUOTA_BYTES }, { merge: true })
  return { sizeBytes, usedBytes }
}
export const removeProject = (uid, projectId) => deleteDoc(doc(db, 'users', uid, 'projects', projectId))
export const renameProject = async (uid, projectId, value) => {
  const name = String(value || '').trim()
  if (!name || name.length > 100) throw new Error('Use a project name between 1 and 100 characters.')
  await updateDoc(doc(db, 'users', uid, 'projects', projectId), { name, updatedAt: serverTimestamp() })
}
const sharedProjectId = (ownerUid, projectId) => `${ownerUid}--${projectId}`
export const shareProjectWithMember = (owner, ownerUsername, project, organizationId, recipient) => setDoc(
  doc(db, 'users', recipient.uid, 'sharedProjects', sharedProjectId(owner.uid, project.id)),
  {
    ownerUid: owner.uid,
    ownerUsername,
    projectId: project.id,
    projectName: project.name,
    organizationId,
    recipientUid: recipient.uid,
    recipientUsername: recipient.username,
    sharedAt: serverTimestamp(),
  },
)
export const loadSharedProjects = async (uid) => {
  const shares = (await getDocs(collection(db, 'users', uid, 'sharedProjects'))).docs.map(item => ({ shareId: item.id, ...item.data() }))
  const projects = await Promise.all(shares.map(async share => {
    const snapshot = await getDoc(doc(db, 'users', share.ownerUid, 'projects', share.projectId))
    return snapshot.exists() ? { id: snapshot.id, ...snapshot.data(), shared: true, shareId: share.shareId, ownerUid: share.ownerUid, ownerUsername: share.ownerUsername, organizationId: share.organizationId } : null
  }))
  return projects.filter(Boolean)
}
export const watchSharedProjects = (uid, callback) => {
  let projectUnsubscribers = []
  const projects = new Map()
  const publish = () => callback([...projects.values()])
  const unsubscribeShares = onSnapshot(
    query(collection(db, 'users', uid, 'sharedProjects'), where('recipientUid', '==', uid)),
    snapshot => {
      projectUnsubscribers.forEach(unsubscribe => unsubscribe())
      projectUnsubscribers = []
      projects.clear()
      if (!snapshot.size) { publish(); return }
      snapshot.docs.forEach(item => {
        const share = { shareId: item.id, ...item.data() }
        projectUnsubscribers.push(onSnapshot(doc(db, 'users', share.ownerUid, 'projects', share.projectId), projectSnapshot => {
          if (projectSnapshot.exists()) projects.set(share.shareId, { id: projectSnapshot.id, ...projectSnapshot.data(), shared: true, shareId: share.shareId, ownerUid: share.ownerUid, ownerUsername: share.ownerUsername, organizationId: share.organizationId })
          else projects.delete(share.shareId)
          publish()
        }))
      })
    },
  )
  return () => { unsubscribeShares(); projectUnsubscribers.forEach(unsubscribe => unsubscribe()) }
}
export const saveSharedProject = async (project) => {
  const { data, sizeBytes } = projectSaveData(project.data)
  if (sizeBytes > 1048576) throw new Error('This project is too large to save.')
  await setDoc(doc(db, 'users', project.ownerUid, 'projects', project.id), { name: project.name, data, sizeBytes, updatedAt: serverTimestamp() }, { merge: true })
  return { sizeBytes }
}
export const loadAccount = async (uid) => {
  const snapshot = await getDoc(doc(db, 'users', uid))
  return snapshot.exists() ? snapshot.data() : null
}
export const ensureAccountIdentity = async (user, account) => {
  if(!account||account.disabled||account.deletedAt)throw accountDeleted()
  const authUsername = user.email?.endsWith('@users.gb-vex-build-lab.invalid') ? user.email.split('@')[0] : ''
  const username = account?.username || authUsername
  const loginUsername = account?.loginUsername || username.trim().toLowerCase()
  if (!username && !loginUsername) return account
  if(account.username!==username||account.loginUsername!==loginUsername)await updateDoc(doc(db, 'users', user.uid), { username, loginUsername })
  return { ...account, username, loginUsername }
}
export const checkAdmin = async (user, account) => {
  const snapshot = await getDoc(doc(db, 'admins', ADMIN_DOC_ID))
  const data = snapshot.exists() ? snapshot.data() : {}
  const admins = [
    ...(Array.isArray(data.admins) ? data.admins : []),
    ...(Array.isArray(data.adminsLower) ? data.adminsLower : []),
    ...(Array.isArray(data.uids) ? data.uids : []),
  ]
  const authUsername = user.email?.endsWith('@users.gb-vex-build-lab.invalid') ? user.email.split('@')[0] : ''
  const candidates = [account?.username, account?.loginUsername, authUsername, user.uid].filter(Boolean).map(item => String(item).trim().toLowerCase())
  return admins.some(item => candidates.includes(String(item).trim().toLowerCase()))
}
export const parseIssueFlags = (message = '') => {
  const flag = (name) => message.match(new RegExp(`<${name}\\s+([^>]+)>`, 'i'))?.[1]?.trim() || ''
  return {
    kind: flag('askind'),
    priority: flag('priority'),
    message: message.replace(/<(?:askind|priority)\s+[^>]+>\s*/gi, '').trim(),
  }
}
const escapeHtml = (value = '') => String(value).replace(/[&<>]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[character]))
export const submitIssue = async (issue) => {
  const user=auth.currentUser
  if(!user||user.uid!==issue.reporterUid)throw new Error("Sign in before reporting an issue.")
  const rawMessage=String(issue.message||"").trim()
  if(!rawMessage||rawMessage.length>10000)throw new Error("Use between 1 and 10,000 characters for your report.")
  const [policy,testers,admin,last]=await Promise.all([getDoc(doc(db,"issueAutomation","settings")),getDoc(doc(db,"blsettings","testers")),checkAdmin(user),getDoc(doc(db,"issueReportLimits",user.uid))])
  if(last.data()?.lastAt?.toMillis()>Date.now()-60000)throw new Error("Please wait a minute between issue reports.")
  const login=user.email?.split("@")[0]||"",trusted=admin||(testers.data()?.testers||[]).some(key=>key===user.uid||key===login)||(policy.data()?.trustedUids||[]).includes(user.uid)
  const parsed=parseIssueFlags(rawMessage),issueRef=doc(collection(db,"issues"))
  const payload={reporterUid:user.uid,reporterUsername:String(issue.reporterUsername||login).slice(0,100),projectId:String(issue.projectId||"").slice(0,100),projectName:String(issue.projectName||"").slice(0,200),...parsed,kind:parsed.kind.slice(0,100),priority:parsed.priority.slice(0,100),rawMessage,status:"open",autoFix:trusted,createdAt:serverTimestamp()}
  const batch=writeBatch(db)
  batch.set(issueRef,payload)
  batch.set(doc(db,"admins",ADMIN_DOC_ID,"issues",issueRef.id),payload)
  batch.set(doc(db,"issueReportLimits",user.uid),{lastAt:serverTimestamp(),issueId:issueRef.id})
  if (trusted) batch.set(doc(db,'testerMessages',`issue-${issueRef.id}`),issueQueueRequest(issueRef.id,user,serverTimestamp()))
  await batch.commit()
}

export async function forwardIssueToCodex(id) {
  const user=auth.currentUser
  if(!user)throw new Error('Sign in before forwarding an issue.')
  await runTransaction(db,async tx=>{
    const issueRef=doc(db,'issues',id),requestRef=doc(db,'testerMessages',`issue-${id}`)
    const [issue,request]=await Promise.all([tx.get(issueRef),tx.get(requestRef)])
    if(!issue.exists()||issue.data().status!=='open')throw new Error('This issue is no longer open.')
    tx.update(issueRef,{autoFix:true})
    if(!request.exists())tx.set(requestRef,issueQueueRequest(id,user,serverTimestamp()))
  })
}

const sortIssues = (issues) => issues.sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0))
const issueDocs = (snapshot, source) => snapshot.docs.map(item => ({ id: item.id, source, ...item.data() }))
// The root report is canonical; the older admin mirror is a fallback only.
const mergeIssueLists = (...lists) => sortIssues([...new Map(lists.toReversed().flat().map(issue => [issue.id, issue])).values()])
export const loadIssues = async () => {
  const results = await Promise.allSettled([
    getDocs(collection(db, 'issues')),
    getDocs(collection(db, 'admins', ADMIN_DOC_ID, 'issues')),
  ])
  const issues = mergeIssueLists(...results.map((result, index) => result.status === 'fulfilled' ? issueDocs(result.value, index ? 'admin' : 'root') : []))
  if (!issues.length) {
    const rejected = results.find(result => result.status === 'rejected')
    if (rejected) throw rejected.reason
  }
  return issues
}
export const watchIssues = (callback, onError) => {
  const snapshots = [[], []]
  const errors = [null, null]
  let active = true
  const publish = () => {
    if (!active) return
    callback(mergeIssueLists(...snapshots))
    const failure = errors.find(Boolean)
    if (failure) onError?.(failure)
  }
  const watch = (index, ref, source) => onSnapshot(ref, snapshot => {
    snapshots[index] = issueDocs(snapshot, source)
    errors[index] = null
    publish()
  }, reason => {
    errors[index] = reason
    publish()
  })
  const rootUnsubscribe = watch(0, collection(db, 'issues'), 'root')
  const adminUnsubscribe = watch(1, collection(db, 'admins', ADMIN_DOC_ID, 'issues'), 'admin')
  return () => { active = false; rootUnsubscribe(); adminUnsubscribe() }
}
export const markIssueFixed = async (issue) => {
  const issueId = typeof issue === 'string' ? issue : issue.id
  const rootRef = doc(db, 'issues', issueId)
  const adminRef = doc(db, 'admins', ADMIN_DOC_ID, 'issues', issueId)
  const [rootSnap, adminSnap] = await Promise.all([getDoc(rootRef), getDoc(adminRef)])
  const fixedPayload = { status: 'fixed', fixedAt: serverTimestamp() }
  const issueData = rootSnap.data() || adminSnap.data() || {}
  const batch = writeBatch(db)
  if (rootSnap.exists()) batch.update(rootRef, fixedPayload)
  if (adminSnap.exists()) batch.update(adminRef, fixedPayload)
  if (!rootSnap.exists() && !adminSnap.exists()) throw new Error('That issue no longer exists.')
  const reporterUid = issueData.reporterUid
  if (reporterUid) {
    batch.set(doc(collection(db, 'users', reporterUid, 'notifications')), {
      type: 'issue-fixed',
      issueId,
      projectId: issueData.projectId || '',
      projectName: issueData.projectName || 'Unknown project',
      title: 'Issue marked fixed',
      message: `Your issue report for ${issueData.projectName || 'a project'} was marked fixed.`,
      issueMessage: issueData.message || parseIssueFlags(issueData.rawMessage || '').message || '',
      createdAt: serverTimestamp(),
      read: false,
    })
  }
  await batch.commit()
}
export const watchNotifications = (uid, callback, onError) => onSnapshot(collection(db, 'users', uid, 'notifications'), snapshot => callback(snapshot.docs.map(item => ({ id: item.id, ...item.data() })).sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0))), onError)
export const markNotificationRead = (uid, notificationId) => setDoc(doc(db, 'users', uid, 'notifications', notificationId), { read: true, readAt: serverTimestamp() }, { merge: true })

const storeColorName = (color) => color?.label || color?.name || color || 'selected color'
const storeHoldSort = (items) => items.sort((a, b) => (b.updatedAt?.seconds ?? b.createdAt?.seconds ?? 0) - (a.updatedAt?.seconds ?? a.createdAt?.seconds ?? 0))
export const storePriceKey = ({ partId, color, quantity }) => [partId, storeColorName(color), quantity].map(value => encodeURIComponent(String(value ?? ''))).join('__')

export const watchStorePrices = (callback, onError) => onSnapshot(collection(db, 'storePrices'), snapshot => callback(snapshot.docs.map(item => ({ id: item.id, ...item.data() }))), onError)

export const watchStoreHolds = (user, isAdminUser, callback, onError) => {
  return onSnapshot(collection(db, 'storeHolds'), snapshot => callback(storeHoldSort(snapshot.docs.map(item => ({ id: item.id, ...item.data() })))), onError)
}

export const createStoreHold = async ({ user, username, part, quantity, color, savedPrice, waitlisted = false }) => {
  const holdId = newId()
  const holdRef = doc(db, 'storeHolds', holdId)
  const colorLabel = storeColorName(color)
  const savedPriceData = savedPrice?.price ? {
    price: savedPrice.price,
    pricedByUid: savedPrice.pricedByUid || '',
    pricedByUsername: savedPrice.pricedByUsername || '',
    pricedFromSavedPrice: true,
  } : {}
  const payload = {
    buyerUid: user.uid,
    buyerUsername: username || user.displayName || 'unknown user',
    partId: part.id,
    partName: part.name,
    partCategory: part.category || '',
    quantity,
    color: colorLabel,
    colorHex: color?.hex || '',
    priceKey: storePriceKey({ partId: part.id, color: colorLabel, quantity }),
    ...(waitlisted ? { ...savedPriceData, status: 'waitlisted', waitlisted: true } : savedPrice?.price ? { ...savedPriceData, status: 'priced' } : { status: 'price-needed' }),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  }
  await setDoc(holdRef, payload)
  return { id: holdId, ...payload }
}

export const setStorePrice = async (hold, price, adminUser, adminUsername) => {
  const cleanPrice = String(price || '').trim()
  if (!cleanPrice) throw new Error('Enter a price first.')
  const priceId = hold.priceKey || storePriceKey({ partId: hold.partId, color: hold.color, quantity: hold.quantity })
  await setDoc(doc(db, 'storePrices', priceId), {
    partId: hold.partId,
    partName: hold.partName,
    partCategory: hold.partCategory || '',
    quantity: hold.quantity,
    color: hold.color,
    colorHex: hold.colorHex || '',
    price: cleanPrice,
    pricedByUid: adminUser.uid,
    pricedByUsername: adminUsername || '',
    updatedAt: serverTimestamp(),
  }, { merge: true })
  return { id: priceId, price: cleanPrice }
}

export const setStoreHoldPrice = async (hold, price, adminUser, adminUsername) => {
  const cleanPrice = String(price || '').trim()
  if (!cleanPrice) throw new Error('Enter a price first.')
  const savedPrice = await setStorePrice(hold, cleanPrice, adminUser, adminUsername)
  const batch = writeBatch(db)
  batch.set(doc(db, 'storeHolds', hold.id), {
    price: cleanPrice,
    priceKey: savedPrice.id,
    status: 'priced',
    pricedByUid: adminUser.uid,
    pricedByUsername: adminUsername || '',
    pricedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  }, { merge: true })
  batch.set(doc(db, 'users', hold.buyerUid, 'notifications', newId()), {
    type: 'store-price-ready',
    storeHoldId: hold.id,
    title: 'Store price ready',
    message: `${hold.quantity} × ${hold.partName} in ${hold.color} is ${cleanPrice}.`,
    createdAt: serverTimestamp(),
    read: false,
  })
  await batch.commit()
}

export const resetStorePrice = (priceId) => deleteDoc(doc(db, 'storePrices', priceId))

export const requestStorePurchase = async (hold) => {
  await setDoc(doc(db, 'storeHolds', hold.id), {
    status: 'buy-requested',
    buyRequestedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  }, { merge: true })
}

const sortExercises = (items) => items.sort((a, b) => (b.updatedAt?.seconds ?? b.createdAt?.seconds ?? 0) - (a.updatedAt?.seconds ?? a.createdAt?.seconds ?? 0))
export const createExercise = (exercise) => addDoc(collection(db, 'exercises'), {
  ...exercise,
  status: 'assigned',
  rejectionMessage: '',
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
})
export const watchAssignedExercises = (uid, callback, onError) => onSnapshot(query(collection(db, 'exercises'), where('assigneeUid', '==', uid)), snapshot => callback(sortExercises(snapshot.docs.map(item => ({ id: item.id, ...item.data() })))), onError)
export const watchCreatedExercises = (uid, callback, onError) => onSnapshot(query(collection(db, 'exercises'), where('creatorUid', '==', uid)), snapshot => callback(sortExercises(snapshot.docs.map(item => ({ id: item.id, ...item.data() })))), onError)
export const submitExercise = (exerciseId, submission) => updateDoc(doc(db, 'exercises', exerciseId), {
  status: 'submitted',
  submission,
  submittedAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
  rejectionMessage: '',
})
export const acceptExercise = (exerciseId) => updateDoc(doc(db, 'exercises', exerciseId), {
  status: 'accepted',
  reviewedAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
  rejectionMessage: '',
})
export const rejectExercise = (exerciseId, rejectionMessage) => updateDoc(doc(db, 'exercises', exerciseId), {
  status: 'rejected',
  rejectionMessage: rejectionMessage.trim(),
  reviewedAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
})

const sortChangelogEntries = (entries) => entries.sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0))
export const formatChangelogDate = (date = new Date()) => date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
export const addChangelogEntry = ({ title, body, authorUsername }) => addDoc(collection(db, 'changelog'), {
  title: title.trim(),
  body: body.trim(),
  authorUsername: authorUsername || '',
  dateLabel: formatChangelogDate(),
  createdAt: serverTimestamp(),
})
export const watchChangelog = (callback, onError) => onSnapshot(collection(db, 'changelog'), snapshot => callback(sortChangelogEntries(snapshot.docs.map(item => ({ id: item.id, ...item.data() })))), onError)

export const submitRateFormResponse = async (response) => {
  const clean = {
    name: String(response.name || '').trim(),
    use: String(response.use || '').trim(),
    otherUse: String(response.otherUse || '').trim(),
    rating: Number(response.rating || 0),
    suggestions: String(response.suggestions || '').trim(),
    createdAt: serverTimestamp(),
    source: 'form/rate',
  }
  const responseRef = doc(collection(db, 'rateFormResponses'))
  const summary = [
    `Name: ${clean.name}`,
    `Primary Use: ${clean.use}${clean.otherUse ? ` (${clean.otherUse})` : ''}`,
    `Rating: ${clean.rating}/5`,
    `Suggestions: ${clean.suggestions || 'None'}`,
  ].join('\n')
  const batch = writeBatch(db)
  batch.set(responseRef, clean)
  batch.set(doc(collection(db, 'mail')), {
    to: ['dingy26mindset@icloud.com'],
    message: {
      subject: "New 'Rate' form submission",
      text: summary,
      html: `<h2>New 'Rate' form submission</h2><pre>${escapeHtml(summary)}</pre>`,
    },
    rateFormResponseId: responseRef.id,
    createdAt: serverTimestamp(),
  })
  await batch.commit()
  return responseRef.id
}

const hashCode = async (value) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value.trim().toUpperCase())))].map(byte => byte.toString(16).padStart(2, '0')).join('')
const makeOrganizationCode = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), byte => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[byte % 32]).join('')
export const watchOrganizations = (callback) => onSnapshot(collection(db, 'organizations'), snapshot => callback(snapshot.docs.map(item => ({ id: item.id, ...item.data() })).sort((a, b) => a.name.localeCompare(b.name))))
export const createOrganization = async (name, user, username, _options = {}) => {
  const cleanName = name.trim()
  if (cleanName.length < 2 || cleanName.length > 60) throw new Error('Classroom names must be 2–60 characters.')
  const organizationId = newId()
  const code = makeOrganizationCode()
  const inviteHash = await hashCode(code)
  const batch = writeBatch(db)
  batch.set(doc(db, 'organizations', organizationId), { kind:'classroom',teacherUids:[], name: cleanName, ownerUid: user.uid, ownerUsername: username, createdAt: serverTimestamp() })
  batch.set(doc(db, 'organizationInvites', inviteHash), { organizationId, createdAt: serverTimestamp() })
  batch.set(doc(db, 'organizations', organizationId, 'members', user.uid), { uid: user.uid, username, role: 'owner', joinedAt: serverTimestamp(), inviteHash })
  batch.set(doc(db, 'users', user.uid), { organizationIds: arrayUnion(organizationId) }, { merge: true })
  await batch.commit()
  return { organizationId, code }
}
export const verifyOrganizationCode = async (organizationId, code) => {
  const inviteHash = await hashCode(code)
  const invite = await getDoc(doc(db, 'organizationInvites', inviteHash))
  if (!invite.exists() || invite.data().organizationId !== organizationId) throw new Error('That classroom code is incorrect.')
  return inviteHash
}
export const joinOrganization = async (user, username, organizationId, code) => {
  const inviteHash = await verifyOrganizationCode(organizationId, code)
  const batch = writeBatch(db)
  batch.set(doc(db, 'organizations', organizationId, 'members', user.uid), { uid: user.uid, username, role: 'member', joinedAt: serverTimestamp(), inviteHash })
  batch.set(doc(db, 'users', user.uid), { organizationIds: arrayUnion(organizationId) }, { merge: true })
  await batch.commit()
}
export const watchOrganizationMembers = (organizationId, callback, onError) => onSnapshot(collection(db, 'organizations', organizationId, 'members'), snapshot => callback(snapshot.docs.map(item => item.data()).sort((a, b) => a.username.localeCompare(b.username))), onError)
export const setMemberPresence = (organizationId, user, username, status) => updateDoc(doc(db, 'organizations', organizationId, 'members', user.uid), { username, presence: status, lastSeenAt: serverTimestamp() })
export const watchOrganizationMessages = (organizationId, callback, onError) => onSnapshot(collection(db, 'organizations', organizationId, 'messages'), snapshot => callback(snapshot.docs.map(item => ({ id: item.id, ...item.data() })).sort((a, b) => (a.createdAt?.seconds ?? 0) - (b.createdAt?.seconds ?? 0))), onError)
export const sendOrganizationMessage = (organizationId, message) => addDoc(collection(db, 'organizations', organizationId, 'messages'), { ...message, createdAt: serverTimestamp() })
export const watchWhiteboardItems = (organizationId, callback, onError) => onSnapshot(collection(db, 'organizations', organizationId, 'whiteboard'), snapshot => callback(snapshot.docs.map(item => ({ id: item.id, ...item.data() })).sort((a, b) => (a.createdAtClient ?? 0) - (b.createdAtClient ?? 0))), onError)
export const upsertWhiteboardItem = (organizationId, item) => setDoc(doc(db, 'organizations', organizationId, 'whiteboard', item.id), { ...item, updatedAt: serverTimestamp() }, { merge: true })
export const deleteWhiteboardItem = (organizationId, itemId) => deleteDoc(doc(db, 'organizations', organizationId, 'whiteboard', itemId))
export const createMeeting = async (organizationId, host, invitees) => {
  const meetingId = newId()
  const attendeeUids = [...new Set([host.uid, ...invitees.map(member => member.uid)])]
  await setDoc(doc(db, 'organizations', organizationId, 'meetings', meetingId), {
    id: meetingId,
    organizationId,
    hostUid: host.uid,
    hostUsername: host.username,
    attendeeUids,
    invitedUids: invitees.map(member => member.uid),
    participants: Object.fromEntries(attendeeUids.map(uid => [uid, { uid, username: uid === host.uid ? host.username : invitees.find(member => member.uid === uid)?.username, status: uid === host.uid ? 'accepted' : 'ringing' }])),
    status: 'ringing',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
  return meetingId
}
export const watchOrganizationMeetings = (organizationId, callback, onError) => onSnapshot(collection(db, 'organizations', organizationId, 'meetings'), snapshot => callback(snapshot.docs.map(item => ({ id: item.id, ...item.data() }))), onError)
export const updateMeetingParticipant = (organizationId, meetingId, uid, patch) => updateDoc(doc(db, 'organizations', organizationId, 'meetings', meetingId), { [`participants.${uid}`]: patch, updatedAt: serverTimestamp() })
export const inviteMeetingMembers = async (organizationId, meetingId, uids, inviter) => {
  const members = await Promise.all([...new Set(uids)].map(async uid => {
    const member = await getDoc(doc(db, 'organizations', organizationId, 'members', uid))
    if (!member.exists()) throw new Error('That person is no longer in this classroom.')
    return { ...member.data(), uid }
  }))
  return runTransaction(db, async transaction => {
    const ref = doc(db, 'organizations', organizationId, 'meetings', meetingId)
    const meeting = await transaction.get(ref)
    if (!meeting.exists()) throw new Error('This call no longer exists.')
    transaction.update(ref, { ...meetingInvitationPatch(meeting.data(), members, inviter), updatedAt: serverTimestamp() })
  })
}
export const markMeetingActive = (organizationId, meetingId) => updateDoc(doc(db, 'organizations', organizationId, 'meetings', meetingId), { status: 'active', updatedAt: serverTimestamp() })
export const endMeeting = (organizationId, meetingId) => updateDoc(doc(db, 'organizations', organizationId, 'meetings', meetingId), { status: 'ended', updatedAt: serverTimestamp() })
export const watchMeetingMessages = (organizationId, meetingId, callback, onError) => onSnapshot(collection(db, 'organizations', organizationId, 'meetings', meetingId, 'messages'), snapshot => callback(snapshot.docs.map(item => ({ id: item.id, ...item.data() })).sort((a, b) => (a.createdAt?.seconds ?? 0) - (b.createdAt?.seconds ?? 0))), onError)
export const sendMeetingMessage = (organizationId, meetingId, message) => addDoc(collection(db, 'organizations', organizationId, 'meetings', meetingId, 'messages'), { ...message, createdAt: serverTimestamp() })
export const sendMeetingSignal = (organizationId, meetingId, signal) => addDoc(collection(db, 'organizations', organizationId, 'meetings', meetingId, 'signals'), { ...signal, createdAt: serverTimestamp() })
export const watchMeetingSignals = (organizationId, meetingId, uid, callback, onError) => onSnapshot(query(collection(db, 'organizations', organizationId, 'meetings', meetingId, 'signals'), where('to', '==', uid)), snapshot => callback(snapshot.docs.map(item => ({ id: item.id, ...item.data() }))), onError)
export const removeOrganizationMember = (organizationId, memberUid) => deleteDoc(doc(db, 'organizations', organizationId, 'members', memberUid))
export const createSimulatorMatch = async (organizationId, match) => {
  const matchId = newId()
  await setDoc(doc(db, 'organizations', organizationId, 'simulatorMatches', matchId), { id: matchId, ...match, createdAt: serverTimestamp(), updatedAt: serverTimestamp() })
  return matchId
}
export const watchSimulatorMatches = (organizationId, callback, onError) => onSnapshot(collection(db, 'organizations', organizationId, 'simulatorMatches'), snapshot => callback(snapshot.docs.map(item => ({ id: item.id, ...item.data() })).sort((a, b) => (b.updatedAt?.seconds ?? b.createdAt?.seconds ?? 0) - (a.updatedAt?.seconds ?? a.createdAt?.seconds ?? 0))), onError)
export const watchSimulatorPlayers = (organizationId, matchId, callback, onError) => onSnapshot(collection(db, 'organizations', organizationId, 'simulatorMatches', matchId, 'players'), snapshot => callback(snapshot.docs.map(item => ({ id: item.id, ...item.data() }))), onError)
export const upsertSimulatorPlayer = (organizationId, matchId, user, username, patch) => setDoc(doc(db, 'organizations', organizationId, 'simulatorMatches', matchId, 'players', user.uid), { uid: user.uid, username, ...patch, updatedAt: serverTimestamp() }, { merge: true })
