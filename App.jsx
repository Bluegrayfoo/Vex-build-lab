import OrbitablePartPreview from './OrbitablePartPreview.jsx'
import {loadSessionData} from './sessionData.js'
import {AccessAdmin,AccessOptions} from './AccessGate.jsx'
import {holeAnchor,holeAlignmentUnits,alignHoleParts} from './holeAlignment'
import DocsStudio from './DocsStudio'
import ProjectRename from './ProjectRename'
import {MatchInvitations} from './simulatorMatches'
import ProjectVersions from './ProjectVersions.jsx'
import {alignmentUnits,alignParts} from "./alignment"
import {createCoachToolExecutor} from "./roboCoachTools"
import {runWorkspaceBuildTool} from './workspaceBuildTools'
import {coachTemplates} from './roboCoachTemplates'
import RoboCoach from './RoboCoach'
import {requestCoachPlan} from './roboCoachService'
import {applyCoachPlan,coachRevision} from './roboCoachActions'
import {organizationRoute,readSavedOrganization,rememberOrganization} from './organizationRoute'
import {createRepairBuild,repairBuildById} from "./repairBuilds"
import {RepairBuildPanel} from "./RepairBuildUI"
import MeetingVideo from "./MeetingVideo"
import WhistleShop from './WhistleShop'
import {requestMeetingMedia,collectRemoteTrack} from "./meetingMedia"
import {bundledChangelog,mergeChangelog} from "./bundledChangelog"
import { catalogForMode, readCatalogMode } from './catalogModes'
import {COMPONENT_COLORS} from './componentColors'
import VRExperience from './VRExperience'
import GlobalNotifications from './GlobalNotifications'
import {isVRPath,stripVRPath,updateVR,vrPath} from './vrState'
import { partPreviewUrl } from './partPreview'
import MeetingInvite from './MeetingInvite'
import { startCallRingtone, unlockCallAudio } from './callRingtone'
import { rubberAnchor } from './rubberBand'
import { createSignalQueue, applyMeetingAnswer, callConnectionMessage, meetingPeerStatus, currentMeetingSignals } from './meetingSignaling'
import IssueAutomationAdmin from "./IssueAutomationAdmin"
import AnalysisWorkspace from "./AnalysisWorkspace"
import ModerationAdmin from './Moderation'
import NotebookResponsesAdmin from "./NotebookResponsesAdmin"
import {TutorialGate,TutorialAdmin,useRequiredTutorial} from "./TutorialAssignments"
import {tourSteps} from "./tutorialLessons"
import {compatibleSnapTypes,snapTypesMatch} from './snapCompatibility'
import useProjectCollaboration from './useProjectCollaboration'
import CollaborativePointers from './CollaborativePointers'
import WorkspaceModeToggle from './WorkspaceModeToggle'
import ElectronicsToolbar from './ElectronicsToolbar'
import ElectronicsLayer from './ElectronicsLayer'
import {connectElectronicPorts,electronicPorts,CABLE_LENGTHS} from './electronicsModel'
import CodeStudio from "./CodeStudio";
import WorkspaceSettings from './WorkspaceSettings'
import Gallery, { GalleryExport, GalleryTab } from './Gallery'
import { encodeBuildClipboard, decodeBuildClipboard, pasteBuildClipboard, readBuildClipboard } from './buildClipboard'
import clawElement from './elements/claw.json'
import basebotElement from './elements/basebot.json'
import wheelLockElement from './elements/wheel-with-lock.json'
import { elementParts } from './buildElements'

const buildElements = [
  { value: 'claw', label: 'Claw', document: clawElement },
  { value: 'basebot', label: 'Basebot', document: basebotElement },
  { value: 'wheel-with-lock', label: 'Wheel with Lock', document: wheelLockElement },
]
import { dropAssemblyToPlane } from "./buildGroups"
import {planInstructions} from './magicInstructions'
import { recordBuildSnapshot, rebaseBuildSnapshot } from './buildHistory'
import { planGearTrain } from './gearTrain'
import Classroom from './Classroom'
import { classroomPath, projectPath } from './classroomModel'
import { useCallback, useMemo, useEffect, useRef, useState } from 'react'
import { Euler, Quaternion, Vector3 } from 'three'
import Builder3D, { connectionPoints } from './Builder3D'
import { reverseReceiverMount, connectionContact, ghostRadius, connectionPair, fitBeamCandidates, commitAssemblyPreview, fitConnectionBatch, assemblyOutsideFace, accessoryLevelRange, mountedLevelRange, levelStops, shaftAccessoryPose, floatingGhostPosition, fitPairs, fitPattern, pointInPose, reanchorPose, instantiateParts, vector, FIT_TOLERANCE } from './assemblyMath'
import ProjectSimulator from './ProjectSimulator'
import parts from './partsCatalog'
import storeParts from './storeInventory'
import { watchProjectVisibility, acceptExercise, addChangelogEntry, checkAdmin, createExercise, createMeeting, createOrganization, createStoreHold, deleteWhiteboardItem, endMeeting, ensureAccountIdentity, joinOrganization, loadAccount, loadProject, loadProjects, loadSharedProjects, loginUser, logoutUser, markIssueFixed, markMeetingActive, markNotificationRead, parseIssueFlags, registerUser, rejectExercise, removeProject, renameProject, requestStorePurchase, resetStorePrice, saveProject, sendMeetingMessage, sendMeetingSignal, sendOrganizationMessage, setMemberPresence, setStoreHoldPrice, shareProjectWithMember, storePriceKey, submitExercise, submitIssue, submitRateFormResponse, updateMeetingParticipant, upsertWhiteboardItem, USER_QUOTA_BYTES, verifyOrganizationCode, watchAssignedExercises, watchAuth, watchBuildLabSettings, watchChangelog, watchCreatedExercises, watchIssues, watchMeetingMessages, watchMeetingSignals, watchNotifications, watchOrganizationMeetings, watchOrganizationMembers, watchOrganizationMessages, watchOrganizations, watchSharedProjects, watchStoreHolds, watchStorePrices, watchWhiteboardItems } from './firebase'
import { copyText, newId } from './browserCompat'
import { TestersHome, TestersLogin, TestersShell, navigateTesters } from './TestersPage'
import { watchTesterSettings } from './testersFirebase'
import { isTesterIdentity } from './testerAccess'
import { STUDIO_PATHS, parseAppRoute } from './appRoutes'
import { removeBuildStep } from './buildSteps'
import { mirrorAssemblyPoses, remapGroups } from './buildGroups'
import './App.css'
import './Meeting.css'
import CatalogModeSwitch from './CatalogModeSwitch'
import './Workspace3D.css'
import './RateForm.css'
import './TestersTools.css'
import NotebookStudio from './NotebookStudio'
import NotebookForm from './NotebookEntryForm'

const PLATE_STEP = 6.35 * 0.025
const HOLE_PITCH = 12.7 * 0.025
const PIN_PRONG_LENGTH = 5.28 * 0.025
const CONNECTOR_ORIENTATIONS = [
  { value: 'auto', label: 'Closest real pin side' },
  { value: '+x', label: 'Right-side pins' },
  { value: '-x', label: 'Left-side pins' },
  { value: '+y', label: 'Top-side pins' },
  { value: '-y', label: 'Bottom-side pins' },
  { value: '+z', label: 'Front-side pins' },
  { value: '-z', label: 'Back-side pins' },
]
const SHAFT_STOP_PLANES_MM = {
  '/models/catalog/rotation-shaftset-1.stl': -30.45,
  '/models/catalog/rotation-shaftset-2.stl': 22.20,
  '/models/catalog/rotation-shaftset-3.stl': -24.10,
  '/models/catalog/rotation-shaftset-4.stl': 15.85,
  '/models/catalog/rotation-shaftset-5.stl': -17.75,
  '/models/catalog/rotation-shaftset-7.stl': 9.50,
  '/models/catalog/rotation-shaftset-8.stl': -11.40,
  '/models/catalog/rotation-shaftset-10.stl': -3.55,
}

function PartIcon({ part }) {
  return <OrbitablePartPreview part={part} />
}

function Dropdown({ value, options, onChange, label, disabled = false, dark = false }) {
  const [open, setOpen] = useState(false)
  const root = useRef(null)
  const selected = options.find(option => String(option.value) === String(value)) ?? options[0]
  useEffect(() => {
    const close = (event) => { if (!root.current?.contains(event.target)) setOpen(false) }
    const escape = (event) => { if (event.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', escape)
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', escape) }
  }, [])
  return <div className={`custom-dropdown ${dark ? 'dark' : ''} ${open ? 'open' : ''}`} ref={root}><button type="button" className="dropdown-trigger" aria-label={label} aria-haspopup="listbox" aria-expanded={open} disabled={disabled} onClick={() => setOpen(current => !current)}><span>{selected?.label ?? ''}</span><i /></button>{open && <div className="dropdown-menu" role="listbox" aria-label={label}>{options.map(option => <button type="button" role="option" aria-selected={String(option.value) === String(value)} className={String(option.value) === String(value) ? 'selected' : ''} key={option.value} onClick={() => { onChange(option.value); setOpen(false) }}><span>{option.label}</span>{String(option.value) === String(value) && <b>✓</b>}</button>)}</div>}</div>
}

function Brand() {
  return <div className="brand"><img className="brand-logo" src="/images/build-lab-logo.png" alt="" width="36" height="36"/><span>BUILD LAB</span></div>
}

function StatusIndicator({ status }) {
  const label = status === 'meeting' ? 'In a meeting' : status === 'available' ? 'Available' : 'Away'
  return <span className={`status-indicator ${status || 'away'}`} aria-label={label} title={label} />
}

const memberStatus = (member, meetings = []) => {
  if (!member) return 'away'
  const nowSeconds = Date.now() / 1000
  const inMeeting = meetings.some(meeting => {
    const participant = meeting.participants?.[member.uid]
    const updatedSeconds = meeting.updatedAt?.seconds ?? meeting.createdAt?.seconds ?? nowSeconds
    const stale = nowSeconds - updatedSeconds > 2 * 60 * 60
    return !stale && meeting.status === 'active' && participant?.status === 'accepted'
  })
  if (inMeeting) return 'meeting'
  return member.presence === 'available' ? 'available' : 'away'
}



function NewToolsTutorial() {
  useEffect(() => {
    const previous = document.title
    document.title = 'Workspace tutorial · VEX Build Lab'
    return () => { document.title = previous }
  }, [])
  return <main className="new-tools-tutorial">
    <header><a href="/" aria-label="VEX Build Lab home"><Brand /></a><a className="tutorial-build-link" href="/build">Open Build Lab →</a></header>
    <div className="tutorial-intro"><span>BUILD WORKSPACE</span><h1>Learn the Build Lab workspace</h1><p>Build, connect, wire, analyze and test your robot. These lessons cover workspace controls, assembly workflows, electronics, analysis and sharing.</p></div>
    <div className="tutorial-page-layout">
      <nav aria-label="Tutorial lessons"><h2>In this tutorial</h2>{tourSteps.map((lesson,index) => <a key={lesson.title} href={`#lesson-${index + 1}`}>{index + 1}. {lesson.title}</a>)}</nav>
      <div className="tutorial-lessons">{tourSteps.map((lesson,index) => <section id={`lesson-${index + 1}`} key={lesson.title} aria-labelledby={`lesson-title-${index + 1}`}><span>LESSON {index + 1}{lesson.section ? ` · ${lesson.section.toUpperCase()}` : ''}</span><h2 id={`lesson-title-${index + 1}`}>{lesson.title}</h2><p>{lesson.body}</p><ol>{lesson.instructions.map(instruction => <li key={instruction}>{instruction}</li>)}</ol></section>)}<a className="tutorial-build-link" href="/build">Start building →</a></div>
    </div>
  </main>
}

export function GuidedTour({ step, onStep, onClose, required=false, onNext, busy=false, error='' }) {
  const [position, setPosition] = useState(null)
  const heading = useRef(null)
  const current = tourSteps[step] ?? tourSteps[0]
  useEffect(() => {
    let target = null
    const update = () => {
      const nextTarget = document.querySelector(current.selector) ?? document.querySelector('.canvas-wrap')
      if (nextTarget !== target) { target?.classList.remove('tour-highlight'); target = nextTarget; target?.scrollIntoView({block:'nearest',inline:'nearest'}); target?.classList.add('tour-highlight') }
      const rect = target?.getBoundingClientRect()
      const height = Math.min(480, window.innerHeight - 32)
      const width = Math.min(380, window.innerWidth - 32)
      const right=rect && rect.right+width+28<=window.innerWidth
      const left=rect && rect.left>=width+28
      setPosition({ top: Math.max(16, Math.min(window.innerHeight - height - 16, right||left ? rect.top : (rect?.bottom ?? 80)+12)), left: Math.max(16, Math.min(window.innerWidth - width - 16, right ? rect.right+12 : left ? rect.left-width-12 : rect?.left ?? 16)) })
    }
    const escape = event => { if (event.key === 'Escape' && !required) onClose() }
    update()
    const frame = window.requestAnimationFrame(update)
    const observer=new MutationObserver(update)
    observer.observe(document.querySelector('.workspace') ?? document.body,{childList:true,subtree:true})
    heading.current?.focus({ preventScroll: true })
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, true)
    window.addEventListener('keydown', escape)
    return () => { observer.disconnect(); window.cancelAnimationFrame(frame); target?.classList.remove('tour-highlight'); window.removeEventListener('resize', update); window.removeEventListener('scroll', update, true); window.removeEventListener('keydown', escape) }
  }, [current, onClose, required])
  return <section className="tour-popover workspace-tutorial" style={position ?? { top: 96, left: 16 }} role="region" aria-label="Workspace tutorial">
    <div className="tutorial-topline"><span>LESSON {step + 1} OF {tourSteps.length}</span>{!required && <button type="button" onClick={onClose} aria-label="Close tutorial">×</button>}</div>
    {!required && <label className="tutorial-jump">Jump to lesson<select value={step} onChange={event => onStep(Number(event.target.value))}>{tourSteps.map((lesson,index) => <option key={lesson.title} value={index}>{index + 1}. {lesson.title}</option>)}</select></label>}
    <h3 ref={heading} tabIndex={-1}>{current.title}</h3><p>{current.body}</p>
    <ol>{current.instructions.map(instruction => <li key={instruction}>{instruction}</li>)}</ol>
    {error && <p role="alert">{error}</p>}
    <footer>{!required && <button type="button" onClick={onClose}>Close</button>}<div>{!required && <button type="button" disabled={step === 0} onClick={() => onStep(step - 1)}>Back</button>}<button type="button" className="primary" disabled={busy} onClick={() => required ? onNext() : step === tourSteps.length - 1 ? onClose() : onStep(step + 1)}>{busy ? 'Saving…' : step === tourSteps.length - 1 ? 'Finish' : 'Next'}</button></div></footer>
  </section>
}

const partGroundHeight = (part) => {
  const dimensions = [...part.dimensions].sort((a, b) => a - b)
  const isUpright = /connector pin|idler pin|capped connector pin|shaft/i.test(part.name)
  return (isUpright ? dimensions[2] : dimensions[0]) * part.scale / 2
}


const toolbarSections = [
  {
    name: 'Create',
    commands: [
      { id: 'beam-from-pins', icon: 'beamPins', label: 'Beam', name: 'Beam from pins', inputs: 'Constraint Pins[*]' },
      { id: 'beam-with-pins', icon: 'beamHoles', label: 'Beam + pins', name: 'Add beam with pins', inputs: 'Constraint Holes[*]' },
      { id: 'plain-beam', icon: 'plainBeam', label: 'Plain beam', name: 'Plain Beam', inputs: '1×/2× length' },
      { id: 'insert-fgf', icon: 'insertFgf', label: 'Insert FGF', name: 'Insert FGF', inputs: 'FGF file' },
      { id: 'motor-shaft', icon: 'motorShaft', label: 'Motor shaft', name: 'Motor + Shaft', inputs: 'Position, Shaft Length' },
      { id: 'shaft', icon: 'shaft', label: 'Shaft', name: 'Shaft', inputs: 'Kind, Length, Hole, Orientation' },
      { id: 'wheel', icon: 'wheel', label: 'Wheel', name: 'Wheel', inputs: 'Kind, Level, Shaft' },
      { id: 'connector', icon: 'connector', label: 'Connector', name: 'Connector', inputs: 'Kind, Holes[Depends on connector]' },
      { id: 'pin', icon: 'pin', label: 'Pin', name: 'Pin', inputs: 'Kind, Hole' },
      { id: 'gear-end', icon: 'gearEnd', label: 'Gear end', name: 'Attach Gear at End', inputs: 'Teeth, Shaft' },
      { id: 'sprocket-end', icon: 'gearEnd', label: 'Sprocket end', name: 'Add Sprocket at End', inputs: 'Teeth, Shaft' },
      { id: 'wheel-end', icon: 'wheelEnd', label: 'Wheel end', name: 'Attach Wheel at End', inputs: 'Kind, Shaft' },
      { id: 'collar-end', icon: 'collar', label: 'Collar', name: 'Add Shaft Collar at End', inputs: 'Shaft' },
      { id: 'spacer-end', icon: 'spacer', label: 'Spacer', name: 'Add Spacer at End', inputs: 'Shaft' },
      { id: 'gear-train', icon: 'gearTrain', label: 'Gear train', name: 'Gear Train', inputs: 'Ratio, End Shafts[2]' },
    ],
  },
  {
    name: 'Modify',
    commands: [
      { id: 'name-component', icon: 'name', label: 'Name', name: 'Name Component', inputs: 'Name' },
      { id: 'beam-length', icon: 'resizeBeam', label: 'Beam length', name: 'Change Beam Length', inputs: 'Beam, New Length' },
      { id: 'shaft-length', icon: 'resizeShaft', label: 'Shaft length', name: 'Change Shaft Length', inputs: 'Shaft, New Length' },
      { id: 'hide', icon: 'hide', label: 'Hide', name: 'Hide (V)', inputs: 'Selected parts or groups', enabled: ({selectedIds})=>selectedIds.length>0 },
      { id: 'show-all', icon: 'hide', label: 'Show all', name: 'Show all (Shift+V)', inputs: 'Reveal hidden parts' },
      { id: 'align-hole', icon: 'alignHole', label: 'Align hole', name: 'Align hole', inputs: 'One hole per part or group' },
      { id: 'align', icon: 'align', label: 'Align', name: 'Align (L)', inputs: 'Selected parts or groups', enabled: ({selectedIds,manualSnapMode}) => selectedIds.length>=2&&!manualSnapMode },
      { id: 'rotate', icon: 'rotate', label: 'Rotate', name: 'Rotate Component', inputs: 'Component, Axis, Angle', enabled: ({ selectedIds, manualSnapMode }) => selectedIds.length && !manualSnapMode },
      { id: 'duplicate', icon: 'duplicate', label: 'Duplicate', name: 'Duplicate', inputs: 'Component', enabled: ({ selectedIds, manualSnapMode }) => selectedIds.length && !manualSnapMode },
      { id: 'mirror', icon: 'mirror', label: 'Mirror', name: 'Mirror', inputs: 'Component', enabled: ({ selectedIds, manualSnapMode }) => selectedIds.length && !manualSnapMode },
      { id: 'group', icon: 'group', label: 'Group', name: 'Group', inputs: 'Components[*]', className: 'group-tool', enabled: ({ selectedIds, manualSnapMode }) => selectedIds.length >= 2 && !manualSnapMode },
      { id: 'color', icon: 'color', label: 'Color', name: 'Set Component Color', inputs: 'Component, Color', enabled: ({ selectedIds, manualSnapMode }) => selectedIds.length && !manualSnapMode },
      { id: 'delete', icon: 'delete', label: 'Delete', name: 'Delete Component', inputs: 'Component', className: 'delete-tool', enabled: ({ selectedIds, selectedAttachmentId, manualSnapMode }) => (selectedIds.length || selectedAttachmentId) && !manualSnapMode },
    ],
  },
  {
    name: 'Assemble',
    commands: [
      { id: 'add-at-level', icon: 'addAtLevel', label: 'Add at level', name: 'Add at level', inputs: 'Shaft or pin, part hole, level' },
      { id: 'snap', icon: 'snap', label: 'Snap', name: 'Snap / Cancel snap', inputs: 'Pin/Shaft ↔ Hole', className: 'snap-tool' },
      { id: 'standoff', icon: 'standoff', label: 'Standoff', name: 'Connect with Standoff', inputs: 'Static Hole, Moving Hole, Length' },
      { id: 'two-connector', icon: 'twoConnector', label: '2-Connector', name: 'Connect with 2-Connector', inputs: 'Static Hole, Moving Hole, Length' },
      { id: 'connect-pin', icon: 'connectPin', label: 'Pin connect', name: 'Connect with Pin', inputs: 'Static Hole, Moving Hole, Length' },
      { id: 'add-connector', icon: 'addConnector', label: 'Add to Conn.', name: 'Add to Connector', inputs: 'Holes[As Appropriate], Connector' },
      { id: 'shaft-between-beams', icon: 'shaftBetween', label: 'Shaft mount', name: 'Mount Shaft Between Beams', inputs: 'Shaft, Beams[2]' },
    ],
  },
  { name: 'Measure & Select', isNew: true, commands: [
    { id: 'drag-select', icon: 'dragSelect', label: 'Drag to select', name: 'Drag to Select', inputs: 'Drag around parts; Shift adds to selection' },
    { id: 'measure', icon: 'measure', label: 'Measure', name: 'Measure Distance', inputs: 'Click two hole or pin snap points' },
  ] },
  { name: 'Robot Boneyard', isNew: true, commands: [{ id: 'elements', icon: 'elements', label: 'Elements', name: 'Elements', inputs: 'Choose an assembly to add' }] }
]

function ToolGlyph({ type }) {
  const customIcon = { hide: 'hide', addAtLevel: 'add-at-level', elements: 'elements', insertFgf: 'insert-fgf', snap: 'snap', plainBeam: 'beam', dragSelect: 'drag-select', measure: 'measure' }[type]
  if (customIcon) return <img className="source-tool-icon full-tool-icon" src={`/toolbar-icons/custom/transparent/${customIcon}.png`} alt="" draggable="false" />
  const toolbarIconVersion = '20260903-toolbar-icons-transparent-v2'
  const iconUrl = (name) => `/toolbar-icons/transparent/${name}.png?v=${toolbarIconVersion}`
  const fullIcon = {
    beamPins: iconUrl('icon-01'),
    beamHoles: iconUrl('icon-02'),
    plainBeam: iconUrl('icon-30'),
    insertFgf: iconUrl('icon-28'),
    motorShaft: iconUrl('icon-03'),
    shaft: iconUrl('icon-04'),
    gear: iconUrl('icon-05'),
    wheel: iconUrl('icon-06'),
    connector: iconUrl('icon-07'),
    pin: iconUrl('icon-08'),
    gearTrain: iconUrl('icon-09'),
    name: iconUrl('icon-10'),
    resizeBeam: iconUrl('icon-11'),
    resizeShaft: iconUrl('icon-12'),
    rotate: iconUrl('icon-13'),
    duplicate: iconUrl('icon-14'),
    mirror: iconUrl('icon-15'),
    group: iconUrl('icon-16'),
    color: iconUrl('icon-17'),
    delete: iconUrl('icon-18'),
    standoff: iconUrl('icon-19'),
    twoConnector: iconUrl('icon-20'),
    connectPin: iconUrl('icon-21'),
    addConnector: iconUrl('icon-22'),
    gearEnd: iconUrl('icon-23'),
    wheelEnd: iconUrl('icon-24'),
    collar: iconUrl('icon-25'),
    spacer: iconUrl('icon-26'),
    shaftBetween: iconUrl('icon-27'),
    snap: iconUrl('icon-29'),
  }[type]
  if (fullIcon) return <img className="source-tool-icon full-tool-icon" src={fullIcon} alt="" draggable="false" />
  const sourceIcon = {
    beamPins: '/toolbar-icons/transparent-source/source-1.png',
    beamHoles: '/toolbar-icons/transparent-source/source-1.png',
    standoff: '/toolbar-icons/transparent-source/source-1.png',
    shaftBetween: '/toolbar-icons/transparent-source/source-1.png',
    addConnector: '/toolbar-icons/transparent-source/source-2.png',
    connectPin: '/toolbar-icons/transparent-source/source-3.png',
    gearEnd: '/toolbar-icons/transparent-source/source-3.png',
    wheelEnd: '/toolbar-icons/transparent-source/source-3.png',
    motorShaft: '/toolbar-icons/transparent-source/source-4.png',
    shaft: '/toolbar-icons/transparent-source/source-4.png',
    pin: '/toolbar-icons/transparent-source/source-4.png',
    connector: '/toolbar-icons/transparent-source/source-5.png',
    twoConnector: '/toolbar-icons/transparent-source/source-5.png',
    snap: '/toolbar-icons/transparent-source/source-5.png',
    group: '/toolbar-icons/transparent-source/source-5.png',
    delete: '/toolbar-icons/transparent-source/source-6.png',
    collar: '/toolbar-icons/transparent-source/source-7.png',
    spacer: '/toolbar-icons/transparent-source/source-8.png',
    wheel: '/toolbar-icons/transparent-source/source-9.png',
  }[type]
  if (sourceIcon) return <img className="source-tool-icon" src={sourceIcon} alt="" draggable="false" />
  const stroke = 'currentColor'
  const accent = '#ef402d'
  const blue = '#1e9bd7'
  const yellow = '#f2c300'
  const dark = '#24272b'
  const common = { viewBox: '0 0 40 40', focusable: 'false', 'aria-hidden': 'true' }
  const hole = (cx, cy, r = 3.2) => <circle cx={cx} cy={cy} r={r} fill="#f8f7f2" stroke={stroke} strokeWidth="1.7" />
  const pin = (cx, cy) => <g><circle cx={cx} cy={cy} r="4.4" fill={stroke} /><circle cx={cx} cy={cy} r="1.7" fill="#f8f7f2" opacity=".65" /></g>
  switch (type) {
    case 'beamPins':
      return <svg {...common}><g transform="rotate(-12 20 20)"><rect x="5" y="15" width="30" height="10" rx="5" fill={accent} /><rect x="8" y="17.5" width="24" height="5" rx="2.5" fill="none" stroke={stroke} strokeWidth="1.7" />{pin(11,20)}{pin(20,20)}{pin(29,20)}</g></svg>
    case 'beamHoles':
      return <svg {...common}><g transform="rotate(-12 20 20)"><rect x="5" y="15" width="30" height="10" rx="5" fill={accent} />{hole(11,20)}{hole(20,20)}{hole(29,20)}</g></svg>
    case 'motorShaft':
      return <svg {...common}><rect x="5" y="10" width="15" height="17" rx="3" fill={dark} stroke={stroke} strokeWidth="2" /><rect x="17" y="17" width="17" height="5" rx="2.5" fill={blue} /><circle cx="10" cy="15" r="2" fill="#5d6570" /><path d="M27 13 L34 19.5 L27 26 Z" fill={accent} /></svg>
    case 'shaft':
      return <svg {...common}><rect x="6" y="17" width="28" height="6" rx="3" fill={blue} /><path d="M9 17 L9 23 M31 17 L31 23" stroke={stroke} strokeWidth="2" /></svg>
    case 'gear':
      return <svg {...common}><circle cx="20" cy="20" r="12" fill="#dfe4e8" stroke={stroke} strokeWidth="3" strokeDasharray="3 2" /><circle cx="20" cy="20" r="5" fill="#f8f7f2" stroke={stroke} strokeWidth="2" /></svg>
    case 'wheel':
      return <svg {...common}><circle cx="20" cy="20" r="14" fill={dark} /><circle cx="20" cy="20" r="9" fill="#5f6872" /><circle cx="20" cy="20" r="4" fill="#f8f7f2" /><path d="M20 6v6M34 20h-6M20 34v-6M6 20h6" stroke="#111" strokeWidth="2" /></svg>
    case 'connector':
      return <svg {...common}><path d="M10 10h20v20H10z" fill={dark} /><path d="M10 20H5M30 20h5M20 10V5M20 30v5" stroke={stroke} strokeWidth="5" strokeLinecap="round" />{hole(15,15,3)}{hole(25,15,3)}{hole(15,25,3)}{hole(25,25,3)}</svg>
    case 'pin':
      return <svg {...common}><rect x="17" y="7" width="6" height="26" rx="3" fill={dark} /><circle cx="20" cy="11" r="6" fill={dark} /><path d="M17 27h6M16 31h8" stroke="#f8f7f2" strokeWidth="1.5" /></svg>
    case 'gearTrain':
      return <svg {...common}><circle cx="15" cy="20" r="10" fill="#dfe4e8" stroke={stroke} strokeWidth="3" strokeDasharray="3 2" /><circle cx="27" cy="20" r="8" fill="#dfe4e8" stroke={stroke} strokeWidth="3" strokeDasharray="3 2" /><path d="M6 31h28" stroke={accent} strokeWidth="3" /></svg>
    case 'name':
      return <svg {...common}><text x="7" y="25" fill={stroke} fontSize="18" fontWeight="900">A</text><path d="M22 25h12M22 17h10" stroke={accent} strokeWidth="3" strokeLinecap="square" /></svg>
    case 'resizeBeam':
      return <svg {...common}><rect x="9" y="16" width="22" height="8" rx="4" fill={accent} />{hole(15,20,2.6)}{hole(25,20,2.6)}<path d="M3 20h8M29 20h8M5 16l-4 4 4 4M35 16l4 4-4 4" stroke={stroke} strokeWidth="2.5" fill="none" /></svg>
    case 'resizeShaft':
      return <svg {...common}><rect x="8" y="18" width="24" height="4" rx="2" fill={blue} /><path d="M3 20h9M28 20h9M5 16l-4 4 4 4M35 16l4 4-4 4" stroke={stroke} strokeWidth="2.5" fill="none" /></svg>
    case 'alignHole':
      return <svg {...common}><path d="M20 3v34M5 20h30" stroke={accent} strokeWidth="2" strokeDasharray="3 2"/>{hole(11,11,5)}{hole(29,29,5)}</svg>
    case 'align':
      return <svg {...common}><path d="M5 31h30M20 5v29" stroke={accent} strokeWidth="2.5" strokeDasharray="3 2"/><rect x="7" y="8" width="26" height="7" fill={stroke}/><rect x="13" y="20" width="14" height="7" fill={stroke}/></svg>
    case 'rotate':
      return <svg {...common}><path d="M11 24a11 11 0 1 1 17-11" fill="none" stroke={accent} strokeWidth="4" strokeLinecap="round" /><path d="M28 8l1 9-8-3" fill={accent} /><path d="M15 27h10" stroke={stroke} strokeWidth="4" strokeLinecap="round" /></svg>
    case 'duplicate':
      return <svg {...common}><rect x="9" y="13" width="16" height="16" fill="#f8f7f2" stroke={stroke} strokeWidth="3" /><rect x="16" y="7" width="16" height="16" fill="#f8f7f2" stroke={accent} strokeWidth="3" /></svg>
    case 'mirror':
      return <svg {...common}><path d="M20 6v28" stroke={stroke} strokeWidth="2" strokeDasharray="3 3" /><path d="M6 14h10v14H6zM34 14H24v14h10z" fill="none" stroke={stroke} strokeWidth="3" /><path d="M13 10l-5 4 5 4M27 10l5 4-5 4" stroke={accent} strokeWidth="2.5" fill="none" /></svg>
    case 'group':
      return <svg {...common}><rect x="7" y="9" width="12" height="12" rx="1" fill="#f8f7f2" stroke={stroke} strokeWidth="3" /><rect x="21" y="19" width="12" height="12" rx="1" fill="#f8f7f2" stroke={stroke} strokeWidth="3" /><path d="M18 16l5 5" stroke={accent} strokeWidth="3" /></svg>
    case 'color':
      return <svg {...common}><path d="M8 28l20-20 4 4-20 20H8z" fill={accent} stroke={stroke} strokeWidth="2" /><circle cx="29" cy="29" r="5" fill={yellow} stroke={stroke} strokeWidth="2" /><path d="M18 18l8 8" stroke={blue} strokeWidth="3" /></svg>
    case 'delete':
      return <svg {...common}><path d="M12 14h16l-1 19H13z" fill="#f8f7f2" stroke={accent} strokeWidth="3" /><path d="M10 12h20M16 10h8" stroke={stroke} strokeWidth="3" strokeLinecap="square" /><path d="M17 18v10M23 18v10" stroke={accent} strokeWidth="2" /></svg>
    case 'snap':
      return <svg {...common}><circle cx="13" cy="20" r="7" fill="none" stroke={stroke} strokeWidth="3" /><circle cx="27" cy="20" r="7" fill={accent} /><path d="M18 20h4" stroke={stroke} strokeWidth="3" /><path d="M24 16l5 4-5 4" fill="none" stroke="#f8f7f2" strokeWidth="2" /></svg>
    case 'standoff':
      return <svg {...common}><rect x="18" y="7" width="4" height="26" rx="2" fill={blue} /><rect x="11" y="8" width="18" height="6" rx="3" fill={dark} /><rect x="11" y="26" width="18" height="6" rx="3" fill={dark} /></svg>
    case 'twoConnector':
      return <svg {...common}><rect x="7" y="11" width="12" height="18" rx="2" fill={dark} /><rect x="21" y="11" width="12" height="18" rx="2" fill={dark} /><path d="M19 20h2" stroke={accent} strokeWidth="4" />{hole(13,17,2.5)}{hole(27,23,2.5)}</svg>
    case 'connectPin':
      return <svg {...common}><circle cx="12" cy="20" r="6" fill="none" stroke={stroke} strokeWidth="3" /><rect x="18" y="17" width="15" height="6" rx="3" fill={dark} /><circle cx="29" cy="20" r="4" fill={dark} /><path d="M16 20h4" stroke={accent} strokeWidth="3" /></svg>
    case 'addConnector':
      return <svg {...common}><rect x="9" y="9" width="18" height="18" rx="2" fill={dark} />{hole(15,15,2.5)}{hole(21,21,2.5)}<path d="M30 10v9M25.5 14.5h9" stroke={accent} strokeWidth="4" /></svg>
    case 'gearEnd':
      return <svg {...common}><rect x="6" y="18" width="22" height="4" rx="2" fill={blue} /><circle cx="28" cy="20" r="9" fill="#dfe4e8" stroke={stroke} strokeWidth="3" strokeDasharray="3 2" /><circle cx="28" cy="20" r="3" fill="#f8f7f2" /></svg>
    case 'wheelEnd':
      return <svg {...common}><rect x="6" y="18" width="20" height="4" rx="2" fill={blue} /><circle cx="28" cy="20" r="10" fill={dark} /><circle cx="28" cy="20" r="5" fill="#6b737d" /></svg>
    case 'collar':
      return <svg {...common}><rect x="6" y="18" width="28" height="4" rx="2" fill={blue} /><circle cx="20" cy="20" r="8" fill="none" stroke={dark} strokeWidth="5" /></svg>
    case 'spacer':
      return <svg {...common}><rect x="6" y="18" width="28" height="4" rx="2" fill={blue} /><rect x="16" y="12" width="8" height="16" rx="2" fill="#f8f7f2" stroke={stroke} strokeWidth="3" /></svg>
    case 'shaftBetween':
      return <svg {...common}><rect x="9" y="8" width="5" height="24" fill={dark} /><rect x="26" y="8" width="5" height="24" fill={dark} /><rect x="10" y="18" width="20" height="4" rx="2" fill={blue} /><circle cx="11.5" cy="20" r="3" fill="#f8f7f2" /><circle cx="28.5" cy="20" r="3" fill="#f8f7f2" /></svg>
    default:
      return <svg {...common}><rect x="9" y="9" width="22" height="22" fill="none" stroke={stroke} strokeWidth="3" /></svg>
  }
}

function FusionCommandBar({ context, onCommand, tutorialSection }) {
  const [activeSection, setActiveSection] = useState('Create')
  const [visitedSections, setVisitedSections] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('vex-visited-toolbar-sections') || '[]')
      return Array.isArray(saved) ? saved.map(name => name === 'Robot Junkyard' ? 'Robot Boneyard' : name === 'Measure' ? 'Measure & Select' : name) : []
    } catch { return [] }
  })
  const openSection = name => {
    setActiveSection(name)
    const visited = [...new Set([...visitedSections, name])]
    setVisitedSections(visited)
    try { localStorage.setItem('vex-visited-toolbar-sections', JSON.stringify(visited)) } catch { /* Still remember visits for this session. */ }
  }
  const commandRow = useRef(null)
  useEffect(() => {
    const row = commandRow.current
    if (!row) return
    row.scrollLeft = 0
    const wheel = event => {
      if (event.ctrlKey || row.scrollWidth <= row.clientWidth) return
      const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY
      if (!delta) return
      event.preventDefault()
      row.scrollLeft += delta * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? row.clientWidth : 1)
    }
    row.addEventListener('wheel', wheel, { passive: false })
    return () => row.removeEventListener('wheel', wheel)
  }, [activeSection])
  useEffect(() => { if (tutorialSection) setActiveSection(tutorialSection) }, [tutorialSection])
  const section = toolbarSections.find(item => item.name === activeSection) ?? toolbarSections[0]
  return <div className="fusion-toolbar canvas-toolbar" data-tour="toolbar">
    <div className="fusion-section-tabs" role="tablist" aria-label="Toolbar sections">
      {toolbarSections.map(item => <button
        key={item.name}
        type="button"
        role="tab"
        aria-selected={item.name === section.name}
        className={`fusion-section-tab ${item.name === section.name ? 'active' : ''}`}
        onClick={() => openSection(item.name)}
      >{item.name}{item.isNew && item.name !== activeSection && !visitedSections.includes(item.name) && <span className="toolbar-new-badge">NEW</span>}</button>)}
      <div className="fusion-scroll-buttons">
        <button type="button" aria-label="Scroll tools left" title="Scroll tools left" onClick={() => commandRow.current?.scrollBy({ left: -300, behavior: 'smooth' })}>‹</button>
        <button type="button" aria-label="Scroll tools right" title="Scroll tools right" onClick={() => commandRow.current?.scrollBy({ left: 300, behavior: 'smooth' })}>›</button>
      </div>
    </div>
    <section className="fusion-toolbar-section active" key={section.name}>
      <div className="fusion-command-row" ref={commandRow} tabIndex={0} role="region" aria-label={`${section.name} tools, scroll horizontally for more`}>
        {!section.commands.length && <p className="toolbar-empty">No tools here yet.</p>}
        {section.commands.map(command => {
          const enabled = command.enabled ? Boolean(command.enabled(context)) : true
          const active = command.id === 'snap' && context.manualSnapMode
          return <button
            key={command.id}
            data-command={command.id}
            type="button"
            className={`fusion-command ${command.className || ''} ${active ? 'active' : ''} ${!enabled && command.id !== 'snap' ? 'unavailable' : ''}`}
            aria-label={`${command.name}: ${command.inputs}`}
            title={`${command.name}: ${command.inputs}`}
            onClick={() => onCommand(command.id)}
          >
            <span className="fusion-icon"><ToolGlyph type={command.icon} /></span>
            <span className="fusion-command-label">{command.label}</span>
            <span className="fusion-tip"><b>{command.name}</b><small>{command.inputs}</small></span>
          </button>
        })}
      </div>
    </section>
  </div>
}

function ToolbarCommandPanel({ dialog, onChange, onSubmit, onCancel }) {
  if (!dialog) return null
  return <form className={`toolbar-command-panel ${dialog.className || ''}`} onSubmit={event => { event.preventDefault(); onSubmit() }}>
    <button className="toolbar-command-close" type="button" aria-label="Cancel toolbar command" onClick={onCancel}>×</button>
    <div className="toolbar-command-copy">
      <span>COMMAND</span>
      <strong>{dialog.title}</strong>
      <small>{dialog.description}</small>
    </div>
    <div className="toolbar-command-fields">
      {dialog.fields.map(field => <label key={field.key} className={field.className || ''}>
        <span>{field.label}</span>
        {field.type === 'color' ? <div className="component-color-picker"><div className="component-color-swatches">{COMPONENT_COLORS.map(color=><button key={color.value} type="button" title={color.label} aria-label={color.label} aria-pressed={dialog.values[field.key]===color.value} style={{background:color.value}} onClick={()=>onChange(field.key,color.value)}/>)}</div><input type="color" aria-label="Custom component color" value={/^#[0-9a-f]{6}$/i.test(dialog.values[field.key])?dialog.values[field.key]:'#ef402d'} onChange={event=>onChange(field.key,event.target.value)}/><input type="text" aria-label="Component color hex" pattern="#[0-9a-fA-F]{6}" required value={dialog.values[field.key]??''} onChange={event=>onChange(field.key,event.target.value)} placeholder="#RRGGBB"/></div> : field.type === 'text' || field.type === 'number'
          ? <input type={field.type === 'number' ? 'number' : 'text'} step={field.step ?? undefined} value={dialog.values[field.key] ?? ''} onChange={event => onChange(field.key, event.target.value)} />
          : <Dropdown dark label={field.label} value={dialog.values[field.key]} options={field.options || []} onChange={value => onChange(field.key, value)} />}
      </label>)}
    </div>
    <button className="toolbar-command-run" type="submit">Start</button>
  </form>
}

function MagicInstructions({ items, attachments, step, onStep, onBack }) {
  const plan=useMemo(()=>planInstructions(items,attachments,connectionPoints),[items,attachments])
  const {timeline}=plan,safeStep=Math.max(0,Math.min(step,timeline.length-1)),current=timeline[safeStep]
  const shown=timeline.slice(0,safeStep+1),visibleItems=shown.filter(e=>e.kind==='part').map(e=>e.item),visibleAttachments=shown.filter(e=>e.kind==='attachment').map(e=>e.attachment)
  visibleItems.selectedAttachmentId=current?.kind==='attachment'?current.id:null
  const selected=current?.kind==='part'?[current.id]:current?.relatedIds||[]
  return <main className="magic-mode"><header className="magic-header"><button className="navigation-back-button" onClick={onBack}>← Back to editor</button><div><span>MAGIC INSTRUCTIONS</span><strong>{current?`Step ${safeStep+1} of ${timeline.length}`:'No parts yet'}</strong></div><Dropdown label="Instruction step" value={safeStep} disabled={!timeline.length} onChange={value=>onStep(Number(value))} options={timeline.map((e,i)=>({value:i,label:`${i+1}. ${e.label}`}))}/></header><section className="magic-layout"><div className="magic-canvas"><Builder3D items={visibleItems} attachments={visibleAttachments} selectedIds={selected} primaryId={null} onSelect={()=>{}} onPlace={()=>{}} onTransform={()=>{}} onMove={()=>{}} focusSignal={safeStep+1} activePart={null} locked/></div><aside className="magic-guide">{current?<><span>STEP {safeStep+1}{current.component?` · SUBASSEMBLY ${current.component}`:''}</span><h1>{current.title}</h1><ol>{current.actions.map((text,i)=><li key={i}>{text}</li>)}</ol><h2>Check before continuing</h2><ul>{current.checks.map((text,i)=><li key={i}>{text}</li>)}</ul>{current.caution&&<p className="magic-caution" role="status">{current.caution}</p>}<details><summary>Why this order?</summary><p>{current.reason}</p><p>The sequence uses aligned snap contacts and assembly dependencies. It is a suggested build plan; full insertion-path clearance and flexible-part deformation are not simulated.</p></details></>:<h1>Add parts to begin</h1>}<details><summary>Parts checklist ({items.filter(p=>!p.ghost).length})</summary><ul>{plan.bom.map((row,i)=><li key={i}>{row.count} × {row.name}{row.color?` (${row.color})`:''}</li>)}</ul></details><p className="magic-summary">{plan.connections} detected connections · {plan.components} subassemblies</p>{plan.warnings.length>0&&<details><summary>Review needed ({plan.warnings.length})</summary><ul>{plan.warnings.map((w,i)=><li key={i}>{w}</li>)}</ul></details>}</aside></section><footer className="magic-controls"><button disabled={!safeStep||!timeline.length} onClick={()=>onStep(safeStep-1)}>← Previous</button><span>{timeline.length?`${safeStep+1} / ${timeline.length}`:'0 / 0'}</span><button disabled={!timeline.length||safeStep===timeline.length-1} onClick={()=>onStep(safeStep+1)}>Next →</button></footer></main>
}

function Home({ onEnter, offline }) {
  const enter = () => { if (!offline) onEnter() }
  return (
    <main className="home">
      <nav className="nav shell">
        <a className="brand" href="#top" aria-label="Build Lab home"><img className="brand-logo" src="/images/build-lab-logo.png" alt="" width="36" height="36"/><span>BUILD LAB</span></a>
        <div className="nav-links"><a href="#how">Quick start</a><a href="#features">Features</a><a href="#documentation">Guide</a><GalleryTab showIcon={false}/></div>
        <button className="nav-cta" disabled={offline} onClick={enter}>Open workspace <span>↗</span></button>
      </nav>
      {offline && <div className="offline-banner shell" role="status">The build lab is currently being repaired. Check back in a week.</div>}

      <section className="hero-section shell" id="top">
        <div className="hero-copy">
          <span className="eyebrow"><i /> Built for VEX IQ makers</span>
          <h1>Plan it.<br />Build it.<br /><em>Make it move.</em></h1>
          <p>Build a VEX IQ robot in 3D, connect its electronics, write its code, and test ideas in the simulator. Keep your engineering story in Docs and work together in a classroom.</p>
          <div className="hero-actions">
            <button className="primary" disabled={offline} onClick={enter}>Start building <span>→</span></button>
            <a href="#how" className="text-link">See how it works <span>↓</span></a>
          </div>
        </div>
        <figure className="hero-visual home-basebot">
          <img src="/images/basebot.png" alt="VEX IQ Basebot rendered in Build Lab, with four wheels, a beam chassis and a robot brain" width="1440" height="900" fetchPriority="high" />
          <figcaption><b>BASEBOT</b><span>A ready-made starting point in Robot Boneyard.</span></figcaption>
        </figure>
      </section>

      <section className="ticker"><div>DESIGN <i>+</i> ITERATE <i>+</i> BUILD <i>+</i> TEST <i>+</i> LEARN <i>+</i> DESIGN <i>+</i> ITERATE</div></section>

      <section className="how shell" id="how">
        <div className="section-intro"><span className="eyebrow"><i /> A better build process</span><h2>Your first build,<br />step by step.</h2></div>
        <div className="steps">
          <article><span>01</span><div className="step-icon arrange" aria-hidden="true">⊞</div><h3>Start a project</h3><p>Sign in and open Projects. Create a blank build, import an FGF file, or insert Basebot from Robot Boneyard → Elements.</p></article>
          <article><span>02</span><div className="step-icon sketch" aria-hidden="true">⌁</div><h3>Connect the parts</h3><p>Search the parts library, place a part, then use Create and Assemble tools to connect holes, pins and shafts. Organize your design into build steps as you go.</p></article>
          <article><span>03</span><div className="step-icon refine" aria-hidden="true">↻</div><h3>Code, test and record</h3><p>Switch to Electronics to wire devices, configure ports in Code &amp; Devices, and try your program in Simulator. Record the changes and results in Docs or your class notebook.</p></article>
        </div>
      </section>

      <section className="feature-section" id="features"><div className="shell feature-inner">
        <div><span className="eyebrow light"><i /> Your digital workbench</span><h2>One build.<br />Room to explore.</h2></div>
        <div className="feature-list">
          <p><b>01</b><span><strong>Build with actual VEX IQ parts</strong>Choose Simple, Competition, Hexbug, or All VEX Parts. Snap assemblies together, adjust levels, align groups, measure, and return to earlier saved versions.</span></p>
          <p><b>02</b><span><strong>Connect, code and simulate</strong>Use the 3D, Electronics, Analysis and Simulator modes to explore the same project. Configure devices and develop programs with blocks or Python.</span></p>
          <p><b>03</b><span><strong>Keep an engineering record</strong>Docs supports text, tables, photos, checklists and interactive saved 3D views. Documents save automatically and have direct links, downloads and Print / PDF.</span></p>
          <p><b>04</b><span><strong>Build together</strong>Join a classroom for chat, calls, planning, assignments and shared notebooks. Share projects for collaboration or publish a build to the public Gallery from Share.</span></p>
        </div>
      </div></section>

      <section className="home-guide shell" id="documentation" aria-labelledby="home-guide-title">
        <div className="section-intro"><span className="eyebrow"><i /> Build Lab documentation</span><h2 id="home-guide-title">Find your next step.</h2></div>
        <div className="home-guide-grid">
          <article><h3>Learn the workspace</h3><p>The workspace tutorial covers selecting and moving parts, connecting assemblies, electronics, analysis, and sharing. Open Tutorial inside a build for guidance beside the controls.</p><a href="/tut/newtools">Read the workspace guide →</a></article>
          <article><h3>Write and share a document</h3><p>Open Docs from the main header. Choose My documents or your classroom, then create a document or start with a build log. Use the chain-link icon to copy its URL. Private documents stay private; classroom documents require membership.</p><a href="/docs">Open Docs →</a></article>
          <article><h3>Save your progress</h3><p>Projects and documents save automatically. Check the save status before closing, especially offline. Use Version history in a project to revisit saved builds, and Download FGF to keep a portable copy.</p><a href="/build">Open Projects →</a></article>
          <article><h3>Test an idea</h3><p>Open Simulator from your build and use Code &amp; Devices to configure motors, ports and programs. Simulation is a model: verify mechanisms and performance on your physical robot too.</p><a href="/tut/newtools">Explore the lessons →</a></article>
        </div>
        <details><summary>Do I need a classroom?</summary><p>No. You can keep personal projects, code and Docs without joining one. Classroom tools add shared work, conversations, planning and notebooks.</p></details>
        <details><summary>How do I share a build publicly?</summary><p>Open Share in the build workspace and choose the Gallery option. A project link and a public Gallery listing are different: sharing a link does not automatically remove access restrictions.</p></details>
        <details><summary>How do I report a problem?</summary><p>Use Report issue in the build workspace. Include the tool or part name, what you expected, and what happened so the problem can be reproduced.</p></details>
      </section>

      <section className="closing shell"><span className="eyebrow"><i /> Ready when you are</span><h2>Your next robot<br />starts here.</h2><button className="primary" disabled={offline} onClick={enter}>Open the workspace <span>→</span></button></section>
      <footer><div className="shell"><div className="brand"><img className="brand-logo" src="/images/build-lab-logo.png" alt="" width="36" height="36"/><span>BUILD LAB</span></div><p>Build, code, test and document VEX IQ robots.</p><span>BUILD • TEST • LEARN</span></div></footer>
    </main>
  )
}

function RateForm() {
  const [step, setStep] = useState(0)
  const [form, setForm] = useState({ name: '', use: '', otherUse: '', rating: 0, suggestions: '' })
  const [status, setStatus] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const uses = ['Buiilding', 'Coding', 'Chatting', 'Other (Please specify below)']
  const update = (patch) => { setForm(current => ({ ...current, ...patch })); setStatus('') }
  const canContinue = () => {
    if (step === 1) return form.name.trim().length > 0
    if (step === 2) return form.use && (form.use !== uses[3] || form.otherUse.trim())
    if (step === 3) return Number(form.rating) > 0
    return true
  }
  const next = async (event) => {
    event?.preventDefault()
    if (!canContinue()) { setStatus('Please answer this question first.'); return }
    if (step < 4) { setStep(value => value + 1); return }
    setSubmitting(true)
    setStatus('Sending…')
    try {
      await submitRateFormResponse(form)
      setStep(5)
      setStatus('')
    } catch {
      const subject = encodeURIComponent("New 'Rate' form submission")
      const body = encodeURIComponent(`Name: ${form.name}\nPrimary Use: ${form.use}${form.otherUse ? ` (${form.otherUse})` : ''}\nRating: ${form.rating}/5\nSuggestions: ${form.suggestions || 'None'}`)
      setStatus('Could not save automatically. Your email app will open instead.')
      window.location.href = `mailto:dingy26mindset@icloud.com?subject=${subject}&body=${body}`
    } finally {
      setSubmitting(false)
    }
  }
  const back = () => { if (step > 0 && step < 5) { setStep(value => value - 1); setStatus('') } }
  if (step === 0) return <main className="rate-form-page rate-cover"><section><h1>Vex build Lab form</h1><button onClick={() => setStep(1)}>Next →</button></section></main>
  if (step === 5) return <main className="rate-form-page rate-thanks"><section><h1>Thank you!</h1><p>SEE YOU LATER!</p></section></main>
  return <main className="rate-form-page rate-question"><form onSubmit={next}><button type="button" className="rate-back" onClick={back}>←</button>{step === 1 && <><h1>What is your name?</h1><label>Name*<input autoFocus value={form.name} onChange={event => update({ name: event.target.value })} /></label></>}{step === 2 && <><h1>What do you primarily use the build lab for?</h1><fieldset><legend>Use*</legend>{uses.map(use => <button type="button" className={form.use === use ? 'selected' : ''} key={use} onClick={() => update({ use })}><i />{use}</button>)}</fieldset><label>Other use<input value={form.otherUse} onChange={event => update({ otherUse: event.target.value })} /></label></>}{step === 3 && <><h1>How would you rate the Build Lab?</h1><fieldset className="rate-scale"><legend>Rating*</legend>{[1, 2, 3, 4, 5].map(rating => <button type="button" className={form.rating === rating ? 'selected' : ''} key={rating} onClick={() => update({ rating })}>{rating}</button>)}</fieldset></>}{step === 4 && <><h1>Is there anything else you would suggest?</h1><label>Suggestions<textarea autoFocus value={form.suggestions} onChange={event => update({ suggestions: event.target.value })} /></label></>}<button className="rate-next" disabled={submitting}>{step === 4 ? 'Submit »' : 'Next »'}</button><small>Your Canva profile name won’t be shared. Never submit passwords.</small>{status && <output>{status}</output>}</form></main>
}

function ChangelogPage({ entries, error, onBack }) {
  return <main className="changelog-page"><header className="changelog-header shell"><button className="back navigation-back-button" onClick={onBack}>← <span>Home</span></button><Brand /></header><section className="changelog-inner shell"><span className="eyebrow"><i /> Latest changes</span><h1>Changelog</h1><p>Small repairs, big repairs, and the occasional “that should not have happened” repair.</p>{error && <p className="issue-error">{error}</p>}<div className="changelog-list">{entries.map(entry => <article key={entry.id}><time>{entry.dateLabel || entry.createdAt?.toDate?.().toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) || 'New'}</time><div><h2>{entry.title || 'Build Lab update'}</h2><p>{entry.body}</p>{entry.authorUsername && <small>Added by {entry.authorUsername}</small>}</div></article>)}{!error && !entries.length && <p className="studio-empty">No changes have been posted yet.</p>}</div></section></main>
}

function ShareProjectPage({ project, organizations, organizationIds, user, onBack, onShare, onExportGallery }) {
  const memberships = organizations.filter(organization => organizationIds.includes(organization.id))
  const [organizationId, setOrganizationId] = useState(memberships[0]?.id ?? '')
  const [members, setMembers] = useState([])
  const [recipientUid, setRecipientUid] = useState('')
  const [status, setStatus] = useState('')
  const organization = memberships.find(item => item.id === organizationId)
  useEffect(() => {
    if (!organizationId) { setMembers([]); return undefined }
    return watchOrganizationMembers(organizationId, next => {
      const available = next.filter(member => member.uid !== user.uid)
      setMembers(available)
      setRecipientUid(current => available.some(member => member.uid === current) ? current : (available[0]?.uid ?? ''))
    }, reason => setStatus(reason.message))
  }, [organizationId, user.uid])
  const recipient = members.find(member => member.uid === recipientUid)
  const share = async (event) => {
    event.preventDefault()
    if (!organization || !recipient) return
    setStatus('Sharing…')
    try {
      await onShare(organization.id, recipient)
      setStatus(`Shared with ${recipient.username}. It will appear in their studio automatically.`)
    } catch (reason) { setStatus(reason.message) }
  }
  return <main className="share-page"><header className="share-header"><button className="back navigation-back-button" onClick={onBack}>← <span>Back to project</span></button><div className="brand"><img className="brand-logo" src="/images/build-lab-logo.png" alt="" width="36" height="36"/><span>BUILD LAB</span></div><strong>SHARE PROJECT</strong></header><section className="share-inner"><span className="eyebrow"><i /> Sharing</span><h1>Share “{project.name}”</h1><section className="share-gallery-option"><div><strong>Public projects gallery</strong><p>Publish a copy for others to discover in the gallery.</p></div><button className="primary" onClick={onExportGallery}>Export to Gallery</button></section><h2>Share with a classroom member</h2><p>Choose another member of one of your classrooms. They will open the same project from their personal projects, and changes from either person will be saved to it.</p>{project.shared ? <div className="share-empty"><strong>Only the project owner can share this project.</strong><button className="navigation-back-button" onClick={onBack}>Return to the build</button></div> : memberships.length ? <form className="share-card" onSubmit={share}><label>Classroom<Dropdown label="Classroom" value={organizationId} onChange={value => { setOrganizationId(value); setStatus('') }} options={memberships.map(item => ({ value: item.id, label: item.name }))} /></label><label>Member<Dropdown label="Class member" value={recipientUid} disabled={!members.length} onChange={value => { setRecipientUid(value); setStatus('') }} options={members.map(member => ({ value: member.uid, label: member.username }))} /></label>{members.length ? <div className="share-recipient"><i>{recipient?.username?.slice(0, 1).toUpperCase()}</i><div><strong>{recipient?.username}</strong><span>Member of {organization?.name}</span></div></div> : <div className="share-empty"><strong>No other members yet.</strong><span>Invite someone to this classroom before sharing.</span></div>}<button className="primary" disabled={!recipient}>Share project</button>{status && <output>{status}</output>}</form> : <div className="share-empty"><strong>Join or create a classroom first.</strong><span>Classroom collaboration requires a membership. You can still export a copy to the public gallery above.</span><button className="navigation-back-button" onClick={onBack}>Return to the build</button></div>}</section></main>
}

export function Workspace({ project, user, username, organizations, organizationIds, exercise = null, reviewExercise = null, onSubmitExercise, onShare, onBack, onLiveSave, mode = 'build', onModeChange }) {
  const [showGalleryExport, setShowGalleryExport] = useState(false)
  const [selected, setSelected] = useState(parts[0])
  const [catalogMode, setCatalogMode] = useState(() => readCatalogMode(localStorage))
  const libraryParts = useMemo(() => catalogForMode(parts, catalogMode), [catalogMode])
  const changeCatalogMode = value => { setCatalogMode(value); try { localStorage.setItem('vex-parts-catalog-mode', value) } catch {} }
  const [category, setCategory] = useState('Structure')
  const [query, setQuery] = useState('')
  const [placed, setPlaced] = useState(project.data?.placed ?? [])
  const [attachments, setAttachments] = useState(project.data?.attachments ?? [])
  const [simulator, setSimulator] = useState(project.data?.simulator ?? {})
  const [selectedIds, setSelectedIds] = useState([])
  const [primaryId, setPrimaryId] = useState(null)
  const [placing, setPlacing] = useState(false)
  const requiredTutorial=useRequiredTutorial()
  const [optionalTourStep, setTourStep] = useState(() => localStorage.getItem('vex-tutorial-complete') !== 'yes' ? 0 : null)
  const tourStep=requiredTutorial?.step ?? optionalTourStep
  useEffect(()=>{if(requiredTutorial)setTourStep(null)},[requiredTutorial])
  const [showReport, setShowReport] = useState(false)
  const electronicsMode = mode === 'electronics'
  const [wiring,setWiring] = useState(false),[wireStart,setWireStart] = useState(null),[cableLength,setCableLength] = useState(300),[wireLabels,setWireLabels] = useState(true)
  const simulatorMode = mode === 'simulator'
  const setSimulatorMode = enabled => onModeChange(enabled ? 'simulator' : 'build')
  const [coding, setCoding] = useState(project.data?.coding ?? [])
  const [reportText, setReportText] = useState('')
  const [reportStatus, setReportStatus] = useState('')
  const [favorites, setFavorites] = useState(() => JSON.parse(localStorage.getItem('vex-favorites') || '[]'))
  const [focusSignal, setFocusSignal] = useState(0)
  const [showVersions,setShowVersions]=useState(false)
  const [showCoach,setShowCoach]=useState(false)
  const coachState=useRef(null)
  const [showShare, setShowShare] = useState(false)
  const [steps, setSteps] = useState(project.data?.steps?.length ? project.data.steps : [{ id: newId(), name: 'Drive base' }])
  const [activeStep, setActiveStep] = useState(project.data?.activeStep ?? 0)
  const [editingStepId, setEditingStepId] = useState(null)
  const [stepNameDraft, setStepNameDraft] = useState('')
  const [magicMode, setMagicMode] = useState(false)
  const [magicStep, setMagicStep] = useState(project.data?.magicStep ?? 0)
  const [attachmentMode, setAttachmentMode] = useState(null)
  const [attachmentTargets, setAttachmentTargets] = useState([])
  const [selectedAttachmentId, setSelectedAttachmentId] = useState(null)
  const [manualSnapMode, setManualSnapMode] = useState(false)
  const [manualSnapTargets, setManualSnapTargets] = useState([])
  const [manualSnapRequest, setManualSnapRequest] = useState(null)
  const [levelPickMode, setLevelPickMode] = useState(false)
  const [addAtLevel,setAddAtLevel]=useState(null)
  const [constraintPickMode, setConstraintPickMode] = useState(null)
  const [constraintTargets, setConstraintTargets] = useState([])
  const [connectionPairs, setConnectionPairs] = useState([])
  const batchConnectionMode = ['standoff', 'two-connector', 'connect-pin', 'add-connector', 'snap-batch'].includes(constraintPickMode)
  const [constraintToolPart, setConstraintToolPart] = useState(null)
  const [assemblyPreview, setAssemblyPreview] = useState(null)
  const workspaceView = useRef(null)
  const [inspectionMode, setInspectionMode] = useState(null)
  const [connectorGhost, setConnectorGhost] = useState(null)
  const [connectorGhostPairs, setConnectorGhostPairs] = useState([])
  const [connectorGhostPendingPin, setConnectorGhostPendingPin] = useState(null)
  const [toolbarDialog, setToolbarDialog] = useState(null)
  const [rotatePickAngle, setRotatePickAngle] = useState(null)
  const [mirrorPickMode, setMirrorPickMode] = useState(null)
  const [alignHoleAnchors,setAlignHoleAnchors]=useState([])
  const [alignActive,setAlignActive]=useState(false)
  const [alignReference,setAlignReference]=useState(null)
  const [groups, setGroups] = useState(() => (project.data?.groups ?? []).map(group => Array.isArray(group) ? group : group.ids).filter(Array.isArray))
  const selectRectangle = useCallback((ids, additive) => {
    const expanded = ids.flatMap(id => groups.find(group => group.includes(id)) ?? [id])
    setSelectedIds(current => [...new Set(additive ? [...current,...expanded] : expanded)])
    setPrimaryId(expanded.at(-1) ?? null)
    setSelectedAttachmentId(null)
    setInspectionMode(null)
  }, [groups])
  const [levelConnection, setLevelConnection] = useState(null)
  const toolbarNoticeTimer = useRef(null)
  useEffect(() => () => window.clearTimeout(toolbarNoticeTimer.current), [])
  const [toolbarNotice, setToolbarNotice] = useState('')
  const [exerciseSubmitMessage, setExerciseSubmitMessage] = useState('')
  const [exerciseSubmitStatus, setExerciseSubmitStatus] = useState('')
  const [hiddenIds,setHiddenIds]=useState([])
  const history = useRef([{ placed, attachments, steps, activeStep, groups, simulator, hiddenIds }])
  const historyIndex = useRef(0)
  const [historyDragActive, setHistoryDragActive] = useState(false)
  const historyDragRef = useRef(false)
  const onTransformGesture = useCallback(active => {
    historyDragRef.current = active
    setHistoryDragActive(active)
  }, [])
  const shiftPressed = useRef(false)
  const fgfInputRef = useRef(null)
  useEffect(() => {
    const liveIds = new Set(placed.map(item => item.id))
    setSelectedIds(current => current.filter(id => liveIds.has(id)))
    setPrimaryId(current => current && liveIds.has(current) ? current : null)
    setGroups(current => current
      .map(group => [...new Set(group.filter(id => liveIds.has(id)))])
      .filter(group => group.length > 1))
  }, [placed])
  const selectLibraryPart = (part) => {
    cancelActiveControl()
    const mode = part.id === 'sprockets-and-chain-chain-link-1'
      ? 'chain'
      : part.id === 'supplied-silicone-rubber-band-32' ? 'rubber' : null
    setSelected(part)
    setAttachmentMode(mode)
    setAttachmentTargets([])
    setSelectedIds([])
    setPrimaryId(null)
    setPlacing(!mode)
  }
  const cancelAttachment = () => {
    setAttachmentMode(null)
    setAttachmentTargets([])
    setSelectedIds([])
    setPrimaryId(null)
    setPlacing(false)
  }
  const closeTutorial = useCallback(() => { localStorage.setItem('vex-tutorial-complete', 'yes'); setTourStep(null) }, [])
  const sendReport = async (event) => {
    event.preventDefault()
    if (!reportText.trim()) return
    setReportStatus('Sending…')
    try {
      await submitIssue({ reporterUid: user.uid, reporterUsername: username, projectId: project.id, projectName: project.name, message: reportText.trim() })
      setReportText(''); setReportStatus('Sent to an admin.')
      window.setTimeout(() => { setShowReport(false); setReportStatus('') }, 1200)
    } catch (reason) { setReportStatus(reason.message) }
  }
  const addPart = (snap = [0, 0.35, 0]) => {
    if (attachmentMode) return
    const position = snap.position ?? snap
    const rotation = snap.rotation ?? [0, 0, 0]
    const height = Math.max(0.04, partGroundHeight(selected))
    const item = { ...selected, id: newId(), stepId: steps[activeStep].id, position: [position[0], position[1] ?? height, position[2]], rotation }
    setPlaced(current => [...current, item])
    setSelectedIds([item.id])
    setPrimaryId(item.id)
    setPlacing(false)
  }
  const groupFor = (id) => groups.find(group => group.includes(id)) ?? [id]
  const expandGroups = (ids = []) => [...new Set((ids ?? []).flatMap(groupFor))]
  const effectiveSelectedIds = expandGroups(selectedIds)
  const updateSelected = (change) => setPlaced(current => current.map(item => effectiveSelectedIds.includes(item.id) ? { ...item, ...change(item) } : item))
  const chooseLibraryPart = (patterns, fallbackIndex = 0) => {
    const found = parts.find(part => patterns.some(pattern => pattern.test(part.name) || pattern.test(part.id))) ?? parts[fallbackIndex]
    if (found) selectLibraryPart(found)
    return found
  }
  const showToolbarNotice = (message, ms = 3200) => {
    setToolbarNotice(message)
    window.clearTimeout(toolbarNoticeTimer.current)
    toolbarNoticeTimer.current = window.setTimeout(() => setToolbarNotice(''), ms)
  }
  const partSearchAliases = (part) => {
    const aliases = [part.name, part.id]
    const beam = /^\s*([12])\s*[x×]\s*(\d+)\s+Beam\b/i.exec(part?.name ?? '')
    if (beam) {
      const width = beam[1]
      const length = beam[2]
      aliases.push(`${width}x${length} beam`, `${width}×${length} beam`, `${width} by ${length} beam`)
      aliases.push('axb beam', 'a×b beam', 'a by b beam', 'axb', 'a×b')
      aliases.push(`${width}x beam`, `${width}× beam`, `${length} beam`)
      if (width === '1') aliases.push('1x beam', 'one wide beam')
      if (width === '2') aliases.push('2x beam', 'two wide beam')
    }
    return aliases.join(' ').toLowerCase()
  }
  const partSearchText = (part) => partSearchAliases(part)
  const chooseLibraryPartWithText = (patterns, query = '', fallbackIndex = 0) => {
    const matches = parts.filter(part => patterns.some(pattern => pattern.test(part.name) || pattern.test(part.id)))
    const words = query.toLowerCase().split(/[^a-z0-9.]+/).filter(Boolean)
    const narrowed = words.length ? matches.filter(part => words.every(word => partSearchText(part).includes(word))) : matches
    const found = narrowed[0] ?? matches[0] ?? parts[fallbackIndex]
    if (found) selectLibraryPart(found)
    return found
  }
  const findLibraryPartWithText = (patterns, query = '', fallbackIndex = 0) => {
    const matches = parts.filter(part => patterns.some(pattern => pattern.test(part.name) || pattern.test(part.id)))
    const words = query.toLowerCase().split(/[^a-z0-9.]+/).filter(Boolean)
    const narrowed = words.length ? matches.filter(part => words.every(word => partSearchText(part).includes(word))) : matches
    return narrowed[0] ?? matches[0] ?? parts[fallbackIndex] ?? null
  }
  const optionPart = (patterns, query = '', fallbackIndex = 0) => findLibraryPartWithText(patterns, query, fallbackIndex)
  const partOptions = (patterns, fallback = []) => {
    const found = parts
      .filter(part => patterns.some(pattern => pattern.test(part.name) || pattern.test(part.id)))
      .map(part => ({ value: part.id, label: part.name }))
    return found.length ? found : fallback
  }
  const namedPart = (id, patterns, query = '') => parts.find(part => part.id === id) ?? optionPart(patterns, query)
  const beamGridMatch = (part) => /^\s*([12])\s*[x×]\s*(\d+)\s+Beam\b/i.exec(part?.name ?? '')
  const straightBeamLabel = (part, width, length) => `${width}x${length} Beam`
  const beamPartOptions = (width = null) => parts
    .map(part => {
      const match = beamGridMatch(part)
      if (!match) return null
      const beamWidth = Number(match[1])
      const beamLength = Number(match[2])
      if (width && beamWidth !== width) return null
      return { value: part.id, label: straightBeamLabel(part, beamWidth, beamLength), width: beamWidth, length: beamLength }
    })
    .filter(Boolean)
    .sort((a, b) => a.width - b.width || a.length - b.length || a.label.localeCompare(b.label))
  const findBeamByGrid = (width, length) => {
    const desiredWidth = Math.max(1, Math.min(2, Math.round(width || 1)))
    const desiredLength = Math.max(1, Math.round(length || 1))
    return parts.find(part => {
      const match = beamGridMatch(part)
      return match && Number(match[1]) === desiredWidth && Number(match[2]) === desiredLength
    }) ?? parts.find(part => {
      const match = beamGridMatch(part)
      return match && Number(match[2]) === desiredLength
    }) ?? findLibraryPartWithText([/beam/i], `${desiredLength} beam`)
  }
  const selectedBeamForLengthChange = () => {
    const preferred = placed.find(item => item.id === primaryId && beamGridMatch(item))
    return preferred ?? placed.find(item => effectiveSelectedIds.includes(item.id) && beamGridMatch(item)) ?? null
  }
  const selectedBeamGridForLengthChange = () => {
    const match = beamGridMatch(selectedBeamForLengthChange())
    return match ? { width: Number(match[1]), length: Number(match[2]) } : null
  }
  const beamLengthOptionsForSelection = () => {
    const grid = selectedBeamGridForLengthChange()
    return beamPartOptions(grid?.width ?? null)
  }
  const defaultBeamReplacementId = () => {
    const grid = selectedBeamGridForLengthChange()
    const options = beamLengthOptionsForSelection()
    return findBeamByGrid(grid?.width ?? 1, grid?.length ?? 13)?.id ?? options[0]?.value ?? findBeamByGrid(1, 13)?.id
  }
  const shaftGridMatch = (part) => {
    const name = part?.name || ''
    if (/spacer|collar|standoff/i.test(name)) return null
    return /^\s*(\d+(?:\.\d+)?)\s*x\s+Pitch\s+(Motor Snap Shaft|Motor Shaft|Capped Shaft|Shaft)\s*$/i.exec(name)
  }
  const shaftKindLabel = (kind = '') => {
    if (/motor snap/i.test(kind)) return 'Motor Snap Shaft'
    if (/motor/i.test(kind)) return 'Motor Shaft'
    if (/capped/i.test(kind)) return 'Capped Shaft'
    return 'Shaft'
  }
  const shaftPartOptions = (kind = null) => parts
    .map(part => {
      const match = shaftGridMatch(part)
      if (!match) return null
      const length = Number(match[1])
      if (!Number.isFinite(length) || length < 1) return null
      const shaftKind = shaftKindLabel(match[2])
      if (kind && shaftKind !== kind) return null
      return { value: part.id, label: `${length}x Pitch ${shaftKind}`, length, kind: shaftKind }
    })
    .filter(Boolean)
    .sort((a, b) => a.kind.localeCompare(b.kind) || a.length - b.length || a.label.localeCompare(b.label))
  const selectedShaftForLengthChange = () => {
    const preferred = placed.find(item => item.id === primaryId && shaftGridMatch(item))
    return preferred ?? placed.find(item => effectiveSelectedIds.includes(item.id) && shaftGridMatch(item)) ?? null
  }
  const selectedShaftGridForLengthChange = () => {
    const match = shaftGridMatch(selectedShaftForLengthChange())
    return match ? { length: Number(match[1]), kind: shaftKindLabel(match[2]) } : null
  }
  const shaftLengthOptionsForSelection = () => {
    const grid = selectedShaftGridForLengthChange()
    return shaftPartOptions(grid?.kind ?? null)
  }
  const findShaftByGrid = (kind, length) => {
    const desiredKind = kind ? shaftKindLabel(kind) : null
    const desiredLength = Math.max(1, Number(length || 2))
    return parts.find(part => {
      const match = shaftGridMatch(part)
      return match && (!desiredKind || shaftKindLabel(match[2]) === desiredKind) && Number(match[1]) === desiredLength
    }) ?? parts.find(part => {
      const match = shaftGridMatch(part)
      return match && Number(match[1]) === desiredLength
    }) ?? optionPart([/shaft/i], `${desiredLength}x pitch`)
  }
  const defaultShaftReplacementId = () => {
    const grid = selectedShaftGridForLengthChange()
    const options = shaftLengthOptionsForSelection()
    return findShaftByGrid(grid?.kind ?? 'Motor Shaft', grid?.length ?? 2)?.id ?? options[0]?.value ?? optionPart([/shaft/i], '2x pitch motor')?.id
  }
  const shaftOptions = () => shaftPartOptions()
  const motorOptions = () => partOptions([/^Smart Motor$/i])
  const gearOptions = () => partOptions([/gear/i])
  const wheelOptions = () => partOptions([/wheel/i])
  const connectorOptions = () => partOptions([/connector/i, /connecter/i])
  const trueTwoEndedConnectorIds = new Set([
    'connecters-v2-arranged-3',
    'connecters-v2-arranged-4',
    'connecters-v2-arranged-12',
  ])
  const isTrueTwoEndedConnector = (part) => trueTwoEndedConnectorIds.has(String(part?.id ?? part?.value ?? ''))
  const twoEndedConnectorOptions = () => connectorOptions().filter(option => {
    const part = parts.find(item => String(item.id) === String(option.value))
    return isTrueTwoEndedConnector(option) && Boolean(part && connectorBridgePinPair(part))
  })
  const pinOptions = () => partOptions([/pin/i]).filter(option => !/standoff/i.test(option.label))
  const commandField = (key, label, options, value = options[0]?.value ?? '') => ({ key, label, options, value })
  const toolbarDialogFor = (commandId) => {
    const selectedName = placed.find(item => item.id === primaryId)?.name ?? 'selected component'
    const dialogs = {
      elements: {
        title: 'Elements',
        description: 'Add a complete assembly as a group. Inspect the preview, then choose Place.',
        fields: [commandField('element', 'Assembly', buildElements)],
      },
      'plain-beam': {
        title: 'Plain Beam',
        description: 'Choose a catalog 1× or 2× beam, then click in the workspace to place it.',
        className: 'plain-beam-command-panel',
        fields: [{ ...commandField('partId', 'Straight beam', beamPartOptions(), findBeamByGrid(1, 13)?.id), className: 'plain-beam-field' }],
      },
      'motor-shaft': {
        title: 'Motor + Shaft',
        description: 'Choose the shaft, then click four motor-mount holes. The motor, shaft, and pins are created together.',
        fields: [
          commandField('motorId', 'Motor', motorOptions(), motorOptions()[0]?.value),
          commandField('shaftId', 'Shaft inside motor', shaftPartOptions('Motor Shaft'), optionPart([/shaft/i], '2x pitch motor')?.id),
        ],
      },
      'beam-with-pins': {
        title: 'Beam with Pins',
        description: 'Select two holes. Matching pins and a catalog beam are previewed against the assembly’s outside face.',
        fields: [],
      },
      shaft: {
        title: 'Shaft',
        description: 'Choose the shaft, then click the hole or shaft hole it should go through.',
        fields: [commandField('partId', 'Shaft', shaftOptions(), optionPart([/shaft/i], '2x pitch motor')?.id)],
      },
      gear: {
        title: 'Gear',
        description: 'Choose the gear, then pick a shaft end. Level moves it inward along the available shaft.',
        fields: [commandField('partId', 'Gear', gearOptions(), optionPart([/gear/i], '12 tooth')?.id)],
      },
      wheel: {
        title: 'Wheel',
        description: 'Choose the wheel, then pick a shaft end. Level moves it inward along the available shaft.',
        fields: [commandField('partId', 'Wheel', wheelOptions(), optionPart([/wheel/i], 'travel')?.id), commandField('face', 'Facing', [{ value: 'front', label: 'Front faces shaft end' }, { value: 'back', label: 'Back faces shaft end' }])],
      },
      connector: {
        title: 'Connector',
        description: 'Choose a connector pin side, pair its ghost pins with target holes, then press Done. All pairs must fit together.',
        fields: [
          commandField('partId', 'Connector', connectorOptions(), optionPart([/connector/i, /connecter/i], 'L box')?.id),
          commandField('orientation', 'Pin side on ghost', CONNECTOR_ORIENTATIONS.filter(({value}) => value === 'auto' || localSnaps(optionPart([/connector/i, /connecter/i], 'L box'), true).some(p => p.axis.dot(connectorPinSideAxis(value)) > .99)), 'auto'),
        ],
      },
      pin: {
        title: 'Pin',
        description: 'Choose a pin and holes per insertion. Pick each set of holes, repeat for more pins, then choose Done.',
        fields: [commandField('partId', 'Pin', pinOptions(), connectorPinOneByOne()?.id), commandField('insertionEnd', 'Insert end', [{ value: 'long', label: 'Long end' }, { value: 'short', label: 'Short end' }]), commandField('holeCount', 'Holes to pass through', [1, 2, 3, 4].map(n => ({ value: String(n), label: String(n) })))],
      },
      'gear-train': {
        title: 'Gear Train',
        description: 'Choose a ratio, then click two parallel end shafts. Wider spans get intermediate gears and shafts. Mount the added shafts to your structure.',
        fields: [commandField('ratio', 'Ratio', [{ value: '1:1', label: '1:1' }, { value: '3:1', label: '3:1' }, { value: '1:3', label: '1:3' }, { value: '5:1', label: '5:1' }, { value: '1:5', label: '1:5' }])],
      },
      'name-component': {
        title: 'Name Component',
        description: `Rename ${selectedName}.`,
        fields: [{ key: 'name', label: 'Name', type: 'text', value: selectedName }],
      },
      'beam-length': {
        title: 'Change Beam Length',
        description: selectedBeamGridForLengthChange()
          ? `Replace the selected ${selectedBeamGridForLengthChange().width}× beam with a real catalog beam, keeping its pose and connections.`
          : 'Select a 1× or 2× beam, then choose the real catalog beam that should replace it.',
        fields: [commandField(
          'partId',
          selectedBeamGridForLengthChange() ? `New ${selectedBeamGridForLengthChange().width}× beam` : 'Replacement beam',
          beamLengthOptionsForSelection(),
          defaultBeamReplacementId()
        )],
      },
      'shaft-length': {
        title: 'Change Shaft Length',
        description: selectedShaftGridForLengthChange()
          ? `Replace the selected ${selectedShaftGridForLengthChange().kind} with a real catalog shaft, keeping its pose and connections.`
          : 'Select a shaft, then choose the real catalog shaft that should replace it.',
        fields: [commandField(
          'partId',
          selectedShaftGridForLengthChange() ? `New ${selectedShaftGridForLengthChange().kind}` : 'Replacement shaft',
          shaftLengthOptionsForSelection(),
          defaultShaftReplacementId()
        )],
      },
      rotate: {
        title: 'Rotate',
        description: 'Type the angle, then click the red X, green Y, or blue Z axis on the selected component.',
        fields: [{ key: 'angle', label: 'Angle in degrees', type: 'number', value: '90', step: 'any' }],
      },
      mirror: {
        title: 'Mirror',
        description: 'Choose copy or original, then hover over a part corner and click the red, green, or blue mirror axis there.',
        fields: [
          commandField('mode', 'Result', [{ value: 'copy', label: 'Make mirrored copy' }, { value: 'original', label: 'Mirror original' }]),
        ],
      },
      color: {
        title: 'Set Component Color',
        description: 'Apply a color to the selected component or group.',
        fields: [{key:'color',label:'Color',type:'color',value:'#ef402d'}],
      },
      standoff: {
        title: 'Connect with Standoff',
        description: 'Choose standoff length, then click fixed/moving hole pairs. Press Done to preview all connections.',
        fields: [commandField('partId', 'Standoff', partOptions([/standoff/i]), optionPart([/standoff/i], '2x pitch')?.id)],
      },
      'two-connector': {
        title: 'Connect with 2-Connector',
        description: 'Choose a double-ended connector, then click fixed/moving hole pairs and press Done.',
        fields: [commandField('partId', '2-ended connector', twoEndedConnectorOptions(), twoEndedConnectorOptions()[0]?.value)],
      },
      'connect-pin': {
        title: 'Connect with Pin',
        description: 'Choose the pin, then click static hole first and moving hole second.',
        fields: [commandField('partId', 'Pin', pinOptions(), connectorPinOneByOne()?.id)],
      },
      'add-connector': {
        title: 'Add to Connector',
        description: 'Click the existing connector pin/receiver first, then click the hole on the part you want to add onto it. No extra connector is created.',
        fields: [],
      },
      'gear-end': {
        title: 'Attach Gear at End',
        description: 'Choose the gear, then click a shaft end. It seats after the current assembly; no level step is needed.',
        fields: [commandField('partId', 'Gear', gearOptions(), optionPart([/gear/i], '12 tooth')?.id)],
      },
      'sprocket-end': {
        title: 'Add Sprocket at End',
        description: 'Choose a sprocket, then click a shaft end. It seats flush after the current assembly.',
        fields: [commandField('partId', 'Sprocket', partOptions([/sprocket/i]), optionPart([/sprocket/i], '8 tooth')?.id)],
      },
      'wheel-end': {
        title: 'Attach Wheel at End',
        description: 'Choose the wheel, then click a shaft end. It seats after the current assembly; no level step is needed.',
        fields: [commandField('partId', 'Wheel', wheelOptions(), optionPart([/wheel/i], 'travel')?.id), commandField('face', 'Facing', [{ value: 'front', label: 'Front faces shaft end' }, { value: 'back', label: 'Back faces shaft end' }])],
      },
      'collar-end': {
        title: 'Add Shaft Collar at End',
        description: 'Choose the shaft direction. The collar seats after the current assembly.',
        fields: [commandField('partId', 'Collar', partOptions([/collar/i]), optionPart([/collar/i])?.id)],
      },
      'spacer-end': {
        title: 'Add Spacer at End',
        description: 'Choose the shaft direction. The spacer seats after the current assembly.',
        fields: [commandField('partId', 'Spacer', partOptions([/spacer/i]), optionPart([/spacer/i])?.id)],
      },
      'shaft-between-beams': {
        title: 'Mount Shaft Between Beams',
        description: 'Choose an existing shaft from this assembly, then click two facing holes. Mounted parts move with it.',
        fields: [commandField('partId', 'Existing shaft', placed.filter(shaftGridMatch).map(item => ({ value: item.id, label: item.name })), selectedShaftForLengthChange()?.id)],
      },
    }
    const dialog = dialogs[commandId]
    if (!dialog) return null
    return {
      ...dialog,
      commandId,
      values: Object.fromEntries(dialog.fields.map(field => [field.key, field.value ?? field.options?.[0]?.value ?? ''])),
    }
  }
  const updateToolbarDialog = (key, value) => setToolbarDialog(dialog => {
    if (!dialog) return dialog
    if (dialog.commandId === 'connector' && key === 'partId') {
      const part = parts.find(p => p.id === value)
      const options = CONNECTOR_ORIENTATIONS.filter(({value:side}) => side === 'auto' || localSnaps(part,true).some(p => p.axis.dot(connectorPinSideAxis(side)) > .99))
      return { ...dialog, fields: dialog.fields.map(field => field.key === 'orientation' ? { ...field, options } : field), values: { ...dialog.values, partId:value, orientation:'auto' } }
    }
    return { ...dialog, values: { ...dialog.values, [key]:value } }
  })
  const finishToolbarDialog = () => {
    if (!toolbarDialog) return
    const { commandId, values } = toolbarDialog
    setToolbarDialog(null)
    runConfiguredToolbarCommand(commandId, values)
  }
  const runConfiguredToolbarCommand = (commandId, values) => {
    if (commandId === 'elements') {
      const element = buildElements.find(item => item.value === values.element)
      if (!element) return
      try {
        const items = elementParts(element.document, parts)
        if (placed.length) {
          // Keep the assembly intact and put it beside the current design.
          const radius = item => Math.hypot(...item.dimensions) * item.scale / 2
          const right = Math.max(...placed.map(item => item.position[0] + radius(item)))
          const left = Math.min(...items.map(item => item.position[0] - radius(item)))
          items.forEach(item => { item.position[0] += right - left + .3175 })
        }
        const created = addGeneratedParts(items, null, `${element.label} added.`)
        setAssemblyPreview(current => ({ ...current, elementGroup: created.map(item => item.id) }))
        setFocusSignal(value => value + 1)
      } catch (error) { showToolbarNotice(`Elements: ${error.message}`) }
      return
    }
    if (commandId === 'plain-beam') {
      const beam = namedPart(values.partId, [/beam/i], '1x13 beam')
      startPlaceTool('Plain beam', beam, false)
      return
    }
    if (commandId === 'motor-shaft') {
      beginConstraintTool('motor-shaft', { motor: namedPart(values.motorId, [/motor/i], 'motor'), shaft: namedPart(values.shaftId, [/shaft/i], '2x pitch motor') }, 'Motor + Shaft: click the four motor-mount holes. I will place the motor, insert the shaft, and add pins.'); return
    }
    if (commandId === 'beam-with-pins') {
      beginConstraintTool('beam-with-pins', { pin: connectorPinOneByOne() }, 'Beam with pins: click the first hole, then the second hole. Matching pins and the beam will sit against the assembly face.'); return
    }
    if (commandId === 'shaft') { const shaft = namedPart(values.partId, [/shaft/i], '2x pitch motor'); beginConstraintTool('place-on-hole', shaft, `Shaft: click the hole or shaft hole for ${shaft?.name || 'the shaft'}.`); return }
    if (commandId === 'gear') { const gear = namedPart(values.partId, [/gear/i], '12 tooth'); beginConstraintTool('place-on-shaft', gear, `Gear: click the shaft for ${gear?.name || 'the gear'}.`); return }
    if (commandId === 'wheel') { const wheel = { ...namedPart(values.partId, [/wheel/i], 'travel'), flipSocket: values.face === 'back' }; beginConstraintTool('place-on-shaft', wheel, `Wheel: click the shaft for ${wheel?.name || 'the wheel'}.`); return }
    if (commandId === 'connector') { const connector = namedPart(values.partId, [/connector/i, /connecter/i], 'L box'); beginConnectorGhostTool(connector ? { ...connector, orientationLabel: values.orientation } : null); return }
    if (commandId === 'pin') { const pin = (parts.find(part => part.id === values.partId) ?? connectorPinOneByOne()); beginConstraintTool('pin-through-holes', { pin: { ...pin, insertionEnd: values.insertionEnd }, holeCount: Number(values.holeCount) }, 'Pin: choose the entry face first, then the aligned holes behind it.'); return }
    if (commandId === 'gear-train') { beginConstraintTool('gear-train', { ratio: values.ratio }, `Gear Train ${values.ratio}: click two end shafts; intermediate gears and shafts fill wider spans.`); return }
    if (commandId === 'name-component') { renameSelected(values.name); return }
    if (commandId === 'beam-length') { replaceSelectedBeam(namedPart(values.partId, [/beam/i], 'beam')); return }
    if (commandId === 'shaft-length') { replaceSelectedShaft(namedPart(values.partId, [/shaft/i], 'shaft')); return }
    if (commandId === 'rotate') { beginRotateAxisTool(values.angle); return }
    if (commandId === 'mirror') { beginMirrorAxisTool(values.mode); return }
    if (commandId === 'color') { recolorSelected(values.color); return }
    if (commandId === 'standoff') { beginConstraintTool('standoff', namedPart(values.partId, [/standoff/i], '2x pitch'), 'Connect with Standoff: click the static hole, then the moving hole.'); return }
    if (commandId === 'two-connector') {
      const validIds = new Set(twoEndedConnectorOptions().map(option => String(option.value)))
      const connector = parts.find(part => validIds.has(String(part.id)) && String(part.id) === String(values.partId))
        ?? parts.find(part => validIds.has(String(part.id)))
      if (!connector) {
        showToolbarNotice('Connect with 2-Connector: no real double-sided connector is available in the library.', 6200)
        return
      }
      beginConstraintTool('two-connector', connector, 'Connect with 2-Connector: click the static hole, then the moving hole.')
      return
    }
    if (commandId === 'connect-pin') { beginConstraintTool('connect-pin', (parts.find(part => part.id === values.partId) ?? connectorPinOneByOne()), 'Connect with Pin: click the static hole, then the moving hole.'); return }
    if (commandId === 'add-connector') { beginConstraintTool('add-connector', { noBridgePart: true, orientationLabel: values.orientation }, 'Add to Connector: click the existing connector pin/receiver, then click the hole to add onto it.'); return }
    if (commandId === 'gear-end') { const gear = namedPart(values.partId, [/gear/i], '12 tooth'); beginConstraintTool('place-at-shaft-end', gear, 'Attach Gear at End: click the shaft end.'); return }
    if (commandId === 'sprocket-end') { beginConstraintTool('place-at-shaft-end', namedPart(values.partId, [/sprocket/i], '8 tooth'), 'Add Sprocket at End: click the shaft end.'); return }
    if (commandId === 'wheel-end') { const wheel = { ...namedPart(values.partId, [/wheel/i], 'travel'), flipSocket: values.face === 'back' }; beginConstraintTool('place-at-shaft-end', wheel, 'Attach Wheel at End: click the shaft end.'); return }
    if (commandId === 'collar-end') { beginConstraintTool('place-at-shaft-end', namedPart(values.partId, [/collar/i], ''), 'Add Shaft Collar at End: click the shaft end.'); return }
    if (commandId === 'spacer-end') { beginConstraintTool('place-at-shaft-end', namedPart(values.partId, [/spacer/i], ''), 'Add Spacer at End: click the shaft end.'); return }
    if (commandId === 'shaft-between-beams') {
      const selectedShaft = placed.find(item => item.id === values.partId)
      if (!selectedShaft || !shaftGridMatch(selectedShaft)) {
        showToolbarNotice('Mount Shaft Between Beams: select an existing shaft first, then choose this tool.', 5600)
        return
      }
      beginConstraintTool('shaft-between-beams', { shaft: selectedShaft, existingShaftId: selectedShaft.id }, 'Mount Shaft Between Beams: click the two facing holes that the existing shaft should sit between.'); return
    }
  }
  const startPlaceTool = (title, found, snapAfter = false) => {
    cancelActiveControl()
    setLevelConnection(null)
    if (!found) { showToolbarNotice(`${title}: no matching part found.`); return }
    setSelected(found)
    setSelectedIds([])
    setPrimaryId(null)
    setAttachmentMode(null)
    setAttachmentTargets([])
    setConstraintPickMode(null)
    setConstraintTargets([])
    setConstraintToolPart(null)
    setLevelPickMode(false)
    if (snapAfter) {
      setManualSnapMode(true)
      setManualSnapTargets([])
      setManualSnapRequest(null)
      setPlacing(false)
    } else {
      setManualSnapMode(false)
      setManualSnapTargets([])
      setManualSnapRequest(null)
      setPlacing(true)
    }
    showToolbarNotice(`${title}: ${found.name}. Click the workspace to place it${snapAfter ? ', then choose the target snap point.' : '.'}`)
  }
  const beginBeamFromPins = () => {
    beginConstraintTool('beam-from-pins', null, 'Beam from pins: choose two exposed pin ends at matching depths.')
  }

  const beginConstraintTool = (mode, part, message) => {
    cancelActiveControl()
    setLevelConnection(null)
    setConstraintToolPart(part ?? null)
    setPlacing(false)
    setManualSnapMode(false)
    setLevelPickMode(false)
    setConnectorGhost(null)
    setConnectorGhostPairs([])
    setConnectorGhostPendingPin(null)
    setConstraintPickMode(mode)
    setConstraintTargets([])
    setSelectedIds([])
    setPrimaryId(null)
    showToolbarNotice(message, 5600)
  }
  const clearConnectorGhostTool = () => {
    setConnectorGhost(null)
    setConnectorGhostPairs([])
    setConnectorGhostPendingPin(null)
  }
  const beginConnectorGhostTool = (connector, electronic = false) => {
    if (!connector) { showToolbarNotice('Connector: no matching connector found.'); return }
    cancelActiveControl()
    setLevelConnection(null)
    const ghostId = `connector-ghost-${newId()}`
    const view = workspaceView.current?.() ?? {}
    const ghostPosition = floatingGhostPosition(placed, connector, primaryId, .12, view)
    view.reveal?.(ghostPosition, ghostRadius(connector))
    setConstraintToolPart(connector)
    setPlacing(false)
    setManualSnapMode(false)
    setLevelPickMode(false)
    setConnectorGhost({
      id: ghostId,
      electronic,
      part: {
        ...connector,
        id: ghostId,
        position: ghostPosition,
        rotation: [0, 0, 0],
        ghost: true,
      },
    })
    setConnectorGhostPairs([])
    setConnectorGhostPendingPin(null)
    setConstraintTargets([])
    setSelectedIds([])
    setPrimaryId(null)
    setConstraintPickMode('connector-ghost')
    showToolbarNotice(`${electronic ? 'Electronics: click a mounting hole' : 'Connector: click a pin'} on the floating ${connector.name}, then click a target hole. Repeat for more pins, then press Done.`, 7200)
  }
  const candidateItemId = (candidate) => candidate?.itemId ?? candidate?.id ?? null
  const candidateWorld = (candidate) => new Vector3(...(candidate?.position ?? [0, 0, 0]))
  const candidateAlignmentWorld = (candidate) => new Vector3(...(candidate?.alignmentPosition ?? candidate?.position ?? [0, 0, 0]))
  const candidateAxis = (candidate, fallback = [0, 1, 0]) => {
    const axis = new Vector3(...(candidate?.axis ?? fallback))
    return axis.lengthSq() > 0.0001 ? axis.normalize() : new Vector3(...fallback).normalize()
  }

  const connectorPinOneByOne = () => parts.find(part => part.id === 'pins-and-standoffs-pinset-3')

  const localSnaps = (part, male = false) => connectionPoints({ ...part, position: [0, 0, 0], rotation: [0, 0, 0] }, male)
  const receiverFaces = (part, side = -1, kind = 'hole') => localSnaps(part).filter(p => p.kind === kind).map(p => ({
    position: p.position.clone().addScaledVector(p.axis, side * (p.span ?? PLATE_STEP) / 2),
    axis: p.axis.clone().multiplyScalar(-side), span: p.span,
  }))
  const targetFrame = candidate => ({ position: candidateAlignmentWorld(candidate), axis: candidateAxis(candidate) })
  const pinPoseOnHole = (pin, target) => {
    const ends = localSnaps(pin, true)
    // Insert the long end; the chosen physical shoulder rests on the picked face.
    const end = ends.sort((a, b) => (pin.insertionEnd === 'short' ? -1 : 1) * (b.position.distanceTo(b.alignmentPosition) - a.position.distanceTo(a.alignmentPosition)))[0]
    if (!end) return null
    return fitPairs([{ source: { position: end.alignmentPosition, axis: end.axis }, target: { position: candidateAlignmentWorld(target), axis: candidateAxis(target).negate() } }])
  }
  const fitBeam = (first, second, fixedBeam = null) => {
    const targets = [first, second].map(targetFrame)
    if (candidateAxis(first).dot(candidateAxis(second)) < .995) return null
    const candidates = fixedBeam ? [fixedBeam] : parts.filter(beamGridMatch).sort((a, b) => Number(beamGridMatch(a)[1]) * Number(beamGridMatch(a)[2]) - Number(beamGridMatch(b)[1]) * Number(beamGridMatch(b)[2]))
    const fit = fitBeamCandidates(candidates.map(part => ({ part, sources: receiverFaces(part) })), targets)
    return fit ? { ...fit.part, ...fit.pose } : null
  }
  const outsideAssemblyFace = target => {
    return { ...target, alignmentPosition: assemblyOutsideFace(candidateAlignmentWorld(target), candidateAxis(target), placed.flatMap(item => connectionPoints(item, false))).toArray() }
  }

  const sharedBuildPreview=(operation,tool,targets)=>{
    try{const result=runWorkspaceBuildTool({data:{placed,attachments,steps,activeStep,groups},parts,connectionPoints,operation,tool,targets,mode:constraintPickMode,newId});setAssemblyPreview(result);if(result.level)setLevelConnection(result.level);setSelectedIds([]);setPrimaryId(null);setPlacing(false);showToolbarNotice('Preview: orbit to inspect the cyan parts, then choose Place or Cancel.',8000);return true}catch(error){showToolbarNotice(error.message);return false}
  }
  const createBeamFromPins = (first,second)=>sharedBuildPreview('beam-from-pins',constraintToolPart,[first,second])

  const createBeamWithPins = (first,second)=>sharedBuildPreview('beam-with-pins',constraintToolPart,[first,second])

  const addGeneratedParts = (items, primary = null, notice = '') => {
    const created = instantiateParts(items, steps[activeStep].id, newId)
    if (!created.length) return []
    setAssemblyPreview({ additions: created, replacements: [], notice })
    setSelectedIds([])
    setPrimaryId(null)
    setPlacing(false)
    if (notice) showToolbarNotice('Preview: orbit to inspect the cyan parts, then choose Place or Cancel.', 8000)
    return created
  }
  const connectorPinSideAxis = (side) => side === '+y' ? new Vector3(0, 1, 0) : side === '-y' ? new Vector3(0, -1, 0) : side === '-x' ? new Vector3(-1, 0, 0) : side === '+x' ? new Vector3(1, 0, 0) : side === '-z' ? new Vector3(0, 0, -1) : new Vector3(0, 0, 1)
  const connectorBridgePinPair = (connector) => {
    const pins = localSnaps(connector, true)
    let best = null
    pins.forEach((first, firstIndex) => {
      pins.forEach((second, secondIndex) => {
        if (firstIndex === secondIndex) return
        const oppositeScore = -first.axis.clone().normalize().dot(second.axis.clone().normalize())
        if (oppositeScore < 0.72) return
        const span = first.alignmentLocal.distanceTo(second.alignmentLocal)
        const score = oppositeScore * 100 + span
        if (!best || score > best.score) best = { first, second, score }
      })
    })
    return best
  }
  const connectorGhostLocalPoint = (candidate) => {
    if (!connectorGhost?.part || !candidate) return null
    const ghostPart = connectorGhost.part
    const ghostPosition = new Vector3(...(ghostPart.position ?? [0, 0, 0]))
    const ghostQuaternion = new Quaternion().setFromEuler(new Euler(...(ghostPart.rotation ?? [0, 0, 0]), 'XYZ'))
    const scale = Number(ghostPart.scale) || 1
    return candidateAlignmentWorld(candidate)
      .sub(ghostPosition)
      .applyQuaternion(ghostQuaternion.clone().invert())
      .divideScalar(scale)
  }
  const connectorGhostLocalAxis = (candidate) => {
    if (!connectorGhost?.part || !candidate) return new Vector3(0, 1, 0)
    const ghostQuaternion = new Quaternion().setFromEuler(new Euler(...(connectorGhost.part.rotation ?? [0, 0, 0]), 'XYZ'))
    const axis = candidateAxis(candidate).applyQuaternion(ghostQuaternion.clone().invert())
    return axis.lengthSq() > 0.0001 ? axis.normalize() : new Vector3(0, 1, 0)
  }
  const handleConnectorGhostPick = (candidate) => {
    if (!connectorGhost || !constraintToolPart || !candidate) return
    if (!connectorGhostPendingPin) {
      if (candidate.itemId !== connectorGhost.id || (connectorGhost.electronic ? candidate.type !== 'hole' : (candidate.type !== 'pin' && candidate.type !== 'shaft'))) {
        showToolbarNotice(connectorGhost.electronic ? 'First click a mounting hole on the electronics ghost.' : 'Connector: first click a pin on the floating connector ghost.', 4200)
        return
      }
      const orientation = constraintToolPart.orientationLabel
      const localAxis = connectorGhostLocalAxis(candidate)
      if (orientation && orientation !== 'auto' && localAxis.dot(connectorPinSideAxis(orientation)) < .99) { showToolbarNotice('Connector: pick a pin on the chosen side.'); return }
      setConnectorGhostPendingPin(candidate)
      showToolbarNotice('Now click the matching hole on the robot. Repeat pairs to constrain orientation, then choose Preview fit.', 5200)
      return
    }
    if (candidate.itemId === connectorGhost.id || candidate.type !== 'hole') {
      showToolbarNotice('Connector: now click a target hole on the part you want to attach to.', 4200)
      return
    }
    if (connectorGhostPairs.some(pair => sameTarget(pair.pin, connectorGhostPendingPin) || sameTarget(pair.hole, candidate))) { showToolbarNotice('Each attachment point can be used only once.'); return }
    const pair = {
      pin: connectorGhostPendingPin,
      hole: candidate,
      pinLocal: connectorGhostLocalPoint(connectorGhostPendingPin)?.toArray() ?? connectorGhostPendingPin.alignmentLocal ?? connectorGhostPendingPin.local,
      pinAxisLocal: connectorGhostLocalAxis(connectorGhostPendingPin).toArray(),
    }
    setConnectorGhostPairs(current => [...current, pair])
    setConnectorGhostPendingPin(null)
    showToolbarNotice(`${connectorGhostPairs.length + 1} pairs matched. Choose another ghost attachment point or Preview fit.`, 5200)
  }
  const finishConnectorGhostTool = (pairs = connectorGhostPairs, reverse = false) => {
    if (!connectorGhost || !constraintToolPart) return
    if (!pairs.length) {
      showToolbarNotice('Choose at least one ghost attachment point and one robot hole before Preview fit.', 4600)
      return
    }
    if (connectorGhostPendingPin) { showToolbarNotice('Finish the pending attachment pair before Preview fit.'); return }
    const pose = fitPairs(pairs.map(pair => ({
      source: { position: vector(pair.pinLocal).multiplyScalar(Number(constraintToolPart.scale) || 1), axis: pair.pinAxisLocal },
      target: { position: candidateAlignmentWorld(reverse ? reverseReceiverMount(pair.hole) : pair.hole), axis: candidateAxis(reverse ? reverseReceiverMount(pair.hole) : pair.hole).negate() },
    })))
    if (!pose) { showToolbarNotice('These pairs cannot all align. Undo a pair and choose matching attachment points.'); return }
    addGeneratedParts([{ ...constraintToolPart, ...pose }], null, `Fitted all ${pairs.length} selected attachment pairs.`)
    setAssemblyPreview(current => current && ({ ...current, sideReversed: reverse, flipSide: () => finishConnectorGhostTool(pairs, !reverse) }))
    clearConnectorGhostTool()
    setConstraintPickMode(null)
    setConstraintTargets([])
    setConstraintToolPart(null)
  }

  const placePinOnHole = (pin, candidate) => {
    if (!pin || candidate?.type !== 'hole') { showToolbarNotice('Pin: choose an end of a round hole.'); return false }
    const pose = pinPoseOnHole(pin, candidate)
    if (!pose) { showToolbarNotice('Pin: no measured insertion end is available.'); return false }
    addGeneratedParts([{ ...pin, ...pose }], null, `Pin: seated ${pin.name} against the chosen hole face.`)
    return true
  }
  const pinThroughHolesPose = targets => {
    const pin = constraintToolPart.pin, first = targets[0]
    const axis = candidateAxis(first).negate(), origin = candidateAlignmentWorld(first)
    const ends = localSnaps(pin, true).sort((a, b) => (pin.insertionEnd === 'short' ? -1 : 1) * (b.position.distanceTo(b.alignmentPosition) - a.position.distanceTo(a.alignmentPosition)))
    const reach = ends[0]?.position.distanceTo(ends[0].alignmentPosition) ?? 0
    const valid = targets.every(target => {
      const d = candidateAlignmentWorld(target).sub(origin), depth = d.dot(axis)
      // A 1x1 prong locks inside one beam; it need not emerge from its far face.
      return Math.abs(candidateAxis(target).dot(axis)) > .995 && d.addScaledVector(axis, -depth).length() < FIT_TOLERANCE && depth >= -FIT_TOLERANCE && depth + Math.min(target.span ?? PLATE_STEP, PIN_PRONG_LENGTH) <= reach + FIT_TOLERANCE
    })
    if (!valid) { showToolbarNotice('Pin: choose coaxial holes behind the entry face and a pin long enough to pass through them.'); return false }
    return pinPoseOnHole(pin, first)
  }
  const finishPinBatch = (reverse = false) => {
    if (!connectionPairs.length || constraintTargets.length) return
    const poses = connectionPairs.map(targets => {
      const picks = reverse ? targets.map(reverseReceiverMount).reverse() : targets
      return pinThroughHolesPose(picks)
    })
    if (poses.some(pose => !pose)) return
    addGeneratedParts(poses.map(pose => ({ ...constraintToolPart.pin, ...pose })), null, `Inserted ${poses.length} pins.`)
    setAssemblyPreview(current => current && ({...current, sideReversed: reverse, flipSide: () => finishPinBatch(!reverse)}))
  }
  const placeRotatingPartOnShaft = (part,candidate,title='Part')=>sharedBuildPreview('add-at-end',part,[candidate])

  const placePartAtShaftEnd = (part, candidate, title) => placeRotatingPartOnShaft(part, candidate, title)

  const placeGearOnShaft = (gear, candidate) => placeRotatingPartOnShaft(gear, candidate, 'Gear')
  const placeWheelOnShaft = (wheel, candidate) => placeRotatingPartOnShaft(wheel, candidate, 'Wheel')
  const itemQuaternion = (item) => new Quaternion().setFromEuler(new Euler(...(item?.rotation ?? [0, 0, 0]), 'XYZ'))
  const mountedOnShaftItems = (shaftItem) => {
    if (!shaftItem) return []
    const ends = connectionPoints(shaftItem, true).filter(p => p.kind === 'shaft')
    if (ends.length < 2) return []
    const origin = ends[0].position, axis = ends[1].position.clone().sub(origin).normalize()
    const length = ends[0].position.distanceTo(ends[1].position)
    return placed.filter(item => item.id !== shaftItem.id && /gear|wheel|collar|spacer/i.test(item.name)).flatMap(item => {
      const socket = connectionPoints(item, false).find(p => p.kind === 'shaftHole')
      if (!socket || Math.abs(socket.axis.dot(axis)) < .995) return []
      const d = socket.position.clone().sub(origin), axial = d.dot(axis)
      if (d.addScaledVector(axis, -axial).length() > FIT_TOLERANCE || axial < 0 || axial > length) return []
      return [{ item, axial, socket }]
    })
  }

  const shaftBetweenFacingHolesSpan = (first, second) => {
    const start = candidateAlignmentWorld(first), end = candidateAlignmentWorld(second)
    const direction = end.clone().sub(start).normalize()
    if (candidateAxis(first).dot(direction) < .995 || candidateAxis(second).dot(direction) > -.995) return null
    return { center: start.clone().add(end).multiplyScalar(.5), direction, distance: start.distanceTo(end), start, end }
  }
  const gearTeeth = (part) => Number(part?.name?.match(/(\d+)\s*Tooth Gear/i)?.[1] ?? 0)
  const availableGearParts = () => parts
    .map(part => ({ part, teeth: gearTeeth(part) }))
    .filter(({ teeth }) => teeth > 0)
    .sort((a, b) => a.teeth - b.teeth)
  const shaftPoseOnHole = (shaft, candidate) => {
    const ends = localSnaps(shaft, true).filter(p => p.kind === 'shaft')
    const stop = SHAFT_STOP_PLANES_MM[shaft.model]
    // The usable end extends away from the stop, regardless of STL sign.
    const end = ends.sort((a, b) => b.position.distanceTo(b.alignmentPosition) - a.position.distanceTo(a.alignmentPosition))[0]
    if (!end) return null
    const anchor = stop === undefined ? end.position.clone().addScaledVector(end.axis, -(candidate.span ?? PLATE_STEP)) : end.alignmentPosition
    return fitPairs([{ source: { position: anchor, axis: end.axis }, target: { position: candidateAlignmentWorld(candidate), axis: candidateAxis(candidate).negate() } }])
  }
  const placeShaftOnHole = (shaft,candidate)=>sharedBuildPreview('shaft',shaft,[candidate])

  const createMotorShaftAssembly = targets=>sharedBuildPreview('motor-shaft',constraintToolPart,targets)

  const createGearTrain = targets=>sharedBuildPreview('gear-train',constraintToolPart,targets)

  const finishConnectionBatch = (pairs = connectionPairs, mode = constraintPickMode, tool = constraintToolPart, reverse = false) => {
    const part = tool?.part ?? tool
    const additions = [], batches = new Map(), fixedIds = new Set()
    for (const [fixed, moving] of pairs) {
      if(!placed.some(item=>item.id===candidateItemId(fixed))||!placed.some(item=>item.id===candidateItemId(moving))){showToolbarNotice('A picked part was removed. Cancel and pick the connection again.');return}
      const moveIds = expandGroups([candidateItemId(moving)]).sort()
      fixedIds.add(candidateItemId(fixed))
      const key = moveIds.join('|')
      const batch = batches.get(key) ?? { ids: moveIds, pairs: [] }
      const contact = connectionContact(fixed, moving, placed.find(item => item.id === candidateItemId(moving))?.position, reverse, placed.filter(item => item.id !== candidateItemId(fixed) && !moveIds.includes(item.id)).flatMap(item => connectionPoints(item, false)))
      const axis = contact.axis
      let targetPosition = contact.position
      if (!['snap-batch', 'add-connector'].includes(mode)) {
        const ends = localSnaps(part, true), first = ends[0]
        const second = first && ends.find(end => end.axis.dot(first.axis) < -.995)
        if (!second) { showToolbarNotice('Choose a connector with opposite insertion ends.'); return }
        const pose = fitPairs([{ source: { position: first.alignmentPosition, axis: first.axis }, target: { position: targetPosition, axis: axis.clone().negate() } }])
        if (!pose) return
        additions.push(...instantiateParts([{ ...part, ...pose }], steps[activeStep].id, newId))
        targetPosition = pointInPose(second.alignmentPosition, pose)
      }
      batch.pairs.push({ ...connectionPair(moving, targetPosition, axis.negate(), reverse && ['pin', 'shaft'].includes(fixed.type)), targetId: candidateItemId(fixed) })
      batches.set(key, batch)
    }
    const replacements = fitConnectionBatch(placed, [...batches.values()], fixedIds)
    if (!replacements) { showToolbarNotice('The pairs conflict: fixed assemblies must stay fixed, and all holes on a moving assembly must fit together. Undo a pair to correct it.'); return }
    setAssemblyPreview({ additions, replacements, notice: `Connected ${pairs.length} pairs.`, connectionBatch: { pairs, mode, tool, reverse } })
    setConnectionPairs([]); setConstraintTargets([]); setConstraintPickMode(null); setConstraintToolPart(null)
    setSelectedIds([]); setPrimaryId(null); setLevelConnection(null); setToolbarNotice('')
  }
  const createShaftBetweenBeams = targets=>sharedBuildPreview('shaft-between-beams',constraintToolPart,targets)

  const sameTarget = (a, b) => candidateItemId(a) === candidateItemId(b) && candidateWorld(a).distanceTo(candidateWorld(b)) < .001
  const handleConstraintPick = (candidate) => {
    if (!constraintPickMode || !candidate || assemblyPreview) return
    if (constraintPickMode === 'align-hole') {
      if(!['hole','shaftHole'].includes(candidate.type))return
      const item=placed.find(p=>p.id===candidateItemId(candidate));if(!item)return
      const anchor=holeAnchor(item,candidateWorld(candidate).toArray())
      const units=holeAlignmentUnits(placed,groups,[anchor])
      const ids=new Set(units[0]?.ids||[item.id])
      setConstraintTargets(current=>{
        const index=current.findIndex(p=>ids.has(p.itemId))
        return index<0?[...current,anchor]:current.map((p,i)=>i===index?anchor:p)
      })
      return
    }
    if (constraintPickMode === 'add-at-level') {
      if (!constraintTargets.length) { if(['shaft','pin'].includes(candidate.type))setConstraintTargets([candidate]); return }
      if(!['hole','shaftHole'].includes(candidate.type))return
      const shaft=placed.find(p=>p.id===candidateItemId(constraintTargets[0]))
      const movingIds=expandGroups([candidateItemId(candidate)])
      if(!shaft||movingIds.includes(shaft.id)){showToolbarNotice('Choose a hole outside the shaft or pin’s group.');return}
      const ends=connectionPoints(shaft,true).filter(p=>p.kind===constraintTargets[0].type)
      const end=ends.sort((a,b)=>a.position.distanceTo(candidateWorld(constraintTargets[0]))-b.position.distanceTo(candidateWorld(constraintTargets[0])))[0]
      if(!end)return
      const depth=candidate.span??PLATE_STEP
      const length=end.kind==='shaft'&&SHAFT_STOP_PLANES_MM[shaft.model]===undefined&&ends.length>1 ? ends[0].position.distanceTo(ends[1].position) : end.position.distanceTo(end.alignmentPosition)
      const range=mountedLevelRange(end,length,depth,0,placed.filter(p=>p.id!==shaft.id&&!movingIds.includes(p.id)).flatMap(p=>connectionPoints(p,false)))
      if(!range||!levelStops(range.minDistance,range.maxDistance,PLATE_STEP,range.validRanges).length){showToolbarNotice('This hole is too deep for the shaft or pin, or its available levels are occupied.');return}
      setAddAtLevel({hole:candidate,movingIds})
      setLevelConnection({movingId:candidateItemId(candidate),movingIds,targetId:shaft.id,axis:end.axis.toArray(),entry:end.position.toArray(),contact:end.position.toArray(),levelDistance:0,step:PLATE_STEP,...range})
      setConstraintPickMode(null);setConstraintTargets([]);setLevelPickMode(true);setToolbarNotice('')
      return
    }
    if (constraintPickMode === 'connector-ghost') {
      handleConnectorGhostPick(candidate)
      return
    }
    if (batchConnectionMode) {
      if (!constraintTargets.length) { setConstraintTargets([candidate]); return }
      const first = constraintTargets[0]
      if(constraintPickMode==='snap-batch'&&!snapTypesMatch(first.type,candidate.type)){showToolbarNotice('Choose a matching hole, pin, or shaft.');return}
      if (expandGroups([candidateItemId(candidate)]).includes(candidateItemId(first))) { showToolbarNotice('Choose the moving mate outside the fixed assembly.'); return }
      if (connectionPairs.some(pair => pair.some(target => sameTarget(target, first) || sameTarget(target, candidate)))) { showToolbarNotice('That hole or end is already used in this batch.'); return }
      setConnectionPairs(current => [...current, [first, candidate]])
      setConstraintTargets([])
      showToolbarNotice('Pair added. Choose another fixed/moving pair, or Done to preview.')
      return
    }
    if (constraintTargets.some(target => sameTarget(target, candidate))) { showToolbarNotice('Choose a different hole or end.'); return }
    const next = [...constraintTargets, candidate]
    setConstraintTargets(next)
    const targetCounts = {
      'pin-through-holes': constraintToolPart?.holeCount ?? 1,
      'beam-from-pins': 2,
      'beam-with-pins': 2,
      'motor-shaft': 4,
      'gear-train': 2,
      'standoff': 2,
      'two-connector': 2,
      'connect-pin': 2,
      'add-connector': 2,
      'shaft-between-beams': 2,
      'place-on-hole': 1,
      'place-on-shaft': 1,
      'place-at-shaft-end': 1,
    }
    const needed = targetCounts[constraintPickMode] ?? 1
    if (next.length < needed) {
      const noun = constraintPickMode === 'beam-from-pins'
        ? 'pin end'
        : constraintPickMode === 'gear-train' || constraintPickMode === 'place-on-shaft' || constraintPickMode === 'place-at-shaft-end'
          ? 'shaft'
          : 'hole'
      showToolbarNotice(`${constraintPickMode.replaceAll('-', ' ')}: now click ${needed - next.length === 1 ? 'the last' : `another`} ${noun}.`, 4200)
      return
    }
    if (constraintPickMode === "pin-through-holes") {
      if (connectionPairs.some(picks => picks.some(pick => next.some(target => sameTarget(pick, target))))) {
        showToolbarNotice("A selected hole is already used in this batch."); setConstraintTargets([]); return
      }
      if (!pinThroughHolesPose(next)) { setConstraintTargets([]); return }
      setConnectionPairs(current => [...current, next]); setConstraintTargets([])
      showToolbarNotice("Pin queued. Pick more holes, or choose Done to preview all pins.")
      return
    }
    const build = targets => {
    let succeeded
    if (constraintPickMode === 'beam-with-pins') succeeded = createBeamWithPins(targets[0], targets[1])
    else if (constraintPickMode === 'beam-from-pins') succeeded = createBeamFromPins(targets[0], targets[1])
    else if (constraintPickMode === 'motor-shaft') succeeded = createMotorShaftAssembly(targets)
    else if (constraintPickMode === 'gear-train') succeeded = createGearTrain(targets)
    else if (constraintPickMode === 'shaft-between-beams') succeeded = createShaftBetweenBeams(targets)
    else if (constraintPickMode === 'place-on-hole') {
      if (/shaft/i.test(constraintToolPart?.name ?? '') && !/collar|spacer/i.test(constraintToolPart?.name ?? '')) succeeded = placeShaftOnHole(constraintToolPart, targets[0])
      else if (/pin/i.test(constraintToolPart?.name ?? '')) succeeded = placePinOnHole(constraintToolPart, targets[0])
      else { showToolbarNotice('Choose a pin or shaft with a measured insertion end.'); succeeded = false }
    }
    else if (constraintPickMode === 'place-on-shaft') {
      if (/gear/i.test(constraintToolPart?.name ?? '')) succeeded = placeGearOnShaft(constraintToolPart, targets[0])
      else if (/wheel/i.test(constraintToolPart?.name ?? '')) succeeded = placeWheelOnShaft(constraintToolPart, targets[0])
      else succeeded = placeRotatingPartOnShaft(constraintToolPart, targets[0], constraintToolPart?.name ?? 'Part')
    }
    else if (constraintPickMode === 'place-at-shaft-end') succeeded = placePartAtShaftEnd(constraintToolPart, targets[0], `Attach ${constraintToolPart?.name ?? 'part'} at End`)
      return succeeded
    }
    const supportsSide = ['pin-through-holes', 'beam-with-pins', 'motor-shaft', 'place-on-hole'].includes(constraintPickMode)
    const rebuild = reverse => {
      const targets = reverse ? next.map(reverseReceiverMount) : next
      if (reverse && constraintPickMode === 'pin-through-holes') targets.reverse()
      const succeeded = build(targets)
      if (succeeded !== false && supportsSide) setAssemblyPreview(current => current && ({ ...current, sideReversed: reverse, flipSide: () => rebuild(!reverse) }))
      return succeeded
    }
    const succeeded = rebuild(false)
    if (succeeded === false) { setConstraintTargets(['beam-from-pins', 'beam-with-pins'].includes(constraintPickMode) ? next.slice(0, 1) : []); return }
    setConstraintPickMode(null)
    setConstraintTargets([])
    setConstraintToolPart(null)
  }
  const rotateSelected = (axis, angle = Math.PI / 36) => {
    const source = placed.find(item => item.id === primaryId)
    if (!source) return
    transformSelected(source.id, source.rotation.map((value, index) => index === axis ? value + angle : value))
  }
  const rotateSelectedByPickedAxis = (axis) => {
    const source = placed.find(item => item.id === primaryId)
    const degrees = Number(rotatePickAngle)
    if (!source || !Number.isFinite(degrees)) return
    const axisVector = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)][axis]
    const current = new Quaternion().setFromEuler(new Euler(...source.rotation, 'XYZ'))
    const next = new Euler().setFromQuaternion(current.multiply(new Quaternion().setFromAxisAngle(axisVector, degrees * Math.PI / 180)), 'XYZ')
    transformSelected(source.id, [next.x, next.y, next.z])
    setRotatePickAngle(null)
    showToolbarNotice(`Rotated ${degrees}° around ${['red X', 'green Y', 'blue Z'][axis]}.`, 2600)
  }
  const beginRotateAxisTool = (degrees = 90) => {
    if (!selectedIds.length || manualSnapMode) { explainFutureCommand('rotate'); return }
    const angle = Number(degrees)
    if (!Number.isFinite(angle)) { showToolbarNotice('Rotate: type a real angle first.'); return }
    setManualSnapMode(false)
    setLevelPickMode(false)
    setConstraintPickMode(null)
    setConstraintTargets([])
    setConstraintToolPart(null)
    setToolbarDialog(null)
    setPlacing(false)
    setRotatePickAngle(angle)
    showToolbarNotice('Rotate: click the red X, green Y, or blue Z axis on the selected object.', 5600)
  }
  const duplicateSelected = () => {
    const copiedIds = new Set(effectiveSelectedIds)
    const idMap = new Map(placed.filter(item => copiedIds.has(item.id)).map(item => [item.id, newId()]))
    if (!idMap.size) return
    const offset = .3175
    const copiedParts = placed.filter(item => copiedIds.has(item.id)).map(item => ({ ...item, id: idMap.get(item.id), stepId: steps[activeStep].id, position: [item.position[0] + offset, item.position[1], item.position[2] + offset] }))
    const copiedAttachments = attachments.filter(item => copiedIds.has(item.firstId) && copiedIds.has(item.secondId)).map(item => ({ ...item, id: newId(), firstId: idMap.get(item.firstId), secondId: idMap.get(item.secondId) }))
    setPlaced(current => [...current, ...copiedParts])
    setAttachments(current => [...current, ...copiedAttachments])
    setGroups(current => [...current, ...remapGroups(groups, idMap)])
    const ids = copiedParts.map(item => item.id)
    setSelectedIds(ids); setPrimaryId(ids[ids.length - 1] ?? null); setSelectedAttachmentId(null); setPlacing(false)
  }
  const mirrorSelected = () => {
    if (!effectiveSelectedIds.length) return
    const center = selectionCenter(placed.filter(item => effectiveSelectedIds.includes(item.id)))
    updateSelected(item => ({ position: [center.x - (item.position[0] - center.x), item.position[1], item.position[2]], rotation: [item.rotation[0], -item.rotation[1], -item.rotation[2]] }))
  }
  const beginMirrorAxisTool = (mode = 'copy') => {
    if (!effectiveSelectedIds.length || manualSnapMode) { explainFutureCommand('mirror'); return }
    setManualSnapMode(false)
    setLevelPickMode(false)
    setConstraintPickMode(null)
    setConstraintTargets([])
    setConstraintToolPart(null)
    setToolbarDialog(null)
    setPlacing(false)
    setRotatePickAngle(null)
    setMirrorPickMode({ mode })
    showToolbarNotice('Mirror: click a corner to lock it, then click its red X, green Y, or blue Z axis.', 5600)
  }
  const mirrorSelectionAtAxis = ({ origin, axis, localAxis, label }) => {
    if (!mirrorPickMode || !effectiveSelectedIds.length) return
    const sourceItems = placed.filter(item => effectiveSelectedIds.includes(item.id))
    const mirroredPoses = mirrorAssemblyPoses(sourceItems, groups, origin, axis, localAxis)
    if (mirrorPickMode.mode.startsWith('copy')) {
      const idMap = new Map(sourceItems.map(item => [item.id, newId()]))
      const copiedParts = sourceItems.map(item => ({
        ...item,
        id: idMap.get(item.id),
        stepId: steps[activeStep].id,
        ...mirroredPoses.get(item.id),
      }))
      const copiedAttachments = attachments
        .filter(item => idMap.has(item.firstId) && idMap.has(item.secondId))
        .map(item => ({ ...item, id: newId(), firstId: idMap.get(item.firstId), secondId: idMap.get(item.secondId) }))
      setPlaced(current => [...current, ...copiedParts])
      setAttachments(current => [...current, ...copiedAttachments])
      setGroups(current => [...current, ...remapGroups(groups, idMap)])
      const ids = copiedParts.map(item => item.id)
      setSelectedIds(ids); setPrimaryId(ids[ids.length - 1] ?? null)
    } else {
      updateSelected(item => mirroredPoses.get(item.id) ?? {})
    }
    setMirrorPickMode(null)
    showToolbarNotice(`Mirror: ${mirrorPickMode.mode.startsWith('copy') ? 'created a mirrored copy' : 'mirrored the selection'} at ${label}.`, 5200)
  }
  const recolorSelected = (requestedColor = '') => {
    const colors = ['#ef402d', '#1f5eea', '#111827', '#ffcf24', '#f8f7f2']
    const named = { red: '#ef402d', blue: '#1f5eea', black: '#111827', yellow: '#ffcf24', white: '#f8f7f2', gray: '#777777', grey: '#777777' }
    const chosen = named[requestedColor.toLowerCase()] ?? requestedColor
    const valid = /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(chosen)
    updateSelected(item => ({ colorOverride: true, color: valid ? chosen : colors[(colors.indexOf(String(item.color).toLowerCase()) + 1 || 1) % colors.length] }))
  }
  const renameSelected = (requestedName = '') => {
    const source = placed.find(item => item.id === primaryId || effectiveSelectedIds.includes(item.id))
    if (!source) return
    const nextName = requestedName || window.prompt('Component name', source.name)
    if (!nextName?.trim()) return
    updateSelected(() => ({ name: nextName.trim() }))
  }
  const replaceSelectedPart = (replacement, kind = 'part') => {
    const source = placed.find(item => effectiveSelectedIds.includes(item.id))
    if (!source) { explainFutureCommand(kind === 'beam' ? 'beam-length' : 'shaft-length'); return }
    if (!replacement) { showToolbarNotice(`Change ${kind} length: no matching replacement found.`); return }
    updateSelected(item => ({ ...replacement, id: item.id, stepId: item.stepId, position: item.position, rotation: item.rotation, color: item.color ?? replacement.color }))
    showToolbarNotice(`Changed ${source.name} to ${replacement.name}.`, 4200)
  }
  const replaceLength = (replacement, kind) => {
    const match = kind === 'beam' ? beamGridMatch : shaftGridMatch
    const originals = placed.filter(item => effectiveSelectedIds.includes(item.id) && match(item))
    if (!originals.length || !replacement || !match(replacement)) { showToolbarNotice(`Select a catalog ${kind} and a matching replacement first.`); return }
    const replacements = new Map()
    for (const item of originals) {
      const oldPoints = localSnaps(item, kind === 'shaft')
      const newPoints = localSnaps(replacement, kind === 'shaft')
      const usableEnd = points => points.slice().sort((a, b) => b.position.distanceTo(b.alignmentPosition) - a.position.distanceTo(a.alignmentPosition))[0]
      const anchor = points => kind === 'beam'
        ? points.slice().sort((a, b) => a.position.x - b.position.x || a.position.z - b.position.z)[0]?.position
        : usableEnd(points)?.alignmentPosition
      const oldAnchor = anchor(oldPoints), newAnchor = anchor(newPoints)
      if (!oldAnchor || !newAnchor) { showToolbarNotice('Replacement has no matching mounting reference.'); return }
      const pose = reanchorPose(item, oldAnchor, newAnchor, kind === 'shaft' ? usableEnd(oldPoints).axis : null, kind === 'shaft' ? usableEnd(newPoints).axis : null)
      let next = { ...item, ...replacement, ...pose, id: item.id, catalogId: replacement.id, stepId: item.stepId, color: item.color, groupId: item.groupId }
      if (kind === 'beam') {
        const occupied = connectionPoints(item, false).filter(hole => placed.some(other => other.id !== item.id && connectionPoints(other, true).some(pin => {
          const d = pin.position.clone().sub(hole.position)
          const axial = d.dot(hole.axis)
          return Math.abs(pin.axis.dot(hole.axis)) > .995 && d.addScaledVector(hole.axis, -axial).length() < FIT_TOLERANCE && Math.abs(axial) <= (hole.span ?? PLATE_STEP) / 2 + PIN_PRONG_LENGTH
        })))
        if (occupied.length) {
          const fits = newPoints.map(point => {
            const fitted = reanchorPose(item, occupied[0].local, point.local)
            const candidate = { ...next, ...fitted }
            const holes = connectionPoints(candidate, false)
            return occupied.every(old => holes.some(hole => hole.position.distanceTo(old.position) < FIT_TOLERANCE)) ? candidate : null
          }).filter(Boolean)
          if (!fits.length) { showToolbarNotice('That replacement cannot preserve all occupied holes. Choose a longer beam.'); return }
          next = fits.sort((a,b) => vector(a.position).distanceTo(vector(item.position)) - vector(b.position).distanceTo(vector(item.position)))[0]
        }
      } else {
        const ends = connectionPoints(next, true)
        const start = ends[0]?.position, end = ends[1]?.position
        if (!start || !end) return
        const axis = end.clone().sub(start).normalize(), length = end.distanceTo(start)
        const oldEnds = connectionPoints(item, true)
        const oldStart = oldEnds[0].position, oldEnd = oldEnds[1].position
        const oldAxis = oldEnd.clone().sub(oldStart).normalize(), oldLength = oldStart.distanceTo(oldEnd)
        const stranded = placed.some(other => other.id !== item.id && connectionPoints(other, false).some(hole => {
          const oldDelta = hole.position.clone().sub(oldStart), oldAxial = oldDelta.dot(oldAxis)
          const radial = oldDelta.addScaledVector(oldAxis, -oldAxial).length()
          if (radial > FIT_TOLERANCE || oldAxial < 0 || oldAxial > oldLength || Math.abs(hole.axis.dot(oldAxis)) < .995) return false
          const distance = hole.position.clone().sub(start).dot(axis), half = (hole.span ?? PLATE_STEP) / 2
          return distance - half < -FIT_TOLERANCE || distance + half > length + FIT_TOLERANCE
        }))
        if (stranded) { showToolbarNotice('That shaft is too short to keep the mounted parts engaged. Choose a longer shaft.'); return }
      }
      replacements.set(item.id, next)
    }
    setAssemblyPreview({ additions: [], replacements: [...replacements.values()], notice: `Replaced the selected ${kind}, preserving occupied mounting points.` })
    setSelectedIds([]); setPrimaryId(null)
    setLevelConnection(null)
    showToolbarNotice(`Replaced ${replacements.size} ${kind}${replacements.size === 1 ? '' : 's'} with ${replacement.name}, preserving mounting references.`)
  }
  const replaceSelectedBeam = replacement => replaceLength(replacement, 'beam')
  const replaceSelectedShaft = replacement => replaceLength(replacement, 'shaft')
  const nudgeSelected = (axis, amount) => updateSelected(item => ({ position: item.position.map((value, index) => index === axis ? value + amount : value) }))
  const dropSelectedToGrid = () => {
    if (hasActiveControl) return
    const ids = new Set(expandGroups(selectedIds))
    const dropped = dropAssemblyToPlane(placed.filter(item => ids.has(item.id)), workspaceView.current?.()?.bounds ?? {})
    if (!dropped) { showToolbarNotice("Wait for the selected models to finish loading before dropping."); return }
    const replacements = new Map(dropped.map(item => [item.id, item]))
    setPlaced(current => current.map(item => replacements.get(item.id) ?? item))
    setLevelConnection(null)
  }
  const deleteSelected = () => {
    setLevelConnection(null)
    if (selectedAttachmentId) { setAttachments(current => current.filter(item => item.id !== selectedAttachmentId)); setSelectedAttachmentId(null); return }
    setSimulator(current=>({...current,devices:Object.fromEntries(Object.entries(current.devices||{}).filter(([id,setting])=>!effectiveSelectedIds.includes(id)&&!effectiveSelectedIds.includes(setting.brainId)))}))
    setPlaced(current => current.filter(item => !effectiveSelectedIds.includes(item.id))); setAttachments(current => current.filter(item => !effectiveSelectedIds.includes(item.firstId) && !effectiveSelectedIds.includes(item.secondId))); setGroups(current => current.filter(group => !group.some(id => effectiveSelectedIds.includes(id)))); setSelectedIds([]); setPrimaryId(null)
  }
  const toggleGroup = () => {
    if (selectedIds.length < 2) return
    const alreadyGrouped = groups.some(group => selectedIds.every(id => group.includes(id)))
    const members = expandGroups(selectedIds)
    setGroups(current => alreadyGrouped
      ? current.flatMap(group => selectedIds.some(id => group.includes(id)) ? group.filter(id => !selectedIds.includes(id)).map(id => [id]) : [group]).filter(group => group.length > 1)
      : [...current.filter(group => !group.some(id => members.includes(id))), members])
    setSelectedIds(members)
  }
  const adjustLevel = (direction) => {
    if (!levelConnection) return
    const axis = new Vector3(...levelConnection.axis).normalize()
    const step = levelConnection.step ?? PLATE_STEP
    const currentDistance = levelConnection.levelDistance ?? 0
    const stops = levelStops(levelConnection.minDistance, levelConnection.maxDistance, step, levelConnection.validRanges)
    const requested = direction > 0 ? stops.find(value => value > currentDistance + .00001) : stops.findLast(value => value < currentDistance - .00001)
    if (requested === undefined) { showToolbarNotice('Level: no further valid position on this connection.'); return }
    const delta = axis.clone().multiplyScalar(requested - currentDistance)
    setPlaced(current => current.map(item => (levelConnection.movingIds ?? [levelConnection.movingId]).includes(item.id) ? { ...item, position: new Vector3(...item.position).add(delta).toArray() } : item))
    setLevelConnection(current => {
      if (!current) return current
      const levelDistance = requested
      const contact = current.contact ? new Vector3(...current.contact).add(delta).toArray() : current.contact
      return { ...current, level: Math.round(levelDistance / step), levelDistance, contact, step }
    })
  }
  const finishLevelPick = (connection) => {
    if(addAtLevel&&connection){
      const pair=connectionPair(addAtLevel.hole,new Vector3(...connection.contact),new Vector3(...connection.axis))
      const replacements=fitConnectionBatch(placed,[{ids:addAtLevel.movingIds,pairs:[pair]}],new Set([connection.targetId]))
      if(!replacements){showToolbarNotice('The selected hole could not be aligned to this shaft. Choose another level or cancel.');return}
      setPlaced(current=>commitAssemblyPreview(current,{additions:[],replacements}))
      setSelectedIds(addAtLevel.movingIds);setPrimaryId(connection.movingId);setAddAtLevel(null)
    }
    if (connection) setLevelConnection(connection)
    setLevelPickMode(false)
  }
  const beginLevelPick = () => {
    if (!levelConnection) { showToolbarNotice('Level needs two aligned snapped/nearby parts first.'); return }
    setManualSnapMode(false)
    setLevelPickMode(true)
    showToolbarNotice('Level: choose a highlighted position. End and seated limits are included.', 4200)
  }
  const selectPart = (id, additive = false, clickPoint = null, snapType = null) => {
    if (assemblyPreview || constraintPickMode || levelPickMode) return
    if (!manualSnapMode) setLevelConnection(null)
    if (!id) { setSelectedIds([]); setPrimaryId(null); return }
    if (manualSnapMode) {
      if (manualSnapTargets.some(target => target.id === id) || !clickPoint) return
      if (manualSnapTargets.length && manualSnapTargets[0].type === snapType) return
      const next = [...manualSnapTargets, { id, point: clickPoint, type: snapType }]
      setManualSnapTargets(next)
      if (next.length === 2) setManualSnapRequest({ firstId: next[0].id, firstPoint: next[0].point, firstType: next[0].type, secondId: next[1].id, secondPoint: next[1].point, secondType: next[1].type, token: newId() })
      return
    }
    if (attachmentMode) {
      const target = placed.find(item => item.id === id)
      if (!target || (attachmentMode === 'chain' && !/sprocket/i.test(target.name)) || attachmentTargets.some(target => target.id === id)) return
      const nextTargets = [...attachmentTargets, { id, anchor: rubberAnchor(target, clickPoint || target.position) }]
      setSelectedIds([id]); setPrimaryId(id)
      setAttachmentTargets(nextTargets)
      if (nextTargets.length === 2) {
        const id = newId()
        setAttachments(current => [...current, { id, type: attachmentMode, firstId: nextTargets[0].id, secondId: nextTargets[1].id, ...(attachmentMode === 'rubber' ? { firstAnchor: nextTargets[0].anchor, secondAnchor: nextTargets[1].anchor } : {}), stepId: steps[activeStep].id }])
        setAttachmentMode(null); setAttachmentTargets([]); setSelectedIds([]); setPrimaryId(null); setPlacing(false)
        setSelectedAttachmentId(id)
        showToolbarNotice(attachmentMode === 'chain' ? 'Chain attached to both sprockets.' : 'Rubber band attached.')
      }
      return
    }
    setSelectedAttachmentId(null)
    const additiveSelection = additive || shiftPressed.current
    setSelectedIds(current => {
      const clickedGroup = groupFor(id)
      const next = additiveSelection ? (current.includes(id) ? current.filter(item => !clickedGroup.includes(item)) : [...new Set([...current, ...clickedGroup])]) : clickedGroup
      setPrimaryId(next.includes(id) ? id : (next[next.length - 1] ?? null))
      return next
    })
  }
  const selectionCenter = (items) => items.reduce((sum, item) => sum.add(new Vector3(...item.position)), new Vector3()).multiplyScalar(1 / items.length)
  const transformSelected = (id, rotation) => setPlaced(current => {
    const source = current.find(item => item.id === id)
    const transformIds = expandGroups(selectedIds.includes(id) ? selectedIds : [id])
    const group = current.filter(item => transformIds.includes(item.id))
    if (!source || !group.length) return current
    const oldQuaternion = new Quaternion().setFromEuler(new Euler(...source.rotation, 'XYZ'))
    const newQuaternion = new Quaternion().setFromEuler(new Euler(...rotation, 'XYZ'))
    const delta = newQuaternion.clone().multiply(oldQuaternion.invert())
    const center = selectionCenter(group)
    return current.map(item => {
      if (!transformIds.includes(item.id)) return item
      const position = new Vector3(...item.position).sub(center).applyQuaternion(delta).add(center).toArray()
      const quaternion = delta.clone().multiply(new Quaternion().setFromEuler(new Euler(...item.rotation, 'XYZ')))
      const euler = new Euler().setFromQuaternion(quaternion, 'XYZ')
      return { ...item, position, rotation: [euler.x, euler.y, euler.z] }
    })
  })
  const movePart = (id, position, rotation = null, options = {}) => setPlaced(current => {
    const source = current.find(item => item.id === id)
    if (!source) return current
    // In snap mode, the target remains stationary, but if the moving connector
    // is grouped to a beam, that whole grouped assembly must move together.
    const activeSelection = options.single ? [id] : (selectedIds.includes(id) ? selectedIds : [id])
    const moveIds = options.exactIds ?? (options.exact ? [id] : manualSnapMode ? expandGroups([id]) : expandGroups(activeSelection))
    const delta = new Vector3(...position).sub(new Vector3(...source.position))
    const rotationDelta = rotation
      ? new Quaternion().setFromEuler(new Euler(...rotation, 'XYZ')).multiply(new Quaternion().setFromEuler(new Euler(...source.rotation, 'XYZ')).invert())
      : null
    const destination = new Vector3(...position)
    return current.map(item => {
      if (!moveIds.includes(item.id)) return item
      const translated = new Vector3(...item.position).add(delta)
      if (!rotationDelta) return { ...item, position: translated.toArray() }
      const rotatedPosition = translated.sub(destination).applyQuaternion(rotationDelta).add(destination).toArray()
      const quaternion = rotationDelta.clone().multiply(new Quaternion().setFromEuler(new Euler(...item.rotation, 'XYZ')))
      const euler = new Euler().setFromQuaternion(quaternion, 'XYZ')
      return { ...item, position: rotatedPosition, rotation: [euler.x, euler.y, euler.z] }
    })
  })
  const toggleFavorite = (id) => setFavorites(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id])
  const addStep = () => { setSteps(current => [...current, { id: newId(), name: `Build step ${current.length + 1}` }]); setActiveStep(steps.length) }
  const selectStepParts = (stepId) => {
    const index = steps.findIndex(step => step.id === stepId)
    if (index < 0) return
    cancelActiveControl()
    const ids = placed.filter(item => item.stepId === stepId).map(item => item.id)
    setActiveStep(index)
    setSelectedIds(ids)
    setPrimaryId(ids[ids.length - 1] ?? null)
    setSelectedAttachmentId(null)
  }
  const deleteStep = stepId => {
    if (hasActiveControl) return
    const sourceSteps = editingStepId && stepNameDraft.trim()
      ? steps.map(step => step.id === editingStepId ? { ...step, name: stepNameDraft.trim() } : step) : steps
    const next = removeBuildStep({ steps: sourceSteps, placed, attachments, activeStep }, stepId)
    if (!next) return
    const previousName = sourceSteps[sourceSteps.findIndex(step => step.id === stepId) - 1].name
    setPlaced(next.placed); setAttachments(next.attachments); setSteps(next.steps); setActiveStep(next.activeStep)
    setEditingStepId(null)
    showToolbarNotice(`Step deleted. Its work moved to ${previousName}. Undo restores the step.`)
  }
  const beginStepRename = (step) => { setEditingStepId(step.id); setStepNameDraft(step.name) }
  const finishStepRename = () => {
    const name = stepNameDraft.trim()
    if (name) setSteps(current => current.map(step => step.id === editingStepId ? { ...step, name } : step))
    setEditingStepId(null)
  }
  const explainFutureCommand = (commandId) => {
    const command = toolbarSections.flatMap(section => section.commands).find(item => item.id === commandId)
    if (!command) return
    setToolbarNotice(`${command.name} needs: ${command.inputs}`)
    window.clearTimeout(toolbarNoticeTimer.current)
    toolbarNoticeTimer.current = window.setTimeout(() => setToolbarNotice(''), 2400)
  }
  const finishHoleAlignment = () => {
    const units=holeAlignmentUnits(placed,groups,constraintTargets)
    if(units.length<2){showToolbarNotice('Choose holes on at least two separate parts or groups.');return}
    setAlignHoleAnchors(constraintTargets);setAlignReference(constraintTargets[0].itemId)
    setSelectedIds(units.flatMap(u=>u.ids));setPrimaryId(constraintTargets[0].itemId)
    setConstraintPickMode(null);setConstraintTargets([]);setAlignActive(true);setToolbarNotice('')
  }
  const applyHoleAlignment = (units,axis) => {
    if(!alignActive||!alignHoleAnchors.length||reviewExercise)return
    setPlaced(current=>alignHoleParts(current,holeAlignmentUnits(current,groups,alignHoleAnchors),axis,alignReference));setLevelConnection(null)
  }
  const beginAlign = () => {
    if(reviewExercise)return
    const ids=[...effectiveSelectedIds]
    const units=alignmentUnits(placed,groups,ids,workspaceView.current?.()?.bounds??{})
    if(units.length<2){showToolbarNotice('Select at least two separate parts or groups, and wait for their models to load.');return}
    cancelActiveControl();setSelectedIds(ids);setPrimaryId(ids[0]);setAlignReference(null);setAlignActive(true)
  }
  const applyAlignment=(units,axis,fraction)=>{
    if(!alignActive||reviewExercise)return
    setPlaced(current=>alignParts(current,units,axis,fraction,alignReference))
    setLevelConnection(null)
  }
  const runToolbarCommand = (commandId) => {
    if(commandId==='hide'){const ids=[...effectiveSelectedIds];cancelActiveControl();setHiddenIds(current=>[...new Set([...current,...ids])]);setSelectedIds([]);setPrimaryId(null);return}
    if(commandId==='show-all'){setHiddenIds([]);return}
    if(commandId==='add-at-level'){beginConstraintTool('add-at-level',null,'Add at level: choose the shaft or pin, then the hole on the part to move.');return}
    if(commandId==='align-hole'){cancelActiveControl();beginConstraintTool('align-hole',null,'Align hole: pick one hole per part or group, then choose Align. The first hole stays fixed.');return}
    if(commandId==='align'){beginAlign();return}
    if(alignActive){setAlignActive(false);setAlignReference(null);setAlignHoleAnchors([])}
    if (['drag-select','measure'].includes(commandId)) {
      cancelActiveControl()
      setInspectionMode(commandId)
      showToolbarNotice(commandId === 'measure' ? 'Measure: click two highlighted hole or pin points. Drag to orbit; scroll to zoom. Hole count includes both ends. Click again to restart. Escape exits.' : 'Drag around parts to select them. Hold Shift to add to your selection. Escape cancels.', 8000)
      return
    }
    if (commandId === 'insert-fgf') {
      triggerFGFImport(); return
    }
    if (commandId === 'beam-from-pins') {
      beginBeamFromPins(); return
    }
    if (commandId === 'duplicate') { selectedIds.length && !manualSnapMode ? duplicateSelected() : explainFutureCommand(commandId); return }
    if (commandId === 'group') { selectedIds.length >= 2 && !manualSnapMode ? toggleGroup() : explainFutureCommand(commandId); return }
    if (commandId === 'delete') { (selectedIds.length || selectedAttachmentId) && !manualSnapMode ? deleteSelected() : explainFutureCommand(commandId); return }
    if (commandId === 'snap') {
      beginConstraintTool('snap-batch', null, 'Snap: pick a fixed end or hole, then its moving mate. Repeat pairs, then Done.'); return
    }
    const dialog = toolbarDialogFor(commandId)
    if (dialog) {
      cancelActiveControl()
      setLevelConnection(null)
      setToolbarDialog(dialog)
      setPlacing(false)
      setManualSnapMode(false)
      setLevelPickMode(false)
      setConstraintPickMode(null)
      setConstraintTargets([])
      setConstraintToolPart(null)
      setRotatePickAngle(null)
      return
    }
    explainFutureCommand(commandId)
  }
  const constraintTypesForMode = (mode) => {
    if (mode === 'align-hole') return ['hole','shaftHole']
    if (mode === 'add-at-level') return constraintTargets.length ? compatibleSnapTypes(constraintTargets[0].type) : ['shaft','pin']
    if (mode === 'snap-batch') return !constraintTargets.length ? ['pin', 'shaft', 'hole', 'shaftHole'] : compatibleSnapTypes(constraintTargets[0].type)
    if (mode === 'pin-through-holes') return ['hole']
    if (mode === 'gear-train') return ['shaft']
    if (mode === 'place-on-shaft' && /gear|wheel/i.test(constraintToolPart?.name ?? '')) return ['shaft']
    if (mode === 'beam-from-pins') return ['pin']
    if (mode === 'connector-ghost') return connectorGhostPendingPin || connectorGhost?.electronic ? ['hole'] : ['pin']
    if (mode === 'place-on-shaft' || mode === 'place-at-shaft-end') return ['shaft']
    if (mode === 'add-connector') return constraintTargets.length ? ['hole'] : ['pin']
    if (mode === 'place-on-hole' && /pin/i.test(constraintToolPart?.name ?? '')) return ['hole']
    if (mode === 'beam-with-pins' || mode === 'motor-shaft') return ['hole']
    if (mode === 'beam-with-pins' || mode === 'motor-shaft' || mode === 'standoff' || mode === 'two-connector' || mode === 'connect-pin' || mode === 'add-connector' || mode === 'shaft-between-beams' || mode === 'place-on-hole') return ['hole', 'shaftHole']
    return []
  }
  const constraintPrompt = constraintPickMode === 'align-hole'
    ? ['Align hole', 'choose one hole per separate part or group', `${constraintTargets.length} selected · first hole stays fixed · pick again on a group to change its hole`]
    : constraintPickMode === 'add-at-level'
    ? ['Add at level', constraintTargets.length ? 'click the hole on the part to move' : 'click a shaft or pin end', 'Next, choose a highlighted level; groups move together']
    : batchConnectionMode
    ? ['Connect pairs', constraintTargets.length ? 'click the moving mate' : 'click the fixed hole or end', `${connectionPairs.length} pairs selected; Done previews the entire batch`]
    : constraintPickMode === 'beam-from-pins'
    ? ['Beam from pins', `click ${constraintTargets.length ? 'the second' : 'the first'} outside pin end`, 'The beam is placed after the current assembly; diagonal one-pitch pins can make a 2× beam']
    : constraintPickMode === 'beam-with-pins'
      ? ['Beam with pins', `click ${constraintTargets.length ? 'the second' : 'the first'} hole`, 'The beam length comes from the chosen holes; pins are inserted through them']
      : constraintPickMode === 'motor-shaft'
        ? ['Motor + Shaft', `click motor hole ${constraintTargets.length + 1} of 4`, 'Choose the four motor-mount holes']
        : constraintPickMode === 'connector-ghost'
          ? [connectorGhost?.electronic ? 'Electronics ghost' : 'Connector ghost', connectorGhostPendingPin ? `click target hole for pair ${connectorGhostPairs.length + 1}` : `click ${connectorGhost?.electronic ? 'ghost mounting hole' : 'connector pin'} ${connectorGhostPairs.length + 1}`, `${connectorGhostPairs.length} matched; choose Preview fit when the pairs are ready`]
        : constraintPickMode
          ? [String(constraintPickMode).replaceAll('-', ' '), `click target ${constraintTargets.length + 1}`, 'Press Escape to cancel']
          : null
  const previewReplacementIds = new Set(assemblyPreview?.replacements.map(item => item.id) ?? [])
  const builderItems = [
    ...placed.filter(item => !hiddenIds.includes(item.id) && !previewReplacementIds.has(item.id)),
    ...(connectorGhost?.part ? [connectorGhost.part] : []),
    ...(assemblyPreview ? [...assemblyPreview.additions, ...assemblyPreview.replacements].map(item => ({ ...item, ghost: true })) : []),
  ]
  const confirmAssemblyPreview = () => {
    if (!assemblyPreview) return
    setPlaced(current => commitAssemblyPreview(current, assemblyPreview))
    const connection = levelConnection
    cancelActiveControl()
    setLevelConnection(connection)
    const lastSnapPair = assemblyPreview.connectionBatch?.pairs.at(-1)
    if (lastSnapPair) {
      const ids = lastSnapPair.map(candidateItemId)
      setSelectedIds(ids)
      setPrimaryId(ids[1])
    }
    if (assemblyPreview.elementGroup?.length) {
      setGroups(current => [...current, assemblyPreview.elementGroup])
      setSelectedIds(assemblyPreview.elementGroup)
      setPrimaryId(assemblyPreview.elementGroup[0])
      setFocusSignal(value => value + 1)
    }
    showToolbarNotice(assemblyPreview.notice || 'Assembly placed.')
  }
  const hasActiveControl = alignActive || wiring || Boolean(inspectionMode) || Boolean(assemblyPreview) || placing || Boolean(attachmentMode) || manualSnapMode || levelPickMode || Boolean(constraintPickMode) || Boolean(toolbarDialog) || rotatePickAngle !== null || Boolean(mirrorPickMode)
  const cancelActiveControl = () => {
    setAlignActive(false);setAlignReference(null);setAlignHoleAnchors([]);setAddAtLevel(null)
    setWiring(false); setWireStart(null)
    setInspectionMode(null)
    setConnectionPairs([])
    if (constraintPickMode || manualSnapMode || assemblyPreview) { setSelectedIds([]); setPrimaryId(null) }
    setAssemblyPreview(null)
    setPlacing(false)
    setAttachmentMode(null)
    setAttachmentTargets([])
    setManualSnapMode(false)
    setManualSnapTargets([])
    setManualSnapRequest(null)
    setLevelPickMode(false)
    setConstraintPickMode(null)
    setConstraintTargets([])
    setConstraintToolPart(null)
    clearConnectorGhostTool()
    setToolbarDialog(null)
    setRotatePickAngle(null)
    setMirrorPickMode(null)
    window.clearTimeout(toolbarNoticeTimer.current)
    setToolbarNotice('')
    setLevelConnection(null)
  }
  useEffect(() => { localStorage.setItem('vex-favorites', JSON.stringify(favorites)) }, [favorites])
  useEffect(() => {
    if (historyDragActive || historyDragRef.current) return
    const snapshot = { placed, attachments, steps, activeStep, groups, simulator, hiddenIds }
    const recorded = recordBuildSnapshot(history.current, historyIndex.current, snapshot, historyDragActive)
    history.current = recorded.entries
    historyIndex.current = recorded.index
  }, [placed, attachments, steps, activeStep, groups, simulator, hiddenIds, historyDragActive])
  const restoreHistory = (index) => {
    if (historyDragRef.current) { showToolbarNotice('Release the drag before undoing the move.'); return }
    const snapshot = history.current[index]
    if (!snapshot) return
    cancelActiveControl()
    historyIndex.current = index
    setHiddenIds(snapshot.hiddenIds ?? [])
    setPlaced(snapshot.placed); setAttachments(snapshot.attachments); setSteps(snapshot.steps); setActiveStep(snapshot.activeStep); setGroups(snapshot.groups ?? []); setSimulator(snapshot.simulator ?? {})
    setSelectedIds([]); setPrimaryId(null); setSelectedAttachmentId(null)
  }
  const liveValue = useMemo(() => ({placed,attachments,steps,activeStep,magicStep,simulator,coding,groups:groups.map(ids=>({ids})),...(project.data?.repairPuzzle?{repairPuzzle:project.data.repairPuzzle}:{})}),[placed,attachments,steps,activeStep,magicStep,simulator,coding,groups])
  coachState.current={data:{placed,attachments,groups,steps,activeStep},blocked:hasActiveControl||historyDragRef.current||Boolean(reviewExercise)}
  const askCoach=async(tokens,signal,conversation)=>{
    if(coachState.current.blocked)throw new Error('Finish the active tool before asking RoboCoach to act.')
    const initial=coachState.current.data,revision=coachRevision(initial)
    const plan=await requestCoachPlan({user,tokens,assembly:initial,signal,conversation})
    if(signal.aborted)throw new DOMException('Cancelled','AbortError')
    if(coachState.current.blocked)throw new Error('A tool is active. No RoboCoach actions were applied.')
    const result=applyCoachPlan(coachState.current.data,plan,{revision,templates:coachTemplates,executeTool:createCoachToolExecutor({parts,connectionPoints})})
    if(result.changed){setPlaced(result.data.placed);setAttachments(result.data.attachments);setGroups(result.data.groups);setSelectedIds([]);setPrimaryId(null)}
    return result.message
  }
  const collaboration = useProjectCollaboration({project,user,username,value:liveValue,mode,disabled:Boolean(reviewExercise),onSaved:onLiveSave,onRemote:(data,delta)=>{
    const nextGroups=(data.groups??[]).map(g=>Array.isArray(g)?g:g.ids).filter(Array.isArray)
    setPlaced(data.placed??[]);setAttachments(data.attachments??[]);setSteps(data.steps?.length?data.steps:steps)
    setSimulator(data.simulator??{});setCoding(data.coding??[]);setGroups(nextGroups)
    setSelectedIds(ids=>ids.filter(id=>(data.placed??[]).some(p=>p.id===id)))
    setPrimaryId(id=>(data.placed??[]).some(p=>p.id===id)?id:null)
    // Rebase existing undo snapshots so undoing our move preserves others' edits.
    history.current=history.current.map(snapshot=>rebaseBuildSnapshot(snapshot,delta))
  }})
  useEffect(()=>{
    if(!isVRPath(location.pathname))return
    updateVR({workspace:{key:project.id,name:project.name,mode,canEdit:!reviewExercise,config:simulator,programs:coding,changeMode:changeWorkspaceMode,setPrograms:setCoding,setConfig:setSimulator,items:placed,groups,attachments,editable:!reviewExercise&&['build','electronics'].includes(mode),placing,selected,add:addPart,select:selectPart,catalog:libraryParts,undo:()=>restoreHistory(Math.max(0,historyIndex.current-1)),
      selectedIds:effectiveSelectedIds,steps,activeStep,notice:toolbarNotice,
      tools:{sections:toolbarSections.map(section=>({...section,commands:section.commands.filter(c=>!['insert-fgf','name-component','mirror','drag-select','measure'].includes(c.id)).map(c=>({id:c.id,label:c.label,name:c.name}))})),
        run:id=>{if(!reviewExercise)runToolbarCommand(id)},dialog:toolbarDialog,change:updateToolbarDialog,submit:finishToolbarDialog,cancel:cancelActiveControl,
        mode:constraintPickMode,types:constraintTypesForMode(constraintPickMode),pick:handleConstraintPick,
        onlyIds:constraintPickMode==='connector-ghost'&&!connectorGhostPendingPin&&connectorGhost?[connectorGhost.id]:null,
        excludeIds:constraintPickMode==='connector-ghost'&&connectorGhostPendingPin&&connectorGhost?[connectorGhost.id]:batchConnectionMode&&constraintTargets.length?expandGroups([candidateItemId(constraintTargets[0])]):[],
        axis:['beam-from-pins','beam-with-pins'].includes(constraintPickMode)?constraintTargets[0]?.axis:null,
        sceneItems:builderItems,preview:Boolean(assemblyPreview),confirm:confirmAssemblyPreview,
        flip:assemblyPreview?.flipSide||(assemblyPreview?.connectionBatch?()=>{const batch=assemblyPreview.connectionBatch;finishConnectionBatch(batch.pairs,batch.mode,batch.tool,!batch.reverse)}:null),
        done:batchConnectionMode?()=>finishConnectionBatch():constraintPickMode==='pin-through-holes'?()=>finishPinBatch():constraintPickMode==='connector-ghost'?()=>finishConnectorGhostTool():null,
        rotateAngle:rotatePickAngle,rotate:rotateSelectedByPickedAxis,
        level:levelConnection,adjustLevel,addStep:()=>{if(!reviewExercise)addStep()},selectStep:selectStepParts,
        chooseStep:setActiveStep,deleteStep:id=>{if(!reviewExercise)deleteStep(id)},
        redo:()=>restoreHistory(Math.min(history.current.length-1,historyIndex.current+1)),drop:dropSelectedToGrid,
        selectAll:()=>{setSelectedIds(placed.map(p=>p.id));setPrimaryId(placed[0]?.id||null)}
      },
      insert:part=>{if(reviewExercise)return;setPlacing(false);const item={...part,id:newId(),stepId:steps[activeStep].id};setPlaced(current=>[...current,item]);setSelectedIds([item.id]);setPrimaryId(item.id)},
      commit:poses=>{if(reviewExercise)return;const replacements=new Map(poses.map(p=>[p.id,p]));setPlaced(current=>current.map(p=>replacements.has(p.id)?{...p,position:replacements.get(p.id).position,rotation:replacements.get(p.id).rotation}:p));setSelectedIds(poses.map(p=>p.id));setPrimaryId(poses[0]?.id||null)}}})
  },[placed,groups,hiddenIds,attachments,project.id,project.name,reviewExercise,mode,placing,selected,activeStep,libraryParts,simulator,coding,selectedIds,steps,toolbarNotice,toolbarDialog,constraintPickMode,constraintTargets,constraintToolPart,connectorGhost,connectorGhostPendingPin,connectorGhostPairs,connectionPairs,assemblyPreview,rotatePickAngle,levelConnection])
  useEffect(()=>()=>updateVR({workspace:null}),[])
  useEffect(() => {
    const onKeyDown = (event) => {
      if (mode === 'code' || simulatorMode || magicMode || showShare || showReport || showVersions) return
      if (event.key === 'Shift') shiftPressed.current = true
      if (event.target.closest?.('input, textarea, select') || event.target.isContentEditable) return
      if (!event.metaKey&&!event.ctrlKey&&!event.altKey&&!event.repeat&&event.key.toLowerCase()==='v') { event.preventDefault();runToolbarCommand(event.shiftKey?'show-all':'hide');return }
      if (!event.metaKey&&!event.ctrlKey&&!event.altKey&&!event.repeat&&event.key.toLowerCase()==='l') { event.preventDefault();beginAlign();return }
      if (event.key === 'Escape' && hasActiveControl) {
        event.preventDefault()
        cancelActiveControl()
        return
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'c' && effectiveSelectedIds.length) {
        event.preventDefault()
        const text = copySelection()
        if (text) navigator.clipboard?.writeText(text).catch(() => showToolbarNotice('Copied for projects and accounts in this browser. System clipboard access was unavailable.'))
        return
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'v') {
        event.preventDefault()
        pasteFromKeyboard()
        return
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') { event.preventDefault(); restoreHistory(Math.max(0, historyIndex.current + (event.shiftKey ? 1 : -1))); return }
      if (event.ctrlKey && event.key.toLowerCase() === 'y') { event.preventDefault(); restoreHistory(Math.min(history.current.length - 1, historyIndex.current + 1)); return }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'a') {
        event.preventDefault()
        cancelActiveControl()
        const ids = placed.filter(item=>!hiddenIds.includes(item.id)).map(item => item.id)
        setSelectedIds(ids); setPrimaryId(ids[ids.length - 1] ?? null)
        setSelectedAttachmentId(null)
        return
      } else if ((event.key === 'Delete' || event.key === 'Backspace') && (selectedIds.length || selectedAttachmentId)) { event.preventDefault(); deleteSelected() }
      if (!event.metaKey && event.key.toLowerCase() === 'd' && selectedIds.length && !manualSnapMode) {
        event.preventDefault()
        dropSelectedToGrid(event.shiftKey || event.ctrlKey)
      }
      if (event.key.toLowerCase() === 'f' && selectedIds.length) { event.preventDefault(); setFocusSignal(value => value + 1) }
    }
    const clipboardBlocked = event => mode === 'code' || simulatorMode || magicMode || showShare || showReport || showVersions || event.target.closest?.('input, textarea, select') || event.target.isContentEditable
    const copySelection = () => {
      if (!effectiveSelectedIds.length) return null
      const copiedIds = new Set(effectiveSelectedIds)
      const text = encodeBuildClipboard({
        parts: placed.filter(item => copiedIds.has(item.id)),
        groups: groups.map(group => group.filter(id => copiedIds.has(id))).filter(group => group.length > 1),
        attachments: attachments.filter(item => copiedIds.has(item.firstId) && copiedIds.has(item.secondId)),
      })
      try { localStorage.setItem('vex-build-clipboard-v1', text) } catch { /* System clipboard remains available if storage is full. */ }
      showToolbarNotice('Copied. Paste into any Build Lab project, including another account on this computer.')
      return text
    }
    const onCopy = event => {
      if (clipboardBlocked(event) || !event.clipboardData) return
      const text = copySelection()
      if (!text) return
      event.clipboardData.setData('text/plain', text)
      event.preventDefault()
    }
    const pasteSelection = data => {
      if (historyDragRef.current) { showToolbarNotice('Release the drag before pasting.'); return }
      cancelActiveControl()
      const pasted = pasteBuildClipboard(data, steps[activeStep].id, newId)
      setPlaced(current => [...current, ...pasted.parts])
      setAttachments(current => [...current, ...pasted.attachments])
      setGroups(current => [...current, ...pasted.groups])
      const ids = pasted.parts.map(item => item.id)
      setSelectedIds(ids); setPrimaryId(ids[ids.length - 1] ?? null); setSelectedAttachmentId(null); setPlacing(false)
      showToolbarNotice(`Pasted ${ids.length} parts into the current build step.`)
    }
    const decode = text => decodeBuildClipboard(text, new Set(parts.map(part => part.model)))
    const savedClipboard = () => {
      try { return decode(localStorage.getItem('vex-build-clipboard-v1')) } catch { return null }
    }
    const pasteFromKeyboard = async () => {
      const data = await readBuildClipboard(navigator.clipboard, localStorage, new Set(parts.map(part => part.model)))
      if (data) pasteSelection(data)
      else showToolbarNotice('No usable Build Lab parts found. Select parts and copy them again, then paste here.')
    }
    const onPaste = event => {
      if (clipboardBlocked(event) || !event.clipboardData) return
      const data = decode(event.clipboardData.getData('text/plain')) ?? savedClipboard()
      if (!data) { showToolbarNotice('No usable Build Lab parts found. Copy the parts again first.'); return }
      event.preventDefault()
      pasteSelection(data)
    }
    window.addEventListener('copy', onCopy)
    window.addEventListener('paste', onPaste)
    const onKeyUp = (event) => { if (event.key === 'Shift') shiftPressed.current = false }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    return () => { window.removeEventListener('copy', onCopy); window.removeEventListener('paste', onPaste); window.removeEventListener('keydown', onKeyDown); window.removeEventListener('keyup', onKeyUp) }
  })
  const downloadFGF = () => {
    const fgf = { format: 'FGF', version: 1, generator: 'VEX Build Lab', project: 'Untitled Robot', units: 'millimeters', grid: 10, parts: placed.map(({ id, name, model, category, color, position, rotation }) => ({ id, part: model, category, label: name, color, position: position.map(value => value * 40), rotation: rotation.map(value => Number((value * 180 / Math.PI).toFixed(2))) })) }
    const url = URL.createObjectURL(new Blob([JSON.stringify(fgf, null, 2)], { type: 'application/x-fgf+json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'untitled-robot.fgf'
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 5000)
  }
  const triggerFGFImport = () => fgfInputRef.current?.click()
  const importFGF = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    try {
      const parsed = JSON.parse(await file.text())
      const fgfParts = Array.isArray(parsed.parts) ? parsed.parts : []
      const imported = fgfParts.map(entry => {
        const libraryPart = parts.find(part => part.model === entry.part || part.id === entry.part || part.name === entry.label) ?? null
        if (!libraryPart) return null
        return {
          ...libraryPart,
          id: newId(),
          stepId: steps[activeStep].id,
          name: entry.label || libraryPart.name,
          color: entry.color || libraryPart.color,
          position: Array.isArray(entry.position) ? entry.position.map(value => Number(value || 0) / 40) : [0, 0, 0],
          rotation: Array.isArray(entry.rotation) ? entry.rotation.map(value => Number(value || 0) * Math.PI / 180) : [0, 0, 0],
        }
      }).filter(Boolean)
      addGeneratedParts(imported, imported[0]?.id, `Insert FGF: imported ${imported.length} part${imported.length === 1 ? '' : 's'}.`)
      if (!imported.length) showToolbarNotice('Insert FGF: no matching parts were found in that file.', 5200)
    } catch {
      showToolbarNotice('Insert FGF: that file is not valid FGF JSON.', 5200)
    } finally {
      event.target.value = ''
    }
  }
  const categories = ['Favorites', ...new Set(libraryParts.map(part => part.category))]
  const normalizedQuery = query.trim().toLowerCase().replaceAll('×', 'x')
  const visibleParts = libraryParts.filter(part => normalizedQuery
    ? partSearchText(part).replaceAll('×', 'x').includes(normalizedQuery) || (normalizedQuery.includes('axb') && beamGridMatch(part))
    : (category === 'Favorites' ? favorites.includes(part.id) : part.category === category))
  const changeWorkspaceMode = async next => {
    cancelActiveControl();setSelectedIds([]);setPrimaryId(null)
    if(Boolean(window.crossOriginIsolated)!==['code','simulator'].includes(next)){
      const saved=await collaboration.flush()
      if(saved===false){showToolbarNotice('Could not save the project. Resolve the save error before switching views.',8000);return}
    }
    onModeChange(next)
  }
  const chooseElectronicTool = tool => {
    cancelActiveControl()
    const choices=parts.filter(p=>tool==='brain'?/Robot Brain/.test(p.name):/Sensor|Touch LED|Bumper Switch/.test(p.name))
    setToolbarDialog({type:'electronics',electronicTool:tool,title:tool==='wire'?'Wire':tool==='brain'?'Insert Brain':'Insert Sensor',
      description:tool==='wire'?'Choose a real Smart Cable length, then click two matching sockets.':'Choose a part, then match a ghost mounting hole to a robot hole.',
      fields:[{key:'choice',label:tool==='wire'?'Smart Cable length':'Part',options:tool==='wire'?CABLE_LENGTHS.map(n=>({value:String(n),label:n+' mm'})):choices.map(p=>({value:p.id,label:p.name}))}],
      values:{choice:tool==='wire'?String(cableLength):choices[0]?.id}})
  }
  const pickWirePort = port => {
    if(!wireStart){setWireStart(port);return}
    if(wireStart.key===port.key){setWireStart(null);return}
    try{const start=placed.flatMap(electronicPorts).find(p=>p.key===wireStart.key);setSimulator(connectElectronicPorts(simulator,start,port,cableLength,workspaceView.current?.()?.bounds??{}));setWireStart(null);showToolbarNotice('Wire connected. Choose another pair, or Cancel to finish.')}
    catch(error){showToolbarNotice(error.message,5000)}
  }
  const disconnectWire = id => {setSimulator(current=>({...current,devices:{...current.devices,[id]:{...current.devices?.[id],port:0,brainId:''}}}));setWireStart(null)}
  if (isVRPath(location.pathname)) return null
  if (mode === 'analysis') return <AnalysisWorkspace items={placed} attachments={attachments} config={simulator} project={project} onModeChange={changeWorkspaceMode} onBack={onBack} saveStatus={collaboration.status}/>
  if (mode === 'code') return <CodeStudio username={username} initialPrograms={coding} onProgramsChange={setCoding} onSimulate={() => changeWorkspaceMode('simulator')} onBack={() => changeWorkspaceMode('build')} />
  if (simulatorMode) return <ProjectSimulator onModeChange={changeWorkspaceMode} project={{ ...project, data: { ...project.data, placed, attachments, simulator, coding } }} onProgramsChange={setCoding} onConfigChange={setSimulator} saveStatus={collaboration.status} user={user} username={username} organizations={organizations} organizationIds={organizationIds} onBack={() => setSimulatorMode(false)} />
  if (showShare) return <><ShareProjectPage project={project} organizations={organizations} organizationIds={organizationIds} user={user} onBack={() => setShowShare(false)} onShare={onShare} onExportGallery={() => setShowGalleryExport(true)} />{showGalleryExport && <GalleryExport user={user} username={username} project={project} data={{placed,attachments,steps,groups}} onClose={() => setShowGalleryExport(false)} />}</>
  if (magicMode) return <MagicInstructions items={placed} attachments={attachments} step={magicStep} onStep={setMagicStep} onBack={() => setMagicMode(false)} />
  const attachmentPrompt = attachmentMode === 'chain'
    ? `Select two sprockets to attach a chain (${attachmentTargets.length}/2 selected)`
    : attachmentMode === 'rubber'
      ? `Click a mounting point on each of two parts (${attachmentTargets.length}/2 selected)`
      : null
  builderItems.attachments = attachments
  builderItems.selectedAttachmentId = selectedAttachmentId
  builderItems.onSelectAttachment = (id) => { if (attachmentMode) return; setSelectedAttachmentId(id); setSelectedIds([]); setPrimaryId(null); setAttachmentMode(null); setAttachmentTargets([]) }
  const activeExerciseContext = exercise || reviewExercise
  const exerciseLimits = activeExerciseContext?.sandboxMode === 'none' ? ['A∞ — no part sandbox'] : Object.values(activeExerciseContext?.limits || {}).map(limit => `${limit.amount} × ${limit.partName}`)
  const submitActiveExercise = async () => {
    if (!exercise || !onSubmitExercise) return
    setExerciseSubmitStatus('Submitting…')
    try {
      const projectData = { placed, attachments, steps, activeStep, magicStep, simulator, coding, groups: groups.map(ids => ({ ids })) }
      if (!reviewExercise && !await collaboration.flush()) throw new Error('Save failed. Try submitting again after reconnecting.')
      await onSubmitExercise(exercise, { projectId: project.id, projectName: project.name, ownerUid: project.ownerUid || user.uid, message: exerciseSubmitMessage.trim(), projectData })
      setExerciseSubmitStatus('Submitted for review.')
    } catch (reason) {
      setExerciseSubmitStatus(reason.message || 'Could not submit exercise.')
    }
  }
  return (
    <main className={`workspace ${electronicsMode?'electronics-mode':''}`}>
      {showVersions&&<ProjectVersions project={project} user={user} flush={collaboration.flush} readOnly={Boolean(reviewExercise)} onClose={()=>setShowVersions(false)}/>}
      {showCoach&&<RoboCoach parts={placed} selectedIds={selectedIds} onClose={()=>setShowCoach(false)} onRequest={askCoach} disabled={Boolean(reviewExercise)}/>}
      {showGalleryExport && <GalleryExport user={user} username={username} project={project} data={{placed,attachments,steps,groups}} onClose={() => setShowGalleryExport(false)} />}<header className="work-header"><input ref={fgfInputRef} className="hidden-file-input" type="file" accept=".fgf,application/json,application/x-fgf+json" onChange={importFGF} /><button className="back navigation-back-button" onClick={onBack}>← <span>Studio</span></button><Brand /><div className="project-name"><span>{collaboration.status}</span><b>{project.name}</b></div><button className="header-square-button tour-button" onClick={() => setTourStep(0)} title="Show the workspace controls">Tutorial</button><button className="header-square-button" onClick={()=>{cancelActiveControl();setShowVersions(true)}}>Version history</button><button className="header-square-button" onClick={()=>setShowCoach(v=>!v)}>RoboCoach</button><button data-tour="report" className="header-square-button report-button" onClick={() => setShowReport(true)}>Report issue</button><WorkspaceModeToggle mode={electronicsMode?'electronics':'build'} onChange={changeWorkspaceMode}/><button data-tour="magic" className="magic-button" onClick={() => setMagicMode(true)}>✦ Magic Instructions</button><button data-tour="download" className="download-fgf" onClick={downloadFGF}>↓ Download FGF</button><button className="share" onClick={() => setShowShare(true)}>Share</button></header>
      <div className="work-layout">
        <aside className="parts-panel"><div className="panel-title"><span>PARTS LIBRARY <b>{libraryParts.length}</b></span></div><CatalogModeSwitch mode={catalogMode} onChange={changeCatalogMode}/><div className="parts-search"><span>⌕</span><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search parts..." /></div><div className="categories">{categories.map(item => <button key={item} className={category === item ? 'active' : ''} onClick={() => setCategory(item)}>{item}</button>)}</div><div className="parts-count">{visibleParts.length} PARTS</div><div className="parts-grid">{visibleParts.map(part => <div className={`part-card ${selected.id === part.id ? 'selected' : ''}`} key={part.id}><button className="favorite-button" title={favorites.includes(part.id) ? 'Remove from favorites' : 'Add to favorites'} onClick={() => toggleFavorite(part.id)}>{favorites.includes(part.id) ? '★' : '☆'}</button><button className="part-select" title={part.name} onClick={() => selectLibraryPart(part)}><PartIcon part={part} /><span>{part.name}</span></button></div>)}</div></aside>
        <section className="canvas-wrap">{exercise && <div className="exercise-workspace-banner"><div><span>EXOMAKE EXERCISE</span><strong>{exercise.goal}</strong>{exerciseLimits.length > 0 && <small>{exerciseLimits.join(" • ")}</small>}</div><textarea value={exerciseSubmitMessage} onChange={event => setExerciseSubmitMessage(event.target.value)} placeholder="Submission note (optional)…" rows="2" /><button type="button" onClick={submitActiveExercise}>Submit exercise</button>{exerciseSubmitStatus && <output>{exerciseSubmitStatus}</output>}</div>}{reviewExercise && <div className="exercise-workspace-banner review"><div><span>REVIEW SUBMISSION</span><strong>{reviewExercise.goal}</strong>{exerciseLimits.length > 0 && <small>{exerciseLimits.join(" • ")}</small>}</div><p>Submitted by {reviewExercise.submission?.submittedByUsername || reviewExercise.assigneeUsername || 'student'}{reviewExercise.submission?.message ? ` — ${reviewExercise.submission.message}` : ''}</p><output>Use Accept or Reject from the Work review card.</output></div>}{electronicsMode?<ElectronicsToolbar items={placed} config={simulator} onChoose={chooseElectronicTool} wiring={wiring} onCancel={cancelActiveControl} selected={wireStart} labels={wireLabels} onLabels={setWireLabels} onDisconnect={disconnectWire} placing={placing || Boolean(connectorGhost)}/>:(<FusionCommandBar tutorialSection={tourStep !== null ? tourSteps[tourStep]?.section : null} context={{ selectedIds, selectedAttachmentId, manualSnapMode: manualSnapMode || levelPickMode || Boolean(constraintPickMode) || rotatePickAngle !== null || Boolean(mirrorPickMode) }} onCommand={runToolbarCommand} />)}<ToolbarCommandPanel dialog={toolbarDialog} onChange={updateToolbarDialog} onSubmit={()=>{if(toolbarDialog?.type!=='electronics'){finishToolbarDialog();return}const dialog=toolbarDialog;setToolbarDialog(null);if(dialog.electronicTool==='wire'){setCableLength(Number(dialog.values.choice));setSelectedIds([]);setPrimaryId(null);setWiring(true)}else beginConnectorGhostTool(parts.find(p=>p.id===dialog.values.choice),true)}} onCancel={() => setToolbarDialog(null)} />{hasActiveControl && <button className="control-exit-button" type="button" title="Exit active control" aria-label="Exit active control" onClick={cancelActiveControl}>×</button>}{assemblyPreview && <div className="connector-ghost-control"><span>Preview · drag to orbit</span>{assemblyPreview.flipSide && <button type="button" onClick={assemblyPreview.flipSide}>{assemblyPreview.sideReversed ? 'Use original side' : 'Flip side'}</button>}{assemblyPreview.connectionBatch && <button type="button" onClick={() => { const batch = assemblyPreview.connectionBatch; finishConnectionBatch(batch.pairs, batch.mode, batch.tool, !batch.reverse) }}>{assemblyPreview.connectionBatch.reverse ? 'Use original side' : 'Flip side'}</button>}<button type="button" onClick={confirmAssemblyPreview}>Place</button><button type="button" onClick={cancelActiveControl}>Cancel</button></div>}{constraintPickMode === 'align-hole' && <div className="connector-ghost-control"><span>{constraintTargets.length} holes selected</span><button disabled={constraintTargets.length<2} onClick={finishHoleAlignment}>Align</button><button disabled={!constraintTargets.length} onClick={()=>setConstraintTargets(current=>current.slice(0,-1))}>Undo pick</button><button onClick={cancelActiveControl}>Cancel</button></div>}{['beam-from-pins', 'beam-with-pins'].includes(constraintPickMode) && constraintTargets.length > 0 && <div className="connector-ghost-control"><span>First end selected</span><button onClick={() => setConstraintTargets([])}>Undo pick</button><button onClick={cancelActiveControl}>Cancel</button></div>}{constraintPickMode === 'pin-through-holes' && !assemblyPreview && <div className="connector-ghost-control"><span>{connectionPairs.length} pins queued · {constraintTargets.length}/{constraintToolPart?.holeCount ?? 1} holes</span><button disabled={!connectionPairs.length || Boolean(constraintTargets.length)} onClick={() => finishPinBatch()}>Done</button><button disabled={!connectionPairs.length && !constraintTargets.length} onClick={() => { if (constraintTargets.length) setConstraintTargets(current => current.slice(0,-1)); else setConnectionPairs(current => current.slice(0,-1)) }}>Undo pick</button><button onClick={cancelActiveControl}>Cancel</button></div>}{batchConnectionMode && <div className="connector-ghost-control"><span>{connectionPairs.length} pairs</span><button disabled={!connectionPairs.length || Boolean(constraintTargets.length)} onClick={() => finishConnectionBatch()}>Done</button><button disabled={!connectionPairs.length && !constraintTargets.length} onClick={() => { if (constraintTargets.length) setConstraintTargets([]); else setConnectionPairs(current => current.slice(0, -1)) }}>Undo pick</button><button onClick={cancelActiveControl}>Cancel</button></div>}{connectorGhost && <div className="connector-ghost-control"><div><b>{connectorGhostPairs.length}</b><span>{connectorGhost.electronic ? 'hole/hole' : 'pin/hole'} pair{connectorGhostPairs.length === 1 ? '' : 's'} selected</span></div><button type="button" disabled={!connectorGhostPairs.length || Boolean(connectorGhostPendingPin)} onClick={() => finishConnectorGhostTool()}>Preview fit</button><button type="button" disabled={!connectorGhostPairs.length && !connectorGhostPendingPin} onClick={() => { if (connectorGhostPendingPin) setConnectorGhostPendingPin(null); else setConnectorGhostPairs(current => current.slice(0, -1)) }}>Undo pick</button><button type="button" onClick={cancelActiveControl}>Cancel</button></div>}<div className="collaboration-people" aria-live="polite">{collaboration.peers.map(p=><span key={p.id}>{p.name} · {p.mode}</span>)}</div><div className="build-canvas"><Builder3D alignHoleAnchors={alignHoleAnchors} onHoleAlign={applyHoleAlignment} alignActive={alignActive} alignReference={alignReference} onAlign={applyAlignment} onAlignReference={setAlignReference} attachmentPickActive={Boolean(attachmentMode)} electronicsMode={electronicsMode} sceneOverlay={<><ElectronicsLayer items={placed} config={simulator} wiring={electronicsMode&&wiring} selected={wireStart} onPick={pickWirePort} labels={electronicsMode&&wireLabels}/></>} inspectionMode={inspectionMode} onRectangleSelect={selectRectangle} onTransformGesture={onTransformGesture} viewRef={workspaceView} items={builderItems} groups={groups} locked={wiring || Boolean(assemblyPreview)} selectedIds={selectedIds} primaryId={primaryId} onSelect={selectPart} onPlace={addPart} onTransform={transformSelected} onMove={addAtLevel ? ()=>{} : movePart} focusSignal={focusSignal} activePart={placing && !attachmentMode && !manualSnapMode && !levelPickMode && !constraintPickMode && !toolbarDialog && rotatePickAngle === null && !mirrorPickMode ? selected : null} manualSnapActive={manualSnapMode} manualSnapRequest={manualSnapRequest} levelPickActive={levelPickMode} levelConnection={levelConnection} onLevelPicked={finishLevelPick} constraintPickActive={Boolean(constraintPickMode)} constraintPickAxis={['beam-from-pins', 'beam-with-pins'].includes(constraintPickMode) ? constraintTargets[0]?.axis : null} constraintPickTypes={constraintTypesForMode(constraintPickMode)} constraintPickOnlyItemIds={constraintPickMode === 'connector-ghost' && !connectorGhostPendingPin && connectorGhost ? [connectorGhost.id] : null} constraintPickExcludeItemIds={constraintPickMode === 'connector-ghost' && connectorGhostPendingPin && connectorGhost ? [connectorGhost.id] : batchConnectionMode && constraintTargets.length ? expandGroups([candidateItemId(constraintTargets[0])]) : []} onConstraintPick={handleConstraintPick} rotatePickActive={rotatePickAngle !== null} rotatePickAngle={rotatePickAngle ?? 0} onRotateAxisPick={rotateSelectedByPickedAxis} mirrorPickActive={Boolean(mirrorPickMode)} onMirrorAxisPick={mirrorSelectionAtAxis} onManualSnapComplete={(connection) => { if (connection) { setLevelConnection(connection); setSelectedIds([connection.movingId]); setPrimaryId(connection.movingId) } setManualSnapMode(false); setManualSnapTargets([]); setManualSnapRequest(null) }} onLevelCandidate={connection => { if (!levelPickMode && !assemblyPreview) setLevelConnection(current => JSON.stringify(current) === JSON.stringify(connection) ? current : connection) }} /><CollaborativePointers peers={collaboration.peers} onPointer={collaboration.pointer} mode={mode}/></div>{attachmentMode && <div className="snap-prompt">{attachmentPrompt}<small>Click to choose an end · drag to orbit · Escape to cancel</small></div>}{toolbarNotice && <div className="toolbar-notice">{toolbarNotice}</div>}{alignActive && <div className="snap-prompt align-prompt"><div>{alignHoleAnchors.length?'Align hole · choose X, Y, Z, or XYZ':'Align · click a dot to align edges or centers'}<small>{alignHoleAnchors.length?'Click a hole marker to keep it fixed · XYZ coincides centers · Groups keep their orientation':'Click a selected part to keep its group fixed · Hover to preview · Drag to orbit'}</small></div>{!alignHoleAnchors.length&&<button onClick={()=>setAlignReference(null)}>{alignReference?'Use selection bounds':'Selection bounds'}</button>}<button onClick={cancelActiveControl}>Done</button></div>}{levelConnection && !assemblyPreview && !alignActive && <div className="level-control"><span>LEVEL · {levelConnection.movingIds?.length > 1 ? 'Group' : placed.find(item => item.id === levelConnection.movingId)?.name} on {placed.find(item => item.id === levelConnection.targetId)?.name}</span><button title="Toward the shaft stop" disabled={!levelStops(levelConnection.minDistance, levelConnection.maxDistance, levelConnection.step, levelConnection.validRanges).some(value => value < levelConnection.levelDistance - .00001)} onClick={() => adjustLevel(-1)}>−</button><b>{Math.abs(levelConnection.levelDistance ?? 0) < .00001 ? 'End' : Math.abs(levelConnection.levelDistance - levelConnection.minDistance) < .00001 ? 'Seated' : 'Between'}</b><button title="Toward the shaft end" disabled={!levelStops(levelConnection.minDistance, levelConnection.maxDistance, levelConnection.step, levelConnection.validRanges).some(value => value > levelConnection.levelDistance + .00001)} onClick={() => adjustLevel(1)}>+</button><button className="level-pick" onClick={beginLevelPick}>Pick</button></div>}{manualSnapMode && <div className="snap-prompt">{manualSnapTargets.length ? 'Hover over the target hole, then choose its yellow highlight' : 'Click a pin/shaft or hover over a hole'}<small>Overlapping holes are listed by depth • Press Escape to cancel</small></div>}{levelPickMode && <div className="snap-prompt">Click a highlighted connection position<small>Yellow dots are valid positions; red previews your choice • Press Escape to cancel</small></div>}{constraintPrompt && <div className="snap-prompt">{constraintPrompt[0]}: {constraintPrompt[1]}<small>{constraintPrompt[2]} • Press Escape to cancel</small></div>}{rotatePickAngle !== null && <div className="snap-prompt">Rotate: click red X, green Y, or blue Z<small>Angle: {rotatePickAngle}° • Press Escape to cancel</small></div>}{mirrorPickMode && <div className="snap-prompt">Mirror: click a corner, then click red X, green Y, or blue Z<small>{mirrorPickMode.mode === 'copy' ? 'Mirrored copy' : 'Mirror original'} • Press Escape to cancel</small></div>}<div className="canvas-status"><span>DRAG: 1 MM • D: DROP/LIFT TO GRID • CTRL-D: DROP GROUP TO PLANE • SNAP: PIN/SHAFT ↔ HOLE • LEVEL: CLICK CONNECTION POSITION • ROTATE: RGB AXIS PICKER</span><span>PARTS: {placed.length}{hiddenIds.length>0 && <button type="button" onClick={()=>setHiddenIds([])}>Show {hiddenIds.length} hidden · Shift+V</button>}</span></div></section>
        <aside className="steps-panel">{project.data?.repairPuzzle&&<RepairBuildPanel project={project} data={liveValue} user={user} username={username} onSelect={id=>{setSelectedIds([id]);setPrimaryId(id)}} onReset={()=>{const fresh=createRepairBuild(project.data.repairPuzzle.id,project.data.repairPuzzle);setPlaced(fresh.placed);setAttachments([]);setGroups([]);setSelectedIds([]);setPrimaryId(null)}}/>}<div className="panel-title"><span>BUILD STEPS</span><button onClick={addStep}>+</button></div>{steps.map((step, index) => <div key={step.id} className={`step-card ${activeStep === index ? 'active' : ''}`}><button className="step-main" onClick={() => setActiveStep(index)}><b>{String(index + 1).padStart(2, '0')}</b><span>{editingStepId === step.id ? <input autoFocus value={stepNameDraft} aria-label="Build step name" onChange={event => setStepNameDraft(event.target.value)} onBlur={finishStepRename} onClick={event => event.stopPropagation()} onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); if (event.key === 'Escape') { setStepNameDraft(step.name); event.currentTarget.blur() } }} /> : <strong>{step.name}</strong>}<small>{placed.filter(item => item.stepId === step.id).length} parts</small></span></button><button className="rename-step" title={`Rename ${step.name}`} aria-label={`Rename ${step.name}`} onClick={() => beginStepRename(step)}>✎</button><button type="button" className="delete-step" disabled={index === 0 || hasActiveControl} title={index === 0 ? 'The first step has no previous step' : hasActiveControl ? 'Finish or cancel the active tool first' : `Delete ${step.name}; move its work to ${steps[index - 1].name}`} aria-label={`Delete ${step.name} and move its work to the previous step`} onClick={() => deleteStep(step.id)}><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7" /></svg></button><button type="button" className="select-step-parts" disabled={!placed.some(item => item.stepId === step.id)} title={`Select all parts in ${step.name}`} aria-label={`Select all parts in ${step.name}`} onClick={() => selectStepParts(step.id)}>Select all parts</button></div>)}<button className="add-step" onClick={addStep}>+ Add build step</button><div className="work-note"><span>QUICK NOTE</span><textarea placeholder="Add a note for this step…" /></div></aside>
      </div>
      {tourStep !== null && <GuidedTour step={tourStep} onStep={setTourStep} onClose={closeTutorial} required={Boolean(requiredTutorial)} onNext={requiredTutorial?.next} busy={requiredTutorial?.busy} error={requiredTutorial?.error} />}
      {showReport && <div className="dialog-backdrop"><form className="report-dialog" onSubmit={sendReport}><button className="dialog-close" type="button" onClick={() => setShowReport(false)}>×</button><span className="eyebrow"><i /> Help improve Build Lab</span><h2>Report an issue</h2><p>Tell the admins what happened and what you expected.</p><textarea autoFocus value={reportText} onChange={event => setReportText(event.target.value)} placeholder="Describe the problem…" required /><span className="report-status">{reportStatus}</span><button className="primary" type="submit">Send report</button></form></div>}
    </main>
  )
}

function Account({ organizations, onDone, offline }) {
  const [accessOptions,setAccessOptions]=useState({method:'brain',code:'',brain:null})
  const [busy,setBusy]=useState(false)
  const [authorization,setAuthorization]=useState(false)
  const [brainConnecting,setBrainConnecting]=useState(false)
  const [mode, setMode] = useState('login')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [organizationId, setOrganizationId] = useState('')
  const [organizationCode, setOrganizationCode] = useState('')
  const [error, setError] = useState(()=>{try{return sessionStorage.getItem('vex-session-message')||''}catch{return ''}})
  useEffect(()=>{const rejected=event=>setError(event.detail);window.addEventListener('vex-session-rejected',rejected);return()=>window.removeEventListener('vex-session-rejected',rejected)},[])
  const submit = async (event) => {
    event.preventDefault(); if(busy||brainConnecting)return; try{sessionStorage.removeItem('vex-session-message')}catch{}; setError('');setBusy(true)
    if (offline) { setError('The build lab is currently being repaired. Check back in a week.');setBusy(false); return }
    if(!authorization){setAuthorization(true);setBusy(false);return}
    if(accessOptions.method==='brain'&&!accessOptions.brain){setError('Complete Bluetooth, USB and the program test first.');setBusy(false);return}
    let nextUser = null
    try {
      if (organizationId && !organizationCode.trim()) throw new Error('Enter the code for the selected classroom.')
      nextUser = mode === 'register' ? await registerUser(username, password,accessOptions) : await loginUser(username, password,accessOptions)
      const account = mode === 'login' ? await loadAccount(nextUser.uid) : null
      if (organizationId) await joinOrganization(nextUser, account?.username || username.trim(), organizationId, organizationCode)
      onDone(organizationId)
    }
    catch (reason) {
      if (nextUser && organizationId) await logoutUser()
      if(['auth/invalid-credential','auth/wrong-password','auth/user-not-found','auth/invalid-email','auth/email-already-in-use'].includes(reason.code))setAuthorization(false)
      setError(reason.message.replace('Firebase: ', '').replace(/\s*\(auth\/[^)]+\)\.?/, ''))
    } finally {setBusy(false)}
  }
  return <main className="account-page"><form className="account-card" onSubmit={submit}><div className="brand"><img className="brand-logo" src="/images/build-lab-logo.png" alt="" width="36" height="36"/><span>BUILD LAB</span></div>{offline && <div className="offline-banner compact" role="status">The build lab is currently being repaired. Check back in a week.</div>}<span className="eyebrow"><i /> Private studio</span><h1>{mode === 'login' ? 'Welcome back.' : 'Create your studio.'}</h1>{!authorization ? <><label>{mode==='login'?'Email or username':'Username'}<input required autoFocus disabled={busy} value={username} onChange={event => setUsername(event.target.value)} autoComplete="username" /></label><label>Password<input required disabled={busy} type="password" value={password} onChange={event => setPassword(event.target.value)} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} minLength="6" /></label></> : <><AccessOptions value={accessOptions} onChange={setAccessOptions} disabled={busy} onPendingChange={setBrainConnecting}/>{(accessOptions.method!=='brain'||accessOptions.brain)&&<><label>Join a classroom (optional)<Dropdown label="Join a classroom" value={organizationId} onChange={value => { setOrganizationId(value); setOrganizationCode('') }} options={[{ value: '', label: 'No classroom — personal workspace' }, ...organizations.map(organization => ({ value: organization.id, label: organization.name }))]} /></label>{organizationId && <label>Classroom code<input value={organizationCode} onChange={event => setOrganizationCode(event.target.value.toUpperCase())} autoComplete="off" placeholder="Enter the classroom code" /></label>}</>}</>}{error && <p className="account-error">{error}</p>}<button className="primary" type="submit" hidden={authorization&&accessOptions.method==='brain'&&!accessOptions.brain} disabled={offline||busy||brainConnecting}>{busy?'Checking…':!authorization?'Continue':mode === 'login' ? 'Log in' : 'Create account'}</button><button className="account-switch" type="button" hidden={!authorization} disabled={busy||brainConnecting} onClick={()=>{setAuthorization(false);setError('');setAccessOptions(current=>({...current,brain:null}))}}>Back</button><button className="account-switch" type="button" hidden={authorization} disabled={offline||busy||brainConnecting} onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setAuthorization(false);setError('') }}>{mode === 'login' ? 'Need an account? Sign up' : 'Already have an account? Log in'}</button></form></main>
}

function WhiteboardStudio({ organization, organizations, user, username, onOrganization, onBack , embedded = false }) {
  const board = useRef(null)
  const drag = useRef(null)
  const draftRef = useRef(null)
  const shapeDrag = useRef(null)
  const pendingItems = useRef(new Map())
  const [items, setItems] = useState([])
  const [tool, setTool] = useState('select')
  const [color, setColor] = useState('#ef402d')
  const [draft, setDraft] = useState(null)
  const [boardSize, setBoardSize] = useState({ width: 6400, height: 4200 })
  const [selectedId, setSelectedId] = useState(null)
  const [editingTextId, setEditingTextId] = useState(null)
  const [textDraft, setTextDraft] = useState('')
  const [status, setStatus] = useState('Synced')
  const editingTextIdRef = useRef(null)
  const textDraftRef = useRef('')
  const selected = items.find(item => item.id === selectedId)
  const colors = ['#ef402d', '#1d4ed8', '#7c3aed', '#16a34a', '#facc15', '#202327']
  const shapeTools = new Set(['rectangle', 'circle', 'triangle'])
  const wrapLines = (text = '', max = 14, limit = 5) => text.split('\n').flatMap(line => {
    const words = line.split(/\s+/)
    const lines = ['']
    words.forEach(word => {
      const current = lines[lines.length - 1]
      if (!current) lines[lines.length - 1] = word
      else if (`${current} ${word}`.length <= max) lines[lines.length - 1] = `${current} ${word}`
      else lines.push(word)
    })
    return lines
  }).slice(0, limit)
  useEffect(() => {
    setStatus('Connecting...')
    const unsubscribe = watchWhiteboardItems(organization.id, next => {
      setItems(current => {
        const merged = [...next, ...[...pendingItems.current.values()].filter(item => !next.some(saved => saved.id === item.id))]
        const editingId = editingTextIdRef.current
        if (!editingId) return merged
        const local = current.find(item => item.id === editingId)
        const localText = local?.text ?? textDraftRef.current
        if (merged.some(item => item.id === editingId)) return merged.map(item => item.id === editingId ? { ...item, text: localText } : item)
        return local ? [...merged, local] : merged
      })
      setStatus('Synced')
    }, reason => setStatus(reason.message.includes('permission') ? 'Deploy Firestore rules to use whiteboards.' : reason.message))
    return () => { if (typeof unsubscribe === 'function') unsubscribe() }
  }, [organization.id])
  useEffect(() => { editingTextIdRef.current = editingTextId }, [editingTextId])
  useEffect(() => { textDraftRef.current = textDraft }, [textDraft])
  useEffect(() => {
    if (selected?.type === 'note' || selected?.type === 'text') {
      setTextDraft(selected.text || '')
    } else {
      setTextDraft('')
      setEditingTextId(null)
    }
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId])
  useEffect(() => { setSelectedId(null); setEditingTextId(null); setTextDraft(''); setDraft(null); draftRef.current = null; shapeDrag.current = null; pendingItems.current.clear(); drag.current = null }, [organization.id])
  const pointFromEvent = (event) => {
    const svg = board.current
    const matrix = svg?.getScreenCTM?.()
    if (svg?.createSVGPoint && matrix) {
      const point = svg.createSVGPoint()
      point.x = event.clientX
      point.y = event.clientY
      const transformed = point.matrixTransform(matrix.inverse())
      return { x: transformed.x, y: transformed.y }
    }
    const bounds = svg.getBoundingClientRect()
    return { x: ((event.clientX - bounds.left) / bounds.width) * boardSize.width, y: ((event.clientY - bounds.top) / bounds.height) * boardSize.height }
  }
  const pathData = (points) => points.map((point, index) => `${index ? 'L' : 'M'} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(' ')
  const trianglePoints = (item) => `${(item.x + item.width / 2).toFixed(1)},${item.y.toFixed(1)} ${item.x.toFixed(1)},${(item.y + item.height).toFixed(1)} ${(item.x + item.width).toFixed(1)},${(item.y + item.height).toFixed(1)}`
  const normalizeShape = (shape, start, end) => {
    const moved = Math.hypot(end.x - start.x, end.y - start.y)
    const width = Math.max(18, Math.abs(end.x - start.x))
    const height = Math.max(18, Math.abs(end.y - start.y))
    if (moved < 8) {
      const defaultWidth = shape === 'circle' ? 140 : 180
      const defaultHeight = shape === 'circle' ? 140 : 110
      return { x: start.x - defaultWidth / 2, y: start.y - defaultHeight / 2, width: defaultWidth, height: defaultHeight }
    }
    return { x: Math.min(start.x, end.x), y: Math.min(start.y, end.y), width, height }
  }
  const expandBoardForItem = (item) => {
    const right = (item.x ?? 0) + (item.width ?? 0) + 600
    const bottom = (item.y ?? 0) + (item.height ?? 0) + 600
    setBoardSize(current => right > current.width || bottom > current.height ? { width: Math.max(current.width, right), height: Math.max(current.height, bottom) } : current)
  }
  const saveItem = async (item) => {
    setStatus('Saving...')
    pendingItems.current.set(item.id, item)
    try { await upsertWhiteboardItem(organization.id, item); pendingItems.current.delete(item.id); setStatus('Synced') }
    catch (reason) { setStatus(reason.message) }
  }
  const removeSelected = async () => {
    if (!selectedId) return
    const removed = selectedId
    setSelectedId(null)
    setItems(current => current.filter(item => item.id !== removed))
    setStatus('Saving...')
    try { await deleteWhiteboardItem(organization.id, removed); setStatus('Synced') }
    catch (reason) { setStatus(reason.message) }
  }
  const beginBoard = (event) => {
    if (!board.current || event.target.closest?.('[data-board-item]')) return
    const point = pointFromEvent(event)
    if (tool === 'pen') {
      event.currentTarget.setPointerCapture?.(event.pointerId)
      const nextDraft = { id: newId(), type: 'path', points: [point], color, width: 5, authorUid: user.uid, authorUsername: username, createdAtClient: Date.now() }
      draftRef.current = nextDraft
      setDraft(nextDraft)
      setSelectedId(null)
    } else if (tool === 'note') {
      const note = { id: newId(), type: 'note', x: point.x - 92, y: point.y - 56, width: 184, height: 112, text: 'New idea', color: '#fff2a8', authorUid: user.uid, authorUsername: username, createdAtClient: Date.now() }
      setItems(current => [...current, note])
      setSelectedId(note.id)
      saveItem(note)
    } else if (tool === 'text') {
      const text = { id: newId(), type: 'text', x: point.x, y: point.y, text: 'Text', color, authorUid: user.uid, authorUsername: username, createdAtClient: Date.now() }
      setItems(current => [...current, text])
      setSelectedId(text.id)
      saveItem(text)
    } else if (shapeTools.has(tool)) {
      event.currentTarget.setPointerCapture?.(event.pointerId)
      const base = { id: newId(), type: 'shape', shape: tool, x: point.x, y: point.y, width: 1, height: 1, color, authorUid: user.uid, authorUsername: username, createdAtClient: Date.now() }
      shapeDrag.current = { start: point, item: base }
      setDraft(base)
      setSelectedId(null)
    } else {
      setSelectedId(null)
    }
  }
  const moveBoard = (event) => {
    if (draftRef.current) {
      const point = pointFromEvent(event)
      const last = draftRef.current.points[draftRef.current.points.length - 1]
      if (Math.hypot(point.x - last.x, point.y - last.y) > 3) {
        const nextDraft = { ...draftRef.current, points: [...draftRef.current.points, point] }
        draftRef.current = nextDraft
        setDraft(nextDraft)
      }
    }
    if (shapeDrag.current) {
      const point = pointFromEvent(event)
      const bounds = normalizeShape(shapeDrag.current.item.shape, shapeDrag.current.start, point)
      const nextDraft = { ...shapeDrag.current.item, ...bounds }
      setDraft(nextDraft)
    }
    if (drag.current) {
      const point = pointFromEvent(event)
      const nextX = point.x - drag.current.offsetX
      const nextY = point.y - drag.current.offsetY
      drag.current.latest = { ...drag.current.item, x: nextX, y: nextY }
      setItems(current => current.map(item => item.id === drag.current.id ? { ...item, x: nextX, y: nextY } : item))
    }
  }
  const finishBoard = (event) => {
    if (shapeDrag.current) {
      const end = event?.clientX === undefined ? shapeDrag.current.start : pointFromEvent(event)
      const finished = { ...(draft ?? shapeDrag.current.item), ...normalizeShape(shapeDrag.current.item.shape, shapeDrag.current.start, end) }
      expandBoardForItem(finished)
      setItems(current => current.some(item => item.id === finished.id) ? current : [...current, finished])
      setSelectedId(finished.id)
      saveItem(finished)
      shapeDrag.current = null
      setDraft(null)
    }
    if (draftRef.current) {
      const finished = draftRef.current
      setItems(current => current.some(item => item.id === finished.id) ? current : [...current, finished])
      setSelectedId(finished.id)
      saveItem(finished)
      draftRef.current = null
      setDraft(null)
    }
    if (drag.current) {
      const moved = drag.current.latest ?? items.find(item => item.id === drag.current.id)
      if (moved) saveItem(moved)
      drag.current = null
    }
  }
  const beginNoteDrag = (event, item) => {
    event.stopPropagation()
    setSelectedId(item.id)
    if (tool !== 'select') return
    const point = pointFromEvent(event)
    drag.current = { id: item.id, item, latest: item, offsetX: point.x - item.x, offsetY: point.y - item.y }
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }
  const updateSelected = (patch) => {
    if (!selected) return
    const next = { ...selected, ...patch }
    setItems(current => current.map(item => item.id === selected.id ? next : item))
    saveItem(next)
  }
  const editSelectedText = (value) => {
    if (!selected) return
    editingTextIdRef.current = selected.id
    textDraftRef.current = value
    setEditingTextId(selected.id)
    setTextDraft(value)
    setItems(current => current.map(item => item.id === selected.id ? { ...item, text: value } : item))
  }
  const commitSelectedText = (value = textDraft) => {
    if (!selected) return
    setEditingTextId(null)
    editingTextIdRef.current = null
    updateSelected({ text: value })
  }
  const renderShape = (item, preview = false) => {
    const common = { 'data-board-item': preview ? undefined : true, onPointerDown: preview ? undefined : event => beginNoteDrag(event, item) }
    const stroke = selectedId === item.id && !preview ? '#ef402d' : '#202327'
    const strokeWidth = selectedId === item.id && !preview ? 5 : 2
    const fill = item.color || '#ef402d'
    if (item.shape === 'circle') return <ellipse key={item.id} {...common} cx={item.x + item.width / 2} cy={item.y + item.height / 2} rx={item.width / 2} ry={item.height / 2} fill={fill} fillOpacity=".18" stroke={stroke} strokeWidth={strokeWidth} />
    if (item.shape === 'triangle') return <polygon key={item.id} {...common} points={trianglePoints(item)} fill={fill} fillOpacity=".18" stroke={stroke} strokeWidth={strokeWidth} strokeLinejoin="round" />
    return <rect key={item.id} {...common} x={item.x} y={item.y} width={item.width} height={item.height} fill={fill} fillOpacity=".18" stroke={stroke} strokeWidth={strokeWidth} />
  }
  return <main className="whiteboard-page">{embedded ? <div className="cl-tool-status" role="status">{status}</div> : <header className="whiteboard-header"><button className="back navigation-back-button" onClick={onBack}>← <span>Studio</span></button><div className="brand"><img className="brand-logo" src="/images/build-lab-logo.png" alt="" width="36" height="36"/><span>BUILD LAB</span></div><strong>WHITEBOARD</strong><Dropdown dark label="Whiteboard organization" value={organization.id} onChange={onOrganization} options={organizations.map(item => ({ value: item.id, label: item.name }))} /><span>{status}</span></header>}<section className="whiteboard-shell"><aside className="whiteboard-tools"><span className="eyebrow"><i /> Shared planning</span><h1>{organization.name}</h1><p>Sketch mechanisms, drop sticky notes, and plan build ideas together.</p><div className="whiteboard-toolset"><button className={tool === 'select' ? 'active' : ''} onClick={() => setTool('select')}>Select</button><button className={tool === 'pen' ? 'active' : ''} onClick={() => setTool('pen')}>Pen</button><button className={tool === 'note' ? 'active' : ''} onClick={() => setTool('note')}>Sticky note</button><button className={tool === 'text' ? 'active' : ''} onClick={() => setTool('text')}>Text</button><button className={tool === 'rectangle' ? 'active' : ''} onClick={() => setTool('rectangle')}>Rectangle</button><button className={tool === 'circle' ? 'active' : ''} onClick={() => setTool('circle')}>Circle</button><button className={tool === 'triangle' ? 'active' : ''} onClick={() => setTool('triangle')}>Triangle</button></div><div className="whiteboard-swatches">{colors.map(item => <button key={item} className={color === item ? 'active' : ''} style={{ background: item }} aria-label={`Use ${item}`} onClick={() => { setColor(item); if (selected?.type === 'path' || selected?.type === 'text' || selected?.type === 'shape') updateSelected({ color: item }) }} />)}</div><button className="whiteboard-delete" disabled={!selectedId} onClick={removeSelected}>Delete selected</button><small>{items.length} whiteboard items • scroll the board in any direction</small></aside><section className="whiteboard-canvas"><div className="whiteboard-scroll"><svg ref={board} className="whiteboard-svg" width={boardSize.width} height={boardSize.height} viewBox={`0 0 ${boardSize.width} ${boardSize.height}`} onPointerDown={beginBoard} onPointerMove={moveBoard} onPointerUp={finishBoard} onPointerCancel={finishBoard}><defs><pattern id="whiteboard-grid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M 40 0 L 0 0 0 40" fill="none" stroke="#ddd9cf" strokeWidth="1" /></pattern></defs><rect width={boardSize.width} height={boardSize.height} fill="url(#whiteboard-grid)" />{items.map(item => item.type === 'note' ? <g data-board-item key={item.id} transform={`translate(${item.x} ${item.y})`} onPointerDown={event => beginNoteDrag(event, item)}><rect width={item.width} height={item.height} rx="0" fill={item.color || '#fff2a8'} stroke={selectedId === item.id ? '#ef402d' : '#d6c96e'} strokeWidth={selectedId === item.id ? 5 : 2} filter="drop-shadow(6px 8px 0 rgba(0,0,0,.12))" /><text x="16" y="28" fill="#202327" fontFamily="DM Mono, monospace" fontSize="18" fontWeight="700">{wrapLines(item.text || '').map((line, index) => <tspan x="16" dy={index ? 22 : 0} key={index}>{line || ' '}</tspan>)}</text><text x="16" y={item.height - 14} fill="#81763a" fontFamily="DM Mono, monospace" fontSize="12">{item.authorUsername}</text></g> : item.type === 'text' ? <text data-board-item key={item.id} x={item.x} y={item.y} fill={item.color || '#202327'} stroke={selectedId === item.id ? '#fff' : 'none'} strokeWidth="6" paintOrder="stroke" fontFamily="DM Mono, monospace" fontSize="34" fontWeight="800" onPointerDown={event => beginNoteDrag(event, item)}>{wrapLines(item.text || 'Text', 24, 6).map((line, index) => <tspan x={item.x} dy={index ? 40 : 0} key={index}>{line}</tspan>)}</text> : item.type === 'shape' ? renderShape(item) : <path data-board-item key={item.id} d={pathData(item.points || [])} fill="none" stroke={item.color || '#202327'} strokeWidth={selectedId === item.id ? (item.width || 5) + 5 : item.width || 5} strokeLinecap="round" strokeLinejoin="round" opacity={selectedId === item.id ? .88 : 1} onPointerDown={event => { event.stopPropagation(); setSelectedId(item.id) }} />)}{draft?.type === 'shape' ? renderShape(draft, true) : draft && <path d={pathData(draft.points)} fill="none" stroke={draft.color} strokeWidth={draft.width} strokeLinecap="round" strokeLinejoin="round" />}</svg></div>{!items.length && !draft && <div className="whiteboard-empty"><b>Plan the build together.</b><span>Choose Pen, Sticky note, Text, Rectangle, Circle, or Triangle.</span></div>}</section>{(selected?.type === 'note' || selected?.type === 'text') && <aside className="whiteboard-inspector"><span>{selected.type === 'note' ? 'SELECTED NOTE' : 'SELECTED TEXT'}</span><textarea value={editingTextId === selected.id ? textDraft : selected.text || ''} onFocus={() => { setEditingTextId(selected.id); editingTextIdRef.current = selected.id; setTextDraft(selected.text || ''); textDraftRef.current = selected.text || '' }} onChange={event => editSelectedText(event.target.value)} onBlur={event => commitSelectedText(event.target.value)} maxLength="240" /><button className="primary" onClick={() => commitSelectedText()}>Save text</button></aside>}</section></main>
}

function OrganizationChat({ organization, organizations, user, username, onOrganization, onBack , embedded = false }) {
  const [members, setMembers] = useState([])
  const [messages, setMessages] = useState([])
  const [recipientUid, setRecipientUid] = useState('everyone')
  const [text, setText] = useState('')
  const [chatError, setChatError] = useState('')
  const [retrySignal, setRetrySignal] = useState(0)
  const [meetings, setMeetings] = useState([])
  const messageEnd = useRef(null)
  useEffect(() => {
    setChatError('')
    const unsubscribe = watchOrganizationMembers(organization.id, setMembers, reason => setChatError(reason.message))
    return () => { if (typeof unsubscribe === 'function') unsubscribe() }
  }, [organization.id, retrySignal])
  useEffect(() => {
    setChatError('')
    const unsubscribe = watchOrganizationMessages(organization.id, setMessages, reason => setChatError(reason.message))
    return () => { if (typeof unsubscribe === 'function') unsubscribe() }
  }, [organization.id, retrySignal])
  useEffect(() => {
    const markPresence = () => setMemberPresence(organization.id, user, username, document.visibilityState === 'hidden' ? 'away' : 'available').catch(() => {})
    markPresence()
    document.addEventListener('visibilitychange', markPresence)
    return () => {
      document.removeEventListener('visibilitychange', markPresence)
      setMemberPresence(organization.id, user, username, 'away').catch(() => {})
    }
  }, [organization.id, user, username])
  useEffect(() => watchOrganizationMeetings(organization.id, setMeetings, () => {}), [organization.id])
  useEffect(() => { setRecipientUid('everyone') }, [organization.id])
  const channel = recipientUid === 'everyone' ? 'everyone' : `dm:${[user.uid, recipientUid].sort().join(':')}`
  const visible = messages.filter(message => message.channel === channel)
  useEffect(() => { messageEnd.current?.scrollIntoView({ block: 'end' }) }, [visible.length, channel])
  const recipient = members.find(member => member.uid === recipientUid)
  const send = async (event) => {
    event.preventDefault()
    if (!text.trim()) return
    setChatError('')
    try {
      await sendOrganizationMessage(organization.id, { channel, text: text.trim(), senderUid: user.uid, senderUsername: username })
      setText('')
    } catch (reason) { setChatError(reason.message) }
  }
  return <main className="chat-page">{embedded ? null : <header className="chat-header"><button className="back navigation-back-button" onClick={onBack}>← <span>Studio</span></button><div className="brand"><img className="brand-logo" src="/images/build-lab-logo.png" alt="" width="36" height="36"/><span>BUILD LAB</span></div><strong>CHAT</strong><span>{username}</span></header>}<div className="chat-layout"><aside className="chat-sidebar"><span className="chat-sidebar-label">CLASSROOM</span><Dropdown dark label="Classroom" value={organization.id} onChange={onOrganization} options={organizations.map(item => ({ value: item.id, label: item.name }))} /><div className="chat-sidebar-section"><span className="chat-sidebar-label">CHANNELS</span><button className={recipientUid === 'everyone' ? 'active' : ''} onClick={() => setRecipientUid('everyone')}><b>#</b><span>everyone<small>All class members</small></span></button></div><div className="chat-sidebar-section chat-people"><span className="chat-sidebar-label">DIRECT MESSAGES</span>{members.filter(member => member.uid !== user.uid).map(member => { const status = memberStatus(member, meetings); return <button className={recipientUid === member.uid ? 'active' : ''} key={member.uid} onClick={() => setRecipientUid(member.uid)}><i>{member.username.slice(0, 1).toUpperCase()}<StatusIndicator status={status} /></i><span>{member.username}<small>{member.role === 'owner' ? 'Class owner' : 'Member'}</small></span></button> })}{members.length <= 1 && <small className="chat-no-members">Other members will appear here.</small>}</div></aside><section className="chat-main"><header><div><span>{recipientUid === 'everyone' ? '#' : '@'}</span><h1>{recipientUid === 'everyone' ? 'everyone' : recipient?.username || 'Direct message'}</h1></div><p>{recipientUid === 'everyone' ? `Messages visible to everyone in ${organization.name}` : `Private conversation with ${recipient?.username || 'this member'}`}</p></header>{chatError && <div className="chat-error"><span>{chatError.includes('permission') ? 'Chat access was denied. Deploy the current Firestore rules, then retry.' : chatError}</span><button onClick={() => setRetrySignal(value => value + 1)}>Retry</button></div>}<div className="chat-message-list">{visible.map((message, index) => { const previous = visible[index - 1]; const grouped = previous?.senderUid === message.senderUid; const sender = members.find(member => member.uid === message.senderUid) ?? { uid: message.senderUid, presence: 'away' }; return <article className={grouped ? 'grouped' : ''} key={message.id}>{!grouped && <i>{message.senderUsername?.slice(0, 1).toUpperCase()}<StatusIndicator status={memberStatus(sender, meetings)} /></i>}<div>{!grouped && <header><strong>{message.senderUsername}</strong><small>{message.createdAt?.toDate?.().toLocaleString() || 'Sending…'}</small></header>}<p>{message.text}</p></div></article>})}{!visible.length && <div className="chat-empty"><b>{recipientUid === 'everyone' ? '#' : '@'}</b><h2>{recipientUid === 'everyone' ? 'Start the conversation.' : `Message ${recipient?.username || 'this member'}.`}</h2><p>{recipientUid === 'everyone' ? `This is the beginning of ${organization.name}'s everyone channel.` : 'This conversation is private between the two of you.'}</p></div>}<div ref={messageEnd} /></div><form className="chat-compose" onSubmit={send}><input autoFocus value={text} onChange={event => setText(event.target.value)} maxLength="2000" placeholder={recipientUid === 'everyone' ? `Message #everyone` : `Message @${recipient?.username || 'member'}`} /><button className="primary">Send</button></form></section></div></main>
}

function StartMeetingPage({ organization, organizations, user, username, onOrganization, onJoin, onBack , embedded = false }) {
  const [members, setMembers] = useState([])
  const [selected, setSelected] = useState([])
  const [status, setStatus] = useState('')
  useEffect(() => watchOrganizationMembers(organization.id, next => { setMembers(next.filter(member => member.uid !== user.uid)); setSelected([]) }, reason => setStatus(reason.message)), [organization.id, user.uid])
  const toggle = (uid) => setSelected(current => current.includes(uid) ? current.filter(item => item !== uid) : [...current, uid])
  const start = async () => {
    const invitees = members.filter(member => selected.includes(member.uid))
    if (!invitees.length) return
    setStatus('Calling...')
    try {
      const meetingId = await createMeeting(organization.id, { uid: user.uid, username }, invitees)
      onJoin({ organizationId: organization.id, meetingId })
    } catch (reason) { setStatus(reason.message) }
  }
  return <main className="meeting-start-page">{embedded ? null : <header className="meeting-header"><button className="back navigation-back-button" onClick={onBack}>← <span>Studio</span></button><div className="brand"><img className="brand-logo" src="/images/build-lab-logo.png" alt="" width="36" height="36"/><span>BUILD LAB</span></div><strong>START MEETING</strong><Dropdown dark label="Meeting organization" value={organization.id} onChange={onOrganization} options={organizations.map(item => ({ value: item.id, label: item.name }))} /></header>}<section className="meeting-start"><span className="eyebrow"><i /> Build Lab meetings</span><h1>Call your team.</h1><p>Choose one person for a quick call, or multiple people for a group meeting.</p><div className="meeting-member-grid">{members.map(member => <button className={selected.includes(member.uid) ? 'selected' : ''} key={member.uid} onClick={() => toggle(member.uid)}><i>{member.username.slice(0, 1).toUpperCase()}</i><strong>{member.username}</strong><span>{selected.includes(member.uid) ? 'Selected' : 'Click to invite'}</span></button>)}{!members.length && <p className="studio-empty">Other class members will appear here.</p>}</div><button className="primary" disabled={!selected.length} onClick={start}>{selected.length > 1 ? `Start meeting with ${selected.length}` : 'Call selected person'}</button>{status && <output>{status}</output>}</section></main>
}

function MeetingRoom({ organization, meetingId, user, username, onLeave , embedded = false }) {
  const [meeting, setMeeting] = useState(null)
  const [messages, setMessages] = useState([])
  const [text, setText] = useState('')
  const [localStream, setLocalStream] = useState(null)
  const [screenStream, setScreenStream] = useState(null)
  const [remoteStreams, setRemoteStreams] = useState({})
  const [peerStatuses, setPeerStatuses] = useState({})
  const [peerErrors, setPeerErrors] = useState({})
  const [muted, setMuted] = useState(false)
  const [cameraOff, setCameraOff] = useState(()=>isVRPath(location.pathname))
  const [error, setError] = useState('')
  const peers = useRef(new Map())
  const connectionTimers = useRef(new Map())
  const pendingCandidates = useRef(new Map())
  const signalQueue = useRef(null)
  const signalSince = useRef(Date.now() - 5000)
  const greetedPeers = useRef(new Set())
  if (!signalQueue.current) signalQueue.current = createSignalQueue()
  const cameraTrack = useRef(null)
  const mediaLifetime = useRef({local:null,screen:null,controller:null})
  mediaLifetime.current.local=localStream
  mediaLifetime.current.screen=screenStream
  useEffect(()=>()=>{
    mediaLifetime.current.controller?.abort()
    mediaLifetime.current.local?.getTracks().forEach(track=>track.stop())
    mediaLifetime.current.screen?.getTracks().forEach(track=>track.stop())
    peers.current.forEach(peer=>peer.close());peers.current.clear()
    connectionTimers.current.forEach(timer=>window.clearTimeout(timer));connectionTimers.current.clear()
    pendingCandidates.current.clear()
  },[])
  useEffect(() => watchOrganizationMeetings(organization.id, meetings => setMeeting(meetings.find(item => item.id === meetingId) ?? null), reason => setError(reason.message)), [organization.id, meetingId])
  useEffect(() => watchMeetingMessages(organization.id, meetingId, setMessages, reason => setError(reason.message)), [organization.id, meetingId])
  useEffect(() => {
    let live = true
    const controller=new AbortController()
    let ownedStream=null
    const openMedia = async () => {
      await updateMeetingParticipant(organization.id, meetingId, user.uid, { uid: user.uid, username, status: 'accepted' })
      await markMeetingActive(organization.id, meetingId)
      if(!live)return
      if (!navigator.mediaDevices?.getUserMedia) {
        setLocalStream(new MediaStream())
        setError('This browser did not expose camera/microphone access. Joined chat-only.')
        return
      }
      try {
        const stream = await requestMeetingMedia(navigator.mediaDevices,{ audio: true, video: isVRPath(location.pathname) ? false : { width: { ideal: 960 }, height: { ideal: 540 } } },{signal:controller.signal})
        if (!live) { stream.getTracks().forEach(track => track.stop()); return }
        ownedStream=stream
        cameraTrack.current = stream.getVideoTracks()[0] ?? null
        setLocalStream(stream)
      } catch (videoReason) {
        if(!live)return
        try {
          const stream = await requestMeetingMedia(navigator.mediaDevices,{ audio: true, video: false },{signal:controller.signal})
          if (!live) { stream.getTracks().forEach(track => track.stop()); return }
          ownedStream=stream
          setLocalStream(stream)
          setCameraOff(true)
          setError('Camera was slow or blocked, so you joined with microphone only.')
        } catch {
          if (!live) return
          setLocalStream(new MediaStream())
          setCameraOff(true)
          setMuted(true)
          setError(`Camera or microphone blocked: ${videoReason.message}. Joined chat-only.`)
        }
      }
    }
    openMedia().catch(reason => {if(live)setError(reason.message)})
    return () => { live = false; controller.abort(); ownedStream?.getTracks().forEach(track=>track.stop()) }
  }, [meetingId, organization.id, user.uid, username])
  const peerName = (uid) => meeting?.participants?.[uid]?.username || 'Guest'
  const clearConnectionTimer = (peerUid) => {
    const timer = connectionTimers.current.get(peerUid)
    if (timer) window.clearTimeout(timer)
    connectionTimers.current.delete(peerUid)
  }
  const closePeer = (peerUid) => {
    clearConnectionTimer(peerUid)
    peers.current.get(peerUid)?.close()
    peers.current.delete(peerUid)
    pendingCandidates.current.delete(peerUid)
    setRemoteStreams(current => {
      const next = { ...current }
      delete next[peerUid]
      return next
    })
  }
  const ensurePeer = useCallback(async (peerUid, incomingNegotiationId) => {
    if (!localStream || peers.current.has(peerUid)) return peers.current.get(peerUid)
    if (!window.RTCPeerConnection) {
      setPeerStatuses(current => ({ ...current, [peerUid]: 'failed' }))
      setError('This browser does not expose WebRTC media calls. Meeting chat still works.')
      return null
    }
    const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] })
    pc.negotiationId = incomingNegotiationId || (user.uid < peerUid ? newId() : null)
    setPeerErrors(current => ({ ...current, [peerUid]: '' }))
    setPeerStatuses(current => ({ ...current, [peerUid]: 'connecting' }))
    const timer = window.setTimeout(() => {
      if (peers.current.get(peerUid) === pc && meetingPeerStatus(pc) !== 'connected') {
        setPeerStatuses(current => ({ ...current, [peerUid]: 'failed' }))
        setPeerErrors(current => ({ ...current, [peerUid]: callConnectionMessage(pc) }))
      }
    }, 45000)
    connectionTimers.current.set(peerUid, timer)
    const audioTrack=localStream.getAudioTracks()[0]
    pc.addTransceiver(audioTrack||'audio',{direction:'sendrecv',...(audioTrack?{streams:[localStream]}:{})})
    const videoTrack = screenStream?.getVideoTracks()[0] ?? localStream.getVideoTracks()[0]
    pc.videoSender=pc.addTransceiver(videoTrack||'video',{direction:'sendrecv',...(videoTrack?{streams:[screenStream||localStream]}:{})}).sender
    pc.createDataChannel('build-lab-call')
    pc.onicecandidate = event => { if (event.candidate && peers.current.get(peerUid) === pc) sendMeetingSignal(organization.id, meetingId, { from: user.uid, to: peerUid, type: 'candidate', negotiationId: pc.negotiationId, candidate: event.candidate.toJSON?.() ?? event.candidate }).catch(reason => setError(`Could not send connection details: ${reason.message}`)) }
    const syncConnectionStatus = () => {
      if (peers.current.get(peerUid) !== pc) return
      const status = meetingPeerStatus(pc)
      if ([connected, failed, closed].includes(status)) clearConnectionTimer(peerUid)
      setPeerStatuses(current => ({ ...current, [peerUid]: status }))
      if (status === failed || status === disconnected) setPeerErrors(current => ({ ...current, [peerUid]: callConnectionMessage(pc) }))
    }
    pc.onconnectionstatechange = syncConnectionStatus
    pc.oniceconnectionstatechange = syncConnectionStatus
    pc.ontrack = event => {
      if (peers.current.get(peerUid) !== pc) return
      event.track.addEventListener('unmute', syncConnectionStatus)
      syncConnectionStatus()
      pc.receivedStream=collectRemoteTrack(pc.receivedStream||new MediaStream(),event.track)
      setRemoteStreams(current => ({ ...current, [peerUid]: new MediaStream(pc.receivedStream.getTracks()) }))
    }
    peers.current.set(peerUid, pc)
    if (user.uid < peerUid) {
      pc.offerReady = (async () => {
        const offer = await pc.createOffer()
        await pc.setLocalDescription(offer)
        await sendMeetingSignal(organization.id, meetingId, { from: user.uid, to: peerUid, type: 'offer', negotiationId: pc.negotiationId, description: offer })
      })()
      await pc.offerReady
    }
    return pc
  }, [localStream, screenStream, meetingId, organization.id, user.uid])
  useEffect(() => {
    if (!localStream || !meeting) return
    Object.values(meeting.participants || {}).filter(participant => participant.uid !== user.uid && participant.status === accepted).forEach(participant => {
      ensurePeer(participant.uid).catch(reason => { setError(reason.message); setPeerStatuses(current => ({...current, [participant.uid]: failed})) })
      // The answerer asks the designated offerer for a fresh offer after joining.
      if (user.uid > participant.uid && !greetedPeers.current.has(participant.uid)) {
        greetedPeers.current.add(participant.uid)
        sendMeetingSignal(organization.id, meetingId, {from:user.uid,to:participant.uid,type:retry}).catch(reason => { greetedPeers.current.delete(participant.uid); setError(reason.message) })
      }
    })
  }, [localStream, meeting, user.uid, ensurePeer])
  useEffect(() => {
    if (!localStream) return
    let live = true
    const unsubscribe = watchMeetingSignals(organization.id, meetingId, user.uid, signals => {
      signalQueue.current(currentMeetingSignals(signals, signalSince.current), async signal => {
      if (signal.type === 'retry') {
        if (user.uid < signal.from) { closePeer(signal.from); await ensurePeer(signal.from) }
        return
      }
      // Only offers may replace a connection. Late answers/candidates belong to
      // their original negotiation, never the connection created by Retry.
      let existing = peers.current.get(signal.from)
      if (signal.type === 'offer' && signal.negotiationId && existing?.negotiationId && existing.negotiationId !== signal.negotiationId) {
        const queued = pendingCandidates.current.get(signal.from) || []
        closePeer(signal.from); existing = null
        pendingCandidates.current.set(signal.from, queued.filter(item => item.negotiationId === signal.negotiationId))
      }
      if (signal.type === 'answer' && signal.negotiationId && existing?.negotiationId !== signal.negotiationId) return
      const pc = await ensurePeer(signal.from, signal.type === 'offer' ? signal.negotiationId : undefined)
      if (!pc || pc.signalingState === 'closed') return
      try {
        if (signal.type === 'offer') {
          if (pc.remoteDescription?.sdp === signal.description?.sdp) return
          pc.negotiationId = signal.negotiationId || pc.negotiationId
          await pc.setRemoteDescription(new RTCSessionDescription(signal.description))
          const queued = pendingCandidates.current.get(signal.from) ?? []
          pendingCandidates.current.delete(signal.from)
          await Promise.all(queued.filter(item => item.negotiationId === pc.negotiationId).map(item => pc.addIceCandidate(new RTCIceCandidate(item.candidate))))
          const answer = await pc.createAnswer()
          await pc.setLocalDescription(answer)
          await sendMeetingSignal(organization.id, meetingId, { from: user.uid, to: signal.from, type: 'answer', negotiationId: pc.negotiationId, description: answer })
        } else if (signal.type === 'answer') {
          if (!await applyMeetingAnswer(pc, signal.description, signal.negotiationId)) return
          const queued = pendingCandidates.current.get(signal.from) ?? []
          pendingCandidates.current.delete(signal.from)
          await Promise.all(queued.filter(item => item.negotiationId === pc.negotiationId).map(item => pc.addIceCandidate(new RTCIceCandidate(item.candidate))))
        } else if (signal.type === 'candidate' && signal.candidate) {
          if (pc.remoteDescription && signal.negotiationId === pc.negotiationId) await pc.addIceCandidate(new RTCIceCandidate(signal.candidate))
          else pendingCandidates.current.set(signal.from, [...(pendingCandidates.current.get(signal.from) ?? []), { negotiationId: signal.negotiationId, candidate: signal.candidate }].slice(-200))
        }
      } catch (reason) { if (live) { setError(reason.message); setPeerStatuses(current => ({...current, [signal.from]: 'failed'})); setPeerErrors(current => ({...current, [signal.from]: reason.message})) } }
      }, reason => { if (live) setError(reason.message) })
    }, reason => { if (live) setError(reason.message) })
    return () => { live = false; unsubscribe() }
  }, [organization.id, meetingId, user.uid, localStream, ensurePeer])
  const leave = async () => {
    localStream?.getTracks().forEach(track => track.stop())
    screenStream?.getTracks().forEach(track => track.stop())
    peers.current.forEach(peer => peer.close())
    connectionTimers.current.forEach(timer => window.clearTimeout(timer))
    peers.current.clear()
    connectionTimers.current.clear()
    pendingCandidates.current.clear()
    await updateMeetingParticipant(organization.id, meetingId, user.uid, { uid: user.uid, username, status: 'left' })
    onLeave()
  }
  const hangUp = async () => { await endMeeting(organization.id, meetingId); await leave() }
  const toggleMute = () => { localStream?.getAudioTracks().forEach(track => { track.enabled = muted }); setMuted(!muted) }
  const recoverCamera = async () => {
    mediaLifetime.current.controller?.abort()
    const controller=new AbortController();mediaLifetime.current.controller=controller
    try{
      const stream=await requestMeetingMedia(navigator.mediaDevices,{audio:false,video:{width:{ideal:960},height:{ideal:540}}},{signal:controller.signal})
      const track=stream.getVideoTracks()[0]
      if(!track)throw new Error('No camera track was returned.')
      try{if(!screenStream)await replaceOutgoingVideo(track)}catch(reason){stream.getTracks().forEach(t=>t.stop());throw reason}
      if(controller.signal.aborted){stream.getTracks().forEach(t=>t.stop());return}
      localStream?.getVideoTracks().forEach(t=>t.stop())
      cameraTrack.current=track
      setLocalStream(new MediaStream([...(localStream?.getAudioTracks()||[]),track]))
      setCameraOff(false);setError('')
    }catch(reason){if(reason.name!=='AbortError')setError(`Could not start camera: ${reason.message}`)}
  }
  const toggleCamera = () => {
    const tracks=localStream?.getVideoTracks().filter(track=>track.readyState==='live')||[]
    if(!tracks.length){recoverCamera();return}
    tracks.forEach(track=>{track.enabled=cameraOff});setCameraOff(!cameraOff)
  }
  const replaceOutgoingVideo = async (track) => {
    await Promise.all([...peers.current.values()].map(peer => peer.videoSender?.replaceTrack(track)))
  }
  const stopScreenShare = useCallback(async () => {
    const restoreTrack = cameraTrack.current ?? localStream?.getVideoTracks()[0] ?? null
    await replaceOutgoingVideo(restoreTrack)
    screenStream?.getTracks().forEach(track => track.stop())
    setScreenStream(null)
  }, [localStream, screenStream])
  const startScreenShare = async () => {
    if (screenStream) { await stopScreenShare(); return }
    if (!navigator.mediaDevices?.getDisplayMedia) { setError('Screen sharing is not available in this browser.'); return }
    try {
      const nextScreen = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false })
      const screenTrack = nextScreen.getVideoTracks()[0]
      if (!screenTrack) { nextScreen.getTracks().forEach(track => track.stop()); return }
      screenTrack.onended = async () => {
        await replaceOutgoingVideo(cameraTrack.current ?? localStream?.getVideoTracks()[0] ?? null)
        nextScreen.getTracks().forEach(track => track.stop())
        setScreenStream(null)
      }
      await replaceOutgoingVideo(screenTrack)
      setScreenStream(nextScreen)
    } catch (reason) {
      if (reason.name !== 'NotAllowedError') setError(`Screen sharing failed: ${reason.message}`)
    }
  }
  const send = async (event) => {
    event.preventDefault()
    if (!text.trim()) return
    await sendMeetingMessage(organization.id, meetingId, { text: text.trim(), senderUid: user.uid, senderUsername: username })
    setText('')
  }
  const retryPeer = async (peerUid) => {
    closePeer(peerUid)
    setPeerStatuses(current => ({ ...current, [peerUid]: 'connecting' }))
    try {
      await sendMeetingSignal(organization.id, meetingId, { from: user.uid, to: peerUid, type: 'retry' })
      await ensurePeer(peerUid)
    } catch (reason) { setError(reason.message); setPeerStatuses(current => ({...current, [peerUid]: 'failed'})) }
  }
  useEffect(()=>{
    if(!isVRPath(location.pathname))return
    updateVR({call:{meetingId,name:organization.name,streams:remoteStreams,participants:meeting?.participants||{},muted,error,messages,toggleMute,leave}})
  },[meetingId,organization.name,remoteStreams,meeting,muted,error,messages,localStream])
  useEffect(()=>()=>{if(isVRPath(location.pathname))updateVR({call:null})},[])
  const accepted = Object.values(meeting?.participants || {}).filter(participant => participant.status === 'accepted')
  return <main className="meeting-page">{embedded ? <div className="cl-call-actions"><button className="back navigation-back-button" onClick={leave}>Leave call</button><button className="meeting-end" onClick={hangUp}>End call</button></div> : <header className="meeting-header"><button className="back navigation-back-button" onClick={leave}>← <span>Leave</span></button><div className="brand"><img className="brand-logo" src="/images/build-lab-logo.png" alt="" width="36" height="36"/><span>BUILD LAB</span></div><strong>MEETING</strong><span>{organization.name}</span><button className="meeting-end" onClick={hangUp}>End</button></header>}<section className="meeting-layout"><div className="meeting-stage"><div className="meeting-grid">{screenStream && <MeetingVideo stream={screenStream} muted label={`${username}'s screen`} self screen />}{localStream ? <MeetingVideo stream={localStream} muted label={username} self cameraOff={cameraOff} onRetry={recoverCamera} /> : <article className="meeting-tile waiting"><i>{username.slice(0, 1).toUpperCase()}</i><strong>{username}</strong><span>Opening camera…</span></article>}{accepted.filter(participant => participant.uid !== user.uid).map(participant => remoteStreams[participant.uid] && peerStatuses[participant.uid] === 'connected' ? <MeetingVideo key={participant.uid} stream={remoteStreams[participant.uid]} label={peerName(participant.uid)} /> : <article className="meeting-tile waiting" key={participant.uid}><i>{peerName(participant.uid).slice(0, 1).toUpperCase()}</i><strong>{peerName(participant.uid)}</strong><span>{peerStatuses[participant.uid] === 'failed' || peerStatuses[participant.uid] === 'disconnected' ? (peerErrors[participant.uid] || 'Media disconnected. Try Retry media.') : 'Connecting media…'}</span>{<button className="meeting-retry" onClick={() => retryPeer(participant.uid)}>Retry media</button>}</article>)}</div>{error && <div className="meeting-error">{error}</div>}<div className="meeting-controls"><MeetingInvite organization={organization} meetingId={meetingId} meeting={meeting} user={user} username={username}/><button onClick={toggleMute}>{muted ? 'Unmute' : 'Mute'}</button><button onClick={toggleCamera}>{cameraOff ? 'Camera on' : 'Camera off'}</button><button className={screenStream ? 'sharing' : ''} onClick={startScreenShare}>{screenStream ? 'Stop sharing' : 'Share screen'}</button><button className="danger" onClick={hangUp}>Hang up</button></div></div><aside className="meeting-chat"><h2>Meeting chat</h2><div>{messages.map(message => <article key={message.id}><strong>{message.senderUsername}</strong><p>{message.text}</p></article>)}</div><form onSubmit={send}><input value={text} onChange={event => setText(event.target.value)} placeholder="Message the meeting..." /><button>Send</button></form></aside></section></main>
}

function MeetingCenter({ organizations, user, username, onJoin }) {
  const [meetings, setMeetings] = useState([])
  const [actionError, setActionError] = useState('')
  const organizationKey = organizations.map(o => o.id).sort().join(',')
  useEffect(() => {
    setMeetings([])
    const unsubs = organizations.map(organization => watchOrganizationMeetings(organization.id, next => setMeetings(current => [...current.filter(item => item.organizationId !== organization.id), ...next.map(item => ({ ...item, organization }))]), () => {}))
    return () => unsubs.forEach(unsub => typeof unsub === 'function' && unsub())
  }, [organizationKey])
  const nowSeconds = Date.now() / 1000
  const incoming = meetings.find(meeting => {
    const updatedSeconds = meeting.updatedAt?.seconds ?? meeting.createdAt?.seconds ?? nowSeconds
    return nowSeconds - updatedSeconds < 30 * 60 && meeting.status !== 'ended' && meeting.hostUid !== user.uid && meeting.participants?.[user.uid]?.status === 'ringing'
  })
  useEffect(() => {
    window.addEventListener("pointerdown", unlockCallAudio)
    window.addEventListener("keydown", unlockCallAudio)
    return () => { window.removeEventListener("pointerdown", unlockCallAudio); window.removeEventListener("keydown", unlockCallAudio) }
  }, [])
  const incomingKey = incoming ? `${incoming.organizationId}/${incoming.id}` : ""
  useEffect(()=>{if(incomingKey)window.dispatchEvent(new CustomEvent('vex-incoming-call',{detail:{id:incomingKey,type:'call',organizationId:incoming.organizationId,meetingId:incoming.id,title:`${incoming.hostUsername||'A classmate'} is calling`,message:incoming.organization?.name||'Incoming call'}}))},[incomingKey])
  useEffect(() => { if (incomingKey) return startCallRingtone() }, [incomingKey])
  useEffect(()=>{
    if(!isVRPath(location.pathname))return
    updateVR({incoming:incoming?{name:incoming.hostUsername,error:actionError,respond:async status=>{
      try{await updateMeetingParticipant(incoming.organizationId,incoming.id,user.uid,{uid:user.uid,username,status});if(status==='accepted')onJoin({organizationId:incoming.organizationId,meetingId:incoming.id})}catch(e){setActionError(e.message)}
    }}:null})
    return()=>updateVR({incoming:null})
  },[incomingKey,actionError,user.uid,username])
  if (!incoming) return null
  const respond = async status => {
    setActionError('')
    try {
      await updateMeetingParticipant(incoming.organizationId, incoming.id, user.uid, { uid: user.uid, username, status })
      if (status === 'accepted') onJoin({ organizationId: incoming.organizationId, meetingId: incoming.id })
    } catch (reason) { setActionError(reason.message) }
  }
  return <div className="incoming-call"><div><span>INCOMING CALL</span><h2>{incoming.participants?.[user.uid]?.invitedByUsername || incoming.hostUsername} is calling</h2><p>{incoming.organization?.name}</p>{actionError && <p role="alert">{actionError}</p>}</div><button onClick={() => respond('declined')}>Decline</button><button className="accept" onClick={() => respond('accepted')}>Accept</button></div>
}

function ExomakeStudio({ organizations, organizationIds, user, username, onBack }) {
  const memberships = organizations.filter(organization => organizationIds.includes(organization.id))
  const [organizationId, setOrganizationId] = useState(memberships[0]?.id || '')
  const [members, setMembers] = useState([])
  const [goal, setGoal] = useState('')
  const [rows, setRows] = useState([{ key: newId(), partId: parts[0]?.id || '', amount: '1' }])
  const [assigneeUid, setAssigneeUid] = useState('')
  const [status, setStatus] = useState('')
  useEffect(() => {
    if (!organizationId) { setMembers([]); return undefined }
    return watchOrganizationMembers(organizationId, nextMembers => {
      setMembers(nextMembers)
      setAssigneeUid(current => current || nextMembers[0]?.uid || '')
    }, reason => setStatus(reason.message))
  }, [organizationId])
  const partOptions = parts.map(part => ({ value: part.id, label: part.name }))
  const create = async (event) => {
    event.preventDefault()
    const assignee = members.find(member => member.uid === assigneeUid)
    if (!goal.trim() || !assignee) { setStatus('Choose a goal and a student.'); return }
    const limits = Object.fromEntries(rows.filter(row => row.partId && row.amount.trim()).map(row => {
      const part = parts.find(item => item.id === row.partId)
      return [row.partId, { partId: row.partId, partName: part?.name || row.partId, amount: row.amount.trim() }]
    }))
    const sandboxMode = Object.values(limits).some(limit => ['A∞', 'AINF', 'A-INFINITY'].includes(String(limit.amount).trim().toUpperCase())) ? 'none' : 'limited'
    await createExercise({ creatorUid: user.uid, creatorUsername: username, organizationId, organizationName: memberships.find(item => item.id === organizationId)?.name || '', assigneeUid: assignee.uid, assigneeUsername: assignee.username, goal: goal.trim(), limits, sandboxMode })
    setGoal(''); setRows([{ key: newId(), partId: parts[0]?.id || '', amount: '1' }]); setStatus(`Assigned to ${assignee.username}.`)
  }
  return <main className="exomake-page"><header className="exomake-header"><button className="back navigation-back-button" onClick={onBack}>← Studio</button><Brand /><strong>Exomake</strong></header><section className="exomake-inner"><span className="eyebrow"><i /> Exercise builder</span><h1>Make a VEX challenge.</h1><p>Set a goal, pick a student, and choose the allowed parts. Use <b>∞</b> for unlimited of one part, or <b>A∞</b> to remove the sandbox entirely.</p><form className="exomake-card" onSubmit={create}><label>Goal<textarea value={goal} onChange={event => setGoal(event.target.value)} rows="5" placeholder="Build a stable arm that can lift a beanbag..." required /></label><div className="exomake-two"><label>Classroom<Dropdown value={organizationId} onChange={value => { setOrganizationId(value); setAssigneeUid('') }} options={memberships.map(organization => ({ value: organization.id, label: organization.name }))} /></label><label>Who should take it?<Dropdown value={assigneeUid} onChange={setAssigneeUid} options={members.map(member => ({ value: member.uid, label: member.username }))} /></label></div><label>Part sandbox</label><div className="exomake-limits">{rows.map(row => <div key={row.key}><Dropdown value={row.partId} onChange={value => setRows(current => current.map(item => item.key === row.key ? { ...item, partId: value } : item))} options={partOptions} /><input value={row.amount} onChange={event => setRows(current => current.map(item => item.key === row.key ? { ...item, amount: event.target.value } : item))} placeholder="1, ∞, or A∞" /><button type="button" onClick={() => setRows(current => current.filter(item => item.key !== row.key))}>×</button></div>)}</div><button type="button" className="secondary" onClick={() => setRows(current => [...current, { key: newId(), partId: parts[0]?.id || '', amount: '1' }])}>+ Add part limit</button><button className="primary">Create exercise</button>{status && <output>{status}</output>}</form></section></main>
}

function WorkSection({ assignedExercises, createdExercises, exerciseError, onOpenExercise, onOpenSubmission, onAcceptExercise, onRejectExercise }) {
  const renderLimits = (exercise) => exercise.sandboxMode === 'none' ? <p className="exercise-limits">No sandbox: A∞</p> : <ul className="exercise-limits">{Object.values(exercise.limits || {}).map(limit => <li key={limit.partId}>{limit.amount} × {limit.partName}</li>)}</ul>
  return <section className="work-section"><span className="eyebrow"><i /> Work</span><h2>Exercises</h2>{exerciseError && <p className="issue-error">{exerciseError}</p>}<div className="exercise-columns"><div><h3>Assigned to you</h3>{assignedExercises.map(exercise => <article className={`exercise-card ${exercise.status}`} key={exercise.id}><header><strong>{exercise.goal}</strong><b>{exercise.status}</b></header><small>From {exercise.creatorUsername || 'someone'}</small>{renderLimits(exercise)}{exercise.status === 'rejected' && <p className="exercise-rejection">Rejected: {exercise.rejectionMessage}</p>}{['assigned', 'rejected'].includes(exercise.status) && <button className="exercise-open" type="button" onClick={() => onOpenExercise(exercise)}>Open exercise</button>}{exercise.status === 'submitted' && <p>Submitted: {exercise.submission?.projectName || 'project attached'}</p>}{exercise.status === 'accepted' && <p>Accepted.</p>}</article>)}{!assignedExercises.length && <p className="studio-empty">No exercises assigned yet.</p>}</div><div><h3>Review</h3>{createdExercises.map(exercise => <article className={`exercise-card ${exercise.status}`} key={exercise.id}><header><strong>{exercise.goal}</strong><b>{exercise.status}</b></header><small>For {exercise.assigneeUsername || 'student'}</small>{renderLimits(exercise)}{exercise.submission && <p>Submission: {exercise.submission.projectName || 'No project chosen'}{exercise.submission.message ? ` — ${exercise.submission.message}` : ''}</p>}{exercise.submission && <button className="exercise-open review" type="button" onClick={() => onOpenSubmission(exercise)}>Open submission</button>}{exercise.status === 'submitted' && <div className="exercise-actions"><button onClick={() => onAcceptExercise(exercise)}>Accept</button><button onClick={() => onRejectExercise(exercise)}>Reject</button></div>}{exercise.status === 'rejected' && <p className="exercise-rejection">Rejected: {exercise.rejectionMessage}</p>}</article>)}{!createdExercises.length && <p className="studio-empty">No exercises made yet.</p>}</div></div></section>
}

const DAY_MS = 24 * 60 * 60 * 1000
const toDateInput = (date) => new Date(date).toISOString().slice(0, 10)
const addDays = (date, days) => toDateInput(new Date(new Date(`${date}T00:00:00`).getTime() + days * DAY_MS))
const clampProgress = (value) => Math.max(0, Math.min(100, Number(value) || 0))
const ganttDefaultDraft = () => {
  const today = toDateInput(new Date())
  return { name: '', owner: '', start: today, end: addDays(today, 4), progress: 0, status: 'planned', dependsOn: '' }
}

function GanttStudio({ user, username }) {
  const storageKey = `vex-build-lab:gantt-redo:${user?.uid || username || 'guest'}`
  const [items, setItems] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || '[]')
      return Array.isArray(saved) ? saved : []
    } catch { return [] }
  })
  const [selectedId, setSelectedId] = useState(null)
  const [dayWidth, setDayWidth] = useState(48)
  const [draft, setDraft] = useState(() => ({ ...ganttDefaultDraft(), owner: username || '', kind: 'task' }))
  const drag = useRef(null)

  useEffect(() => { localStorage.setItem(storageKey, JSON.stringify(items)) }, [items, storageKey])

  const today = toDateInput(new Date())
  const normalized = items.map(item => ({
    kind: 'task',
    status: 'planned',
    owner: '',
    progress: 0,
    dependsOn: '',
    ...item,
    start: item.start || today,
    end: item.end || item.start || today,
    progress: clampProgress(item.progress),
  }))
  const selected = normalized.find(item => item.id === selectedId)
  const timeValues = normalized.flatMap(item => [new Date(`${item.start}T00:00:00`).getTime(), new Date(`${item.end}T00:00:00`).getTime()])
  const minTime = Math.min(new Date(`${today}T00:00:00`).getTime(), ...timeValues)
  const maxTime = Math.max(new Date(`${addDays(today, 14)}T00:00:00`).getTime(), ...timeValues)
  const timelineStart = toDateInput(new Date(minTime - DAY_MS * 2))
  const dayCount = Math.max(21, Math.ceil((maxTime - new Date(`${timelineStart}T00:00:00`).getTime()) / DAY_MS) + 3)
  const days = Array.from({ length: dayCount }, (_, index) => addDays(timelineStart, index))
  const columnFor = date => Math.round((new Date(`${date}T00:00:00`).getTime() - new Date(`${timelineStart}T00:00:00`).getTime()) / DAY_MS) + 1
  const todayColumn = columnFor(today)
  const statusMeta = {
    planned: ['Planned', '#717F99'],
    active: ['In progress', '#2f86ff'],
    blocked: ['Blocked', '#f33a2b'],
    done: ['Done', '#239451'],
  }
  const updateItem = (id, patch) => setItems(current => current.map(item => item.id === id ? { ...item, ...patch } : item))
  const removeItem = id => { setItems(current => current.filter(item => item.id !== id)); setSelectedId(current => current === id ? null : current) }
  const addItem = kind => {
    const name = draft.name.trim() || (kind === 'milestone' ? 'New milestone' : 'New task')
    const next = { ...draft, id: newId(), name, owner: draft.owner || username || '', kind, progress: kind === 'milestone' ? 100 : clampProgress(draft.progress), end: kind === 'milestone' ? draft.start : draft.end }
    setItems(current => [...current, next])
    setSelectedId(next.id)
    setDraft(current => ({ ...current, name: '', start: addDays(current.end, 1), end: addDays(current.end, 4), progress: 0, kind: 'task' }))
  }
  const shiftItem = (id, amount) => updateItem(id, { start: addDays(normalized.find(item => item.id === id)?.start || today, amount), end: addDays(normalized.find(item => item.id === id)?.end || today, amount) })
  const onDragStart = (event, task, mode) => {
    event.preventDefault()
    drag.current = { id: task.id, startX: event.clientX, mode, start: task.start, end: task.end }
    window.addEventListener('pointermove', onDragMove)
    window.addEventListener('pointerup', onDragEnd, { once: true })
  }
  const onDragMove = event => {
    if (!drag.current) return
    const delta = Math.round((event.clientX - drag.current.startX) / dayWidth)
    if (delta === 0) return
    const task = drag.current
    if (task.mode === 'move') updateItem(task.id, { start: addDays(task.start, delta), end: addDays(task.end, delta) })
    if (task.mode === 'start') updateItem(task.id, { start: addDays(task.start, delta) })
    if (task.mode === 'end') updateItem(task.id, { end: addDays(task.end, delta) })
  }
  const onDragEnd = () => {
    drag.current = null
    window.removeEventListener('pointermove', onDragMove)
  }
  const renderChart = () => <div className="plan-chart-wrap"><div className="plan-chart" style={{ '--plan-days': dayCount, '--plan-day': `${dayWidth}px` }}>
    <div className="plan-chart-head">
      <div className="plan-left-head">Task</div>
      <div className="plan-days-head">{days.map(date => <span key={date} className={date === today ? 'today' : ''}>{new Date(`${date}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>)}</div>
    </div>
    {normalized.map(task => {
      const start = Math.max(1, columnFor(task.start))
      const end = Math.max(start + 1, columnFor(task.end) + 1)
      const meta = statusMeta[task.status] || statusMeta.planned
      return <div className={`plan-row ${selectedId === task.id ? 'selected' : ''}`} key={task.id} onClick={() => setSelectedId(task.id)}>
        <button className="plan-row-info" type="button"><b>{task.name}</b><span><i style={{ background: meta[1] }} />{task.owner || 'Unassigned'} · {meta[0]}</span></button>
        <div className="plan-row-lane">
          {todayColumn >= 1 && todayColumn <= dayCount && <span className="plan-today-line" style={{ gridColumn: todayColumn }} />}
          {task.kind === 'milestone'
            ? <button type="button" className="plan-milestone" style={{ gridColumn: start }} onPointerDown={event => onDragStart(event, task, 'move')}>◆</button>
            : <button type="button" className="plan-bar" style={{ gridColumn: `${start} / ${end}`, background: meta[1] }} onPointerDown={event => onDragStart(event, task, 'move')}><span className="plan-resize start" onPointerDown={event => { event.stopPropagation(); onDragStart(event, task, 'start') }} /><em style={{ width: `${task.progress}%` }} /><strong>{task.name}</strong><span className="plan-resize end" onPointerDown={event => { event.stopPropagation(); onDragStart(event, task, 'end') }} /></button>}
        </div>
      </div>
    })}
    {!normalized.length && <div className="plan-empty">Add a task or milestone to start the chart.</div>}
  </div></div>
  return <section className={`planning-studio planning-studio-clean ${selected ? 'has-inspector' : 'no-inspector'}`}>
    <div className="planner-workspace">
      <header className="planner-top"><div><span className="eyebrow"><i /> Schedule</span><h2>Build plan</h2><p>A clean Gantt chart for planning robot work. Add tasks or milestones, then drag bars to move or resize dates.</p></div><div><button onClick={() => addItem('task')}>+ Task</button><button onClick={() => addItem('milestone')}>+ Milestone</button></div></header>
      <form className="plan-quick-add" onSubmit={event => { event.preventDefault(); addItem('task') }}>
        <input value={draft.name} onChange={event => setDraft(current => ({ ...current, name: event.target.value }))} placeholder="Task name" />
        <input value={draft.owner} onChange={event => setDraft(current => ({ ...current, owner: event.target.value }))} placeholder="Owner" />
        <input type="date" value={draft.start} onChange={event => setDraft(current => ({ ...current, start: event.target.value, end: current.end < event.target.value ? event.target.value : current.end }))} />
        <input type="date" value={draft.end} onChange={event => setDraft(current => ({ ...current, end: event.target.value }))} />
        <button>Add task</button>
      </form>
      <div className="plan-zoom"><span>Zoom</span><input type="range" min="32" max="80" value={dayWidth} onChange={event => setDayWidth(Number(event.target.value))} /></div>
      {renderChart()}
    </div>
    {selected && <aside className="plan-inspector"><button className="dialog-close" onClick={() => setSelectedId(null)}>×</button><span className="eyebrow"><i /> Selected</span><h3>{selected.name}</h3><label>Name<input value={selected.name} onChange={event => updateItem(selected.id, { name: event.target.value })} /></label><label>Owner<input value={selected.owner} onChange={event => updateItem(selected.id, { owner: event.target.value })} /></label><label>Status<Dropdown value={selected.status} onChange={value => updateItem(selected.id, { status: value })} options={Object.entries(statusMeta).map(([value, meta]) => ({ value, label: meta[0] }))} /></label><label>Progress<input type="range" min="0" max="100" value={selected.progress} onChange={event => updateItem(selected.id, { progress: clampProgress(event.target.value) })} /><span>{selected.progress}%</span></label><div className="plan-inspector-actions"><button onClick={() => shiftItem(selected.id, -1)}>-1D</button><button onClick={() => shiftItem(selected.id, 1)}>+1D</button><button onClick={() => removeItem(selected.id)}>Delete</button></div></aside>}
  </section>
}

function LegacyGanttStudio({ user, username }) {
  const storageKey = `vex-build-lab:gantt:${user?.uid || username || 'guest'}`
  const [tasks, setTasks] = useState(() => {
    try { return JSON.parse(localStorage.getItem(storageKey) || '[]') }
    catch { return [] }
  })
  const [activeView, setActiveView] = useState('Gantt')
  const [draft, setDraft] = useState(ganttDefaultDraft)
  const [selectedTaskId, setSelectedTaskId] = useState(null)
  const [zoom, setZoom] = useState(58)
  const dragTask = useRef(null)
  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify(tasks))
  }, [storageKey, tasks])
  const parseDay = value => new Date(`${value}T00:00:00`).getTime()
  const normalizedTasks = tasks.map(task => ({
    ...task,
    start: task.start || toDateInput(new Date()),
    end: task.end || task.start || toDateInput(new Date()),
    progress: clampProgress(task.progress),
  }))
  const selectedTask = normalizedTasks.find(task => task.id === selectedTaskId) || null
  const todayInput = toDateInput(new Date())
  const minTime = normalizedTasks.length ? Math.min(...normalizedTasks.map(task => parseDay(task.start)), parseDay(todayInput)) : parseDay(todayInput)
  const maxTime = normalizedTasks.length ? Math.max(...normalizedTasks.map(task => parseDay(task.end)), parseDay(addDays(todayInput, 21))) : parseDay(addDays(todayInput, 21))
  const timelineStart = minTime - DAY_MS
  const dayCount = Math.max(21, Math.ceil((maxTime - timelineStart) / DAY_MS) + 2)
  const days = Array.from({ length: dayCount }, (_, index) => new Date(timelineStart + index * DAY_MS))
  const statuses = ['planned', 'active', 'blocked', 'done']
  const updateDraft = patch => setDraft(current => ({ ...current, ...patch }))
  const addTaskFromDraft = (kind = 'task') => {
    const name = draft.name.trim() || (kind === 'story' ? 'New Story' : 'New Task')
    if (!name) return
    const start = draft.start || todayInput
    const end = parseDay(draft.end) < parseDay(start) ? start : draft.end
    const task = { ...draft, id: newId(), kind, name, owner: draft.owner.trim(), start, end, progress: clampProgress(draft.progress) }
    setTasks(current => [...current, task])
    setSelectedTaskId(task.id)
    setDraft(ganttDefaultDraft())
  }
  const addTask = event => {
    event.preventDefault()
    addTaskFromDraft('task')
  }
  const updateTask = (id, patch) => setTasks(current => current.map(task => {
    if (task.id !== id) return task
    const next = { ...task, ...patch }
    if (patch.progress !== undefined) next.progress = clampProgress(patch.progress)
    if (parseDay(next.end) < parseDay(next.start)) next.end = next.start
    return next
  }))
  const moveTask = (id, daysToMove) => setTasks(current => current.map(task => task.id === id ? { ...task, start: addDays(task.start, daysToMove), end: addDays(task.end, daysToMove) } : task))
  const deleteTask = id => {
    setTasks(current => current.filter(task => task.id !== id))
    if (selectedTaskId === id) setSelectedTaskId(null)
  }
  const beginTimelineDrag = (event, task, mode = 'move') => {
    event.preventDefault()
    event.stopPropagation()
    dragTask.current = { id: task.id, mode, x: event.clientX, start: task.start, end: task.end }
    const move = pointerEvent => {
      const drag = dragTask.current
      if (!drag) return
      const deltaDays = Math.round((pointerEvent.clientX - drag.x) / zoom)
      if (drag.mode === 'start') updateTask(drag.id, { start: addDays(drag.start, deltaDays) })
      else if (drag.mode === 'end') updateTask(drag.id, { end: addDays(drag.end, deltaDays) })
      else updateTask(drag.id, { start: addDays(drag.start, deltaDays), end: addDays(drag.end, deltaDays) })
    }
    const up = () => {
      dragTask.current = null
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up, { once: true })
  }
  const downloadPlan = () => {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), tasks }, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'vex-build-lab-gantt.json'
    link.click()
    URL.revokeObjectURL(url)
  }
  const renderGantt = () => <div className="gantt-board evergantt-board clean-gantt" style={{ '--gantt-days': dayCount, '--gantt-day-width': `${zoom}px` }}>
    <div className="gantt-head gantt-task-head">Task</div>
    <div className="gantt-date-row">{days.map(day => <span key={day.toISOString()}>{day.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>)}</div>
    {normalizedTasks.map(task => {
      const startCol = Math.max(1, Math.floor((parseDay(task.start) - timelineStart) / DAY_MS) + 1)
      const span = Math.max(1, Math.floor((parseDay(task.end) - parseDay(task.start)) / DAY_MS) + 1)
      return <div className={`gantt-chart-row ${selectedTaskId === task.id ? 'selected' : ''} ${task.kind === 'story' ? 'story' : ''}`} key={task.id}>
        <button type="button" className="gantt-list-name" onClick={() => setSelectedTaskId(task.id)}><span><input aria-label="Task name" value={task.name} onClick={event => event.stopPropagation()} onChange={event => updateTask(task.id, { name: event.target.value })} /><small>{task.kind === 'story' ? 'Story' : task.owner || 'Unassigned'}</small></span><i aria-hidden="true">×</i></button>
        <span className="gantt-lane" onClick={() => setSelectedTaskId(task.id)}>
          <span className={`gantt-bar ${task.status}`} style={{ gridColumn: `${startCol} / span ${span}` }} onPointerDown={event => beginTimelineDrag(event, task, 'move')}>
            <button type="button" aria-label="Move start" className="gantt-resize start" onPointerDown={event => beginTimelineDrag(event, task, 'start')} />
            <b>{task.name}</b><i style={{ width: `${task.progress}%` }} />
            <button type="button" aria-label="Move end" className="gantt-resize end" onPointerDown={event => beginTimelineDrag(event, task, 'end')} />
          </span>
        </span>
      </div>
    })}
    {!tasks.length && <p className="studio-empty gantt-empty">No tasks yet. Use + Task or + Story to start the chart.</p>}
  </div>
  const renderTasks = () => <div className="gantt-kanban">{statuses.map(status => <section key={status}><header><b>{status.replace('-', ' ')}</b><span>{normalizedTasks.filter(task => task.status === status).length}</span></header>{normalizedTasks.filter(task => task.status === status).map(task => <button type="button" key={task.id} onClick={() => { setSelectedTaskId(task.id); setActiveView('Gantt') }}><strong>{task.name}</strong><small>{task.owner || 'Unassigned'} • {task.start} → {task.end}</small></button>)}</section>)}</div>
  const renderCalendar = () => <div className="gantt-calendar">{days.slice(0, 35).map(day => {
    const date = toDateInput(day)
    const dayTasks = normalizedTasks.filter(task => parseDay(task.start) <= parseDay(date) && parseDay(task.end) >= parseDay(date))
    return <section key={date}><b>{day.toLocaleDateString(undefined, { day: 'numeric' })}</b>{dayTasks.slice(0, 3).map(task => <button type="button" key={task.id} className={task.status} onClick={() => setSelectedTaskId(task.id)}>{task.name}</button>)}</section>
  })}</div>
  const renderDashboard = () => <div className="gantt-summary-row">{statuses.map(status => <article key={status}><b>{normalizedTasks.filter(task => task.status === status).length}</b><span>{status}</span></article>)}<article><b>{normalizedTasks.length}</b><span>Total tasks</span></article></div>
  return <section className="gantt-studio">
    <div className="gantt-title-row">
      <div><span className="eyebrow"><i /> Planner</span><h2>Gantt chart</h2><p className="gantt-intro">Click a bar or task name to edit it. The chart stays clean until then.</p></div>
      <div className="gantt-actions"><button type="button" onClick={downloadPlan}>Export plan</button><button type="button" onClick={() => { setTasks([]); setSelectedTaskId(null) }} disabled={!tasks.length}>Clear chart</button></div>
    </div>
    <nav className="gantt-view-tabs" aria-label="Planner views">
      {['Dashboard', 'Gantt', 'Tasks', 'Calendar', 'Notes', 'Team'].map(label => <button key={label} type="button" className={label === activeView ? 'active' : ''} onClick={() => setActiveView(label)}>{label}</button>)}
    </nav>
    <div className="gantt-toolbar"><button type="button" onClick={downloadPlan}>▣ Export</button><label>Zoom <input type="range" min="42" max="96" value={zoom} onChange={event => setZoom(Number(event.target.value))} /></label><button type="button" onClick={() => setZoom(58)}>Fit</button><button type="button" onClick={() => addTaskFromDraft('story')}>+ Story</button><button type="button" className="primary" onClick={() => addTaskFromDraft('task')}>+ Task</button></div>
    <form className="gantt-quick-add" onSubmit={addTask}>
      <input value={draft.name} onChange={event => updateDraft({ name: event.target.value })} placeholder="Task name" />
      <input value={draft.owner} onChange={event => updateDraft({ owner: event.target.value })} placeholder="Owner" />
      <input type="date" aria-label="Start" value={draft.start} onChange={event => updateDraft({ start: event.target.value })} />
      <input type="date" aria-label="End" value={draft.end} onChange={event => updateDraft({ end: event.target.value })} />
    </form>
    {activeView === 'Dashboard' && renderDashboard()}
    {activeView === 'Gantt' && renderGantt()}
    {activeView === 'Tasks' && renderTasks()}
    {activeView === 'Calendar' && renderCalendar()}
    {activeView === 'Notes' && <div className="gantt-empty-state"><h3>Notes</h3><p>Select a task to keep notes with that task, or use the task inspector after clicking a bar.</p></div>}
    {activeView === 'Team' && <div className="gantt-empty-state"><h3>Team</h3><p>Use the Owner field on tasks to assign work. Team scheduling stays compact like EverGantt.</p></div>}
    {selectedTask && <aside className="gantt-inspector" aria-label="Task settings">
      <button type="button" className="dialog-close" onClick={() => setSelectedTaskId(null)}>×</button>
      <span className="eyebrow"><i /> Task settings</span>
      <h3>{selectedTask.name}</h3>
      <label>Name<input value={selectedTask.name} onChange={event => updateTask(selectedTask.id, { name: event.target.value })} /></label>
      <label>Owner<input value={selectedTask.owner || ''} onChange={event => updateTask(selectedTask.id, { owner: event.target.value })} placeholder="Owner" /></label>
      <label>Status<select value={selectedTask.status} onChange={event => updateTask(selectedTask.id, { status: event.target.value })}><option value="planned">Planned</option><option value="active">Active</option><option value="blocked">Blocked</option><option value="done">Done</option></select></label>
      <div className="gantt-inspector-grid"><label>Start<input type="date" value={selectedTask.start} onChange={event => updateTask(selectedTask.id, { start: event.target.value })} /></label><label>End<input type="date" value={selectedTask.end} onChange={event => updateTask(selectedTask.id, { end: event.target.value })} /></label></div>
      <label>Progress<input type="range" min="0" max="100" value={selectedTask.progress} onChange={event => updateTask(selectedTask.id, { progress: event.target.value })} /><span>{selectedTask.progress}%</span></label>
      <label>Depends on<input value={selectedTask.dependsOn || ''} onChange={event => updateTask(selectedTask.id, { dependsOn: event.target.value })} /></label>
      <div className="gantt-inspector-actions"><button type="button" onClick={() => moveTask(selectedTask.id, -1)}>−1 day</button><button type="button" onClick={() => moveTask(selectedTask.id, 1)}>+1 day</button><button type="button" onClick={() => deleteTask(selectedTask.id)}>Delete</button></div>
    </aside>}
  </section>
}

const STORE_COLORS = [
  { label: 'Dark blue', hex: '#073763' },
  { label: 'Tan', hex: '#c9c3b4' },
  { label: 'White', hex: '#ffffff' },
  { label: 'Red', hex: '#e83f42' },
  { label: 'Yellow', hex: '#fff329' },
]
const STORE_QUANTITIES = [1, 2, 4, 8, 16, 32, 64]
const STORE_WEEKLY_JOB_CAPACITY = 2
const STORE_ACTIVE_JOB_STATUSES = new Set(['price-needed', 'priced', 'buy-requested'])
const storeTimeMillis = (value) => value?.toMillis?.() ?? (value?.seconds ? value.seconds * 1000 : typeof value === 'number' ? value : 0)
const storeWeekStartMillis = (date = new Date()) => {
  const start = new Date(date)
  start.setHours(0, 0, 0, 0)
  start.setDate(start.getDate() - start.getDay())
  return start.getTime()
}
const isCurrentStoreWeekJob = (hold) => {
  if (!STORE_ACTIVE_JOB_STATUSES.has(hold.status)) return false
  const time = storeTimeMillis(hold.createdAt) || storeTimeMillis(hold.updatedAt)
  return time >= storeWeekStartMillis()
}

function StoreStudio({ user, username, isAdmin, holds, savedPrices, storeError, purchaseHoldId, onClearPurchaseHold, onPutHold, onSetPrice, onResetSavedPrice, onBuyNow }) {
  const [query, setQuery] = useState('')
  const [savedPriceQuery, setSavedPriceQuery] = useState('')
  const [savedPriceCategory, setSavedPriceCategory] = useState('all')
  const [choices, setChoices] = useState({})
  const [priceInputs, setPriceInputs] = useState({})
  const [busy, setBusy] = useState('')
  const [message, setMessage] = useState('')
  const [purchaseHold, setPurchaseHold] = useState(null)
  const [openPart, setOpenPart] = useState(null)
  const visibleParts = storeParts.filter(part => `${part.name} ${part.category}`.toLowerCase().includes(query.toLowerCase()))
  const holdById = Object.fromEntries(holds.map(hold => [hold.id, hold]))
  const buyerHolds = holds.filter(hold => hold.buyerUid === user.uid)
  const adminQueue = holds.filter(hold => hold.status === 'price-needed' || hold.status === 'waitlisted')
  const weeklyJobCount = holds.filter(isCurrentStoreWeekJob).length
  const weeklyCapacityReached = weeklyJobCount >= STORE_WEEKLY_JOB_CAPACITY
  const savedPriceMap = Object.fromEntries(savedPrices.map(price => [price.id, price]))
  const savedPriceCategories = ['all', ...Array.from(new Set(savedPrices.map(price => price.category || 'Other'))).sort()]
  const filteredSavedPrices = savedPrices.filter(price => {
    const matchesCategory = savedPriceCategory === 'all' || (price.category || 'Other') === savedPriceCategory
    const haystack = `${price.partName || ''} ${price.color || ''} ${price.quantity || ''} ${price.price || ''}`.toLowerCase()
    return matchesCategory && haystack.includes(savedPriceQuery.toLowerCase())
  })
  useEffect(() => {
    if (!purchaseHoldId) return
    const hold = holdById[purchaseHoldId]
    if (hold) setPurchaseHold(hold)
    onClearPurchaseHold?.()
  }, [purchaseHoldId, holds])
  const choiceFor = (part) => choices[part.id] || { quantity: 1, color: STORE_COLORS[0] }
  const updateChoice = (part, patch) => setChoices(current => ({ ...current, [part.id]: { ...choiceFor(part), ...patch } }))
  const savedPriceFor = (part, choice) => savedPriceMap[storePriceKey({ partId: part.id, color: choice.color.label, quantity: choice.quantity })]
  const matchingHold = (part, choice) => buyerHolds.find(hold => hold.partId === part.id && hold.quantity === choice.quantity && hold.color === choice.color.label && hold.status !== 'buy-requested')
  const putHold = async (part) => {
    const choice = choiceFor(part)
    const savedPrice = savedPriceFor(part, choice)
    setBusy(`hold-${part.id}`); setMessage('')
    try {
      await onPutHold({ part, quantity: choice.quantity, color: choice.color, savedPrice, waitlisted: weeklyCapacityReached })
      setMessage(weeklyCapacityReached ? `Pre-order saved, but this week already has ${STORE_WEEKLY_JOB_CAPACITY} jobs. You are on the waitlist.` : savedPrice?.price ? `Saved price applied: ${choice.quantity} × ${part.name} in ${choice.color.label} is ${savedPrice.price}.` : `Asked an admin to price ${choice.quantity} × ${part.name} in ${choice.color.label}.`)
    } catch (reason) {
      setMessage(reason.message || 'Could not pre-order that item.')
    } finally {
      setBusy('')
    }
  }
  const setPrice = async (hold) => {
    setBusy(`price-${hold.id}`); setMessage('')
    try {
      await onSetPrice(hold, priceInputs[hold.id])
      setPriceInputs(current => ({ ...current, [hold.id]: '' }))
      setMessage(`Saved this price and sent it to ${hold.buyerUsername || 'the buyer'}.`)
    } catch (reason) {
      setMessage(reason.message || 'Could not set that price.')
    } finally {
      setBusy('')
    }
  }
  const resetPrice = async (price) => {
    setBusy(`reset-${price.id}`); setMessage('')
    try {
      await onResetSavedPrice(price.id)
      setMessage(`Reset saved price for ${price.quantity} × ${price.partName} in ${price.color}.`)
    } catch (reason) {
      setMessage(reason.message || 'Could not reset that saved price.')
    } finally {
      setBusy('')
    }
  }
  const buy = async () => {
    if (!purchaseHold) return
    setBusy(`buy-${purchaseHold.id}`)
    try {
      await onBuyNow(purchaseHold)
      setPurchaseHold(null)
    } catch (reason) {
      setMessage(reason.message || 'Could not start that purchase.')
    } finally {
      setBusy('')
    }
  }
  const productActions = (part, compact = false) => {
    const choice = choiceFor(part)
    const held = matchingHold(part, choice)
    const savedPrice = savedPriceFor(part, choice)
    const preOrderText = weeklyCapacityReached
      ? savedPrice?.price ? `Wait • ${savedPrice.price}` : 'Pre-order & wait'
      : savedPrice?.price ? `Buy now • ${savedPrice.price}` : 'Pre-order'
    const waitText = held?.price ? `Wait • ${held.price}` : 'Pre-order & wait'
    return <div className={compact ? 'store-product-actions compact' : 'store-product-actions'} onClick={event => event.stopPropagation()}>
      <label>Quantity<Dropdown label="Quantity" value={String(choice.quantity)} onChange={value => updateChoice(part, { quantity: Number(value) })} options={STORE_QUANTITIES.map(quantity => ({ value: String(quantity), label: String(quantity) }))} /></label>
      <div className="store-colors" aria-label="Color">{STORE_COLORS.map(color => <button key={color.label} title={color.label} aria-label={color.label} className={choice.color.label === color.label ? 'active' : ''} onClick={() => updateChoice(part, { color })}><span style={{ background: color.hex }} /></button>)}</div>
      {!held && savedPrice?.price && <p className="store-price">Saved price: {savedPrice.price}</p>}
      {held?.status === 'priced' ? <><p className="store-price">Price: {held.price}</p><button className="primary" onClick={() => setPurchaseHold(held)}>Buy now • {held.price}</button></> : held ? <button disabled>{held.status === 'waitlisted' || weeklyCapacityReached ? waitText : 'Waiting for price'}</button> : <button className="primary" disabled={busy === `hold-${part.id}`} onClick={() => putHold(part)}>{preOrderText}</button>}
    </div>
  }
  return <section className="store-studio">
    <p className="store-free-part"><strong>One free part</strong><span>You can get one part priced at 50¢ or less for free.</span></p>
    <div className="store-hero"><span className="eyebrow"><i /> Store</span><h2>Parts store</h2><p>Pre-order a part in the quantity and color you need. An admin prices it, then you can buy it after getting your parent.</p><p className={weeklyCapacityReached ? 'store-capacity full' : 'store-capacity'}>{Math.min(weeklyJobCount, STORE_WEEKLY_JOB_CAPACITY)} / {STORE_WEEKLY_JOB_CAPACITY} jobs booked this week{weeklyCapacityReached ? ' • new pre-orders will wait.' : ''}</p></div>
    {storeError && <p className="issue-error">{storeError}</p>}
    {message && <p className="store-message">{message}</p>}
    {isAdmin && <section className="store-admin"><h3>Pricing queue</h3>{adminQueue.map(hold => <article className="store-pricing-request" key={hold.id}><div><strong>{hold.quantity} × {hold.partName}</strong><span>{hold.color} • requested by {hold.buyerUsername || 'unknown user'}{hold.status === 'waitlisted' ? ' • waitlist' : ''}</span></div><input value={priceInputs[hold.id] || ''} onChange={event => setPriceInputs(current => ({ ...current, [hold.id]: event.target.value }))} placeholder="$ price" /><button className="primary" disabled={busy === `price-${hold.id}`} onClick={() => setPrice(hold)}>Save + send price</button></article>)}{!adminQueue.length && <p>No store items need pricing right now.</p>}<div className="store-saved-price-header"><div><h3>Saved price manager</h3><span>{savedPrices.length} saved combination{savedPrices.length === 1 ? '' : 's'}</span></div><input value={savedPriceQuery} onChange={event => setSavedPriceQuery(event.target.value)} placeholder="Search prices..." /><Dropdown dark label="Saved price category" value={savedPriceCategory} onChange={setSavedPriceCategory} options={savedPriceCategories.map(category => ({ value: category, label: category === 'all' ? 'All categories' : category }))} /></div><div className="store-saved-price-list">{filteredSavedPrices.map(price => <article className="store-saved-price-row" key={price.id}><div><strong>{price.partName}</strong><span>{price.category || 'Other'}</span></div><span>{price.quantity}×</span><span>{price.color}</span><strong>{price.price}</strong><button disabled={busy === `reset-${price.id}`} onClick={() => resetPrice(price)}>Reset</button></article>)}{!filteredSavedPrices.length && <p>{savedPrices.length ? 'No saved prices match that search.' : 'No saved prices yet.'}</p>}</div></section>}
    <div className="store-toolbar"><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search parts..." /><span>{visibleParts.length} parts</span></div>
    <div className="store-grid">{visibleParts.map(part => {
      return <article className="store-card" key={part.id} role="button" tabIndex="0" onClick={() => setOpenPart(part)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setOpenPart(part) } }}>
        {part.preview ? <img src={partPreviewUrl(part.preview)} alt="" /> : <div className="store-preview-placeholder">3D model unavailable</div>}
        <div><small>{part.category}</small><strong>{part.name}</strong></div>
        {productActions(part, true)}
      </article>
    })}</div>
    {openPart && <div className="dialog-backdrop store-product-backdrop" onClick={() => setOpenPart(null)}><section className="store-product-dialog" onClick={event => event.stopPropagation()}><button className="dialog-close" onClick={() => setOpenPart(null)}>×</button><div className="store-product-preview">{openPart.preview ? <img src={partPreviewUrl(openPart.preview)} alt="" /> : <div className="store-preview-placeholder large">3D model unavailable</div>}</div><div className="store-product-detail"><span className="eyebrow"><i /> {openPart.category}</span><h2>{openPart.name}</h2>{openPart.storeOnly && <p>This part is listed for ordering, but its matching 3D model is not available in the build workspace yet.</p>}<p>Choose the quantity and color, then pre-order this part so an admin can set the exact price.</p>{productActions(openPart)}</div></section></div>}
    {purchaseHold && <div className="dialog-backdrop"><section className="store-buy-dialog"><button className="dialog-close" onClick={() => setPurchaseHold(null)}>×</button><span className="eyebrow"><i /> Buy now</span><h2>Get your parent</h2><p>{purchaseHold.quantity} × {purchaseHold.partName} in {purchaseHold.color}</p><strong className="store-buy-price">{purchaseHold.price}</strong><p>Ask your parent to pay this amount to the coach through Venmo or Zelle.</p><button className="primary" disabled={busy === `buy-${purchaseHold.id}`} onClick={buy}>Parent is here — mark ready to buy</button></section></div>}
  </section>
}

function StudioNavIcon({ type }) {
  const common = { viewBox: '0 0 32 32', fill: 'none', stroke: 'currentColor', strokeWidth: '2.4', strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true' }
  if (type === 'notebook') return <svg {...common}><rect x="6" y="4" width="21" height="25" rx="2" /><path d="M11 4v25M16 11h7M16 17h7M16 23h5" /></svg>
  if (type === 'projects') return <svg {...common}><path d="M4 10.5h9l2.2 3H28v12H4z" /><path d="M4 10.5V7h8l2.2 3.5" /></svg>
  if (type === 'store') return <svg {...common}><path d="M8 12h18l-2 10H10z" /><path d="M11 12a5 5 0 0 1 10 0" /><circle cx="12" cy="26" r="1.4" fill="currentColor" stroke="none" /><circle cx="22" cy="26" r="1.4" fill="currentColor" stroke="none" /></svg>
  if (type === 'work') return <svg {...common}><rect x="7" y="5" width="18" height="23" rx="2" /><path d="M12 12h8M12 18h8M12 24h5" /><path d="m9.5 12 1.2 1.2 2.1-2.5M9.5 18l1.2 1.2 2.1-2.5" /></svg>
  if (type === 'organizations') return <svg {...common}><circle cx="16" cy="10" r="4" /><path d="M9 27v-2.5c0-3.4 3.1-6 7-6s7 2.6 7 6V27" /><circle cx="7.5" cy="14" r="3" /><circle cx="24.5" cy="14" r="3" /></svg>
  if (type === 'gantt') return <svg {...common}><path d="M5 8h22M5 16h22M5 24h22" /><rect x="8" y="6" width="7" height="4" rx="1" fill="currentColor" stroke="none" /><rect x="13" y="14" width="10" height="4" rx="1" fill="currentColor" stroke="none" /><rect x="9" y="22" width="15" height="4" rx="1" fill="currentColor" stroke="none" /></svg>
  if (type === 'code') return <svg {...common}><path d="m12 9-6 7 6 7" /><path d="m20 9 6 7-6 7" /><path d="m18 6-4 20" /></svg>
  if (type === 'call') return <svg {...common}><path d="M10.5 6.5 14 10l-2.5 4c1.5 3 3.5 5 6.5 6.5l4-2.5 3.5 3.5-1.2 4.5c-.3 1-1.2 1.7-2.3 1.7C12.2 27.7 4.3 19.8 4.3 10c0-1.1.7-2 1.7-2.3z" /></svg>
  if (type === 'whiteboard') return <svg {...common}><rect x="5" y="6" width="22" height="18" rx="2" /><path d="M9 24h14M12 28h8M10 12h9M10 17h6" /><path d="m21 17 3 3" /></svg>
  if (type === 'admin') return <svg {...common}><path d="M16 4 26 8v7c0 6.5-4.2 10.6-10 13-5.8-2.4-10-6.5-10-13V8z" /><path d="m12 16 2.6 2.6L20.5 12" /></svg>
  return <svg {...common}><circle cx="16" cy="16" r="9" /></svg>
}

function readAppRoute() { return parseAppRoute(window.location.pathname, window.location.search) }

function pushAppPath(path) {
  const target = isVRPath(window.location.pathname) ? vrPath(path) : window.location.pathname.startsWith('/testers') ? `/testers${path}` : path
  if(isVRPath(target)){window.history.pushState(null,'',target);return}
  const needsPythonIsolation=/^\/(?:testers\/)?(?:code|simulator|classroom\/code)(?:[/?#]|$)/.test(target)
  if(Boolean(window.crossOriginIsolated)!==needsPythonIsolation){window.location.assign(target);return}
  window.history.pushState(null, '', target)
}

function pushStudioPath(tab) {
  const path = STUDIO_PATHS[tab]
  if (path && window.location.pathname !== path) pushAppPath(path)
}

function routeToken(value) {
  return String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, '')
}

function Studio({ embedded = false, projectsLoading = false, projects, projectError = '', usedBytes, issues, issueError, notifications, assignedExercises, createdExercises, exerciseError, exomakeEnabled, isAdmin, organizations, organizationIds, user, username, storeHolds, storePrices, storeError, initialTab = 'projects', onOrganizationsChanged, onOpenCode, onOpenClassroom, onOpenExomake, onOpenChat, onOpenWhiteboard, onOpenMeeting, onOpenExercise, onOpenSubmission, onAcceptExercise, onRejectExercise, onFixIssue, onAddChangelog, onDismissNotification, onPutStoreHold, onSetStorePrice, onResetStorePrice, onBuyStoreHold, onCreate, onOpen, onRename, onDelete, onLogout }) {
  const [name, setName] = useState('')
  const [studioTab, setStudioTab] = useState(initialTab)
  const [showOrganization, setShowOrganization] = useState(false)
  const [organizationName, setOrganizationName] = useState('')
  const [createdCode, setCreatedCode] = useState('')
  const [organizationError, setOrganizationError] = useState('')
  const [showJoinOrganization, setShowJoinOrganization] = useState(false)
  const [joinOrganizationId, setJoinOrganizationId] = useState('')
  const [joinCode, setJoinCode] = useState('')
  const [joinError, setJoinError] = useState('')
  const [changeTitle, setChangeTitle] = useState('')
  const [changeBody, setChangeBody] = useState('')
  const [changeStatus, setChangeStatus] = useState('')
  const [storePurchaseHoldId, setStorePurchaseHoldId] = useState('')
  useEffect(() => { setStudioTab(initialTab) }, [initialTab])
  const memberships = organizations.filter(organization => organizationIds.includes(organization.id))
  const availableOrganizations = organizations.filter(organization => !organizationIds.includes(organization.id))
  const tabList = [
    { id: 'classroom', label: 'Classroom', icon: 'organizations', action: onOpenClassroom },
    { id: 'code', label: 'Code', icon: 'code', action: onOpenCode },
    { id: 'projects', label: 'Projects', icon: 'projects', count: projects.length },
    { id: 'store', label: 'Store', icon: 'store', count: isAdmin ? storeHolds.filter(hold => hold.status === 'price-needed' || hold.status === 'buy-requested' || hold.status === 'waitlisted').length : storeHolds.filter(hold => hold.buyerUid === user.uid && hold.status === 'priced').length },
    ...(isAdmin ? [{ id: 'admin', label: 'Admin', icon: 'admin', count: issues.length }] : []),
  ]
  const submitChangelog = async (event) => {
    event.preventDefault()
    setChangeStatus('')
    try {
      await onAddChangelog({ title: changeTitle || 'Build Lab update', body: changeBody })
      setChangeTitle('')
      setChangeBody('')
      setChangeStatus('Added to changelog.')
    } catch (reason) {
      setChangeStatus(reason.message || 'Could not add that changelog entry.')
    }
  }
  const makeOrganization = async (event) => {
    event.preventDefault(); setOrganizationError('')
    try { const result = await createOrganization(organizationName, user, username); setCreatedCode(result.code); onOrganizationsChanged(result.organizationId) }
    catch (reason) { setOrganizationError(reason.message) }
  }
  const joinAnotherOrganization = async (event) => {
    event.preventDefault(); setJoinError('')
    if (!joinOrganizationId) { setJoinError('Choose an organization.'); return }
    if (!joinCode.trim()) { setJoinError('Enter its organization code.'); return }
    try {
      await joinOrganization(user, username, joinOrganizationId, joinCode)
      onOrganizationsChanged(joinOrganizationId)
      setShowJoinOrganization(false); setJoinOrganizationId(''); setJoinCode('')
    } catch (reason) { setJoinError(reason.message) }
  }
  const selectStudioTab = (tab) => {
    if (tab.disabled) return
    if (tab.action) {
      tab.action()
      return
    }
    setStudioTab(tab.id)
    pushStudioPath(tab.id)
  }
  return <main className={`studio ${embedded?'studio-embedded':''} ${['gantt', 'notebook'].includes(studioTab) ? 'studio-fullscreen-tab' : ''}`}><header className="studio-header"><Brand /><span>{(usedBytes / 1024 / 1024).toFixed(2)} MB of 1 GB</span>{exomakeEnabled && <button className="studio-exomake-button" onClick={onOpenExomake}>Exomake</button>}<button onClick={onLogout}>Log out</button></header><div className="studio-shell"><aside className="studio-tab-sidebar" aria-label="Studio sections"><GalleryTab />{tabList.map(tab => <button key={tab.id} title={tab.disabled ? `${tab.label} needs an organization` : tab.label} disabled={tab.disabled} className={studioTab === tab.id ? 'active' : ''} onClick={() => selectStudioTab(tab)}><strong aria-hidden="true"><StudioNavIcon type={tab.icon} /></strong><span>{tab.label}</span>{tab.id === 'classroom' && <b className="studio-beta-badge">BETA</b>}{tab.count !== undefined && <b>{tab.count}</b>}</button>)}</aside><section className="studio-inner">{notifications.filter(item => !item.read).map(notification => <article className="studio-notification" key={notification.id}><div><strong>{notification.title || 'Build Lab notification'}</strong><p>{notification.message || 'Something changed.'}</p>{notification.issueMessage && <small>“{notification.issueMessage}”</small>}</div><div className="studio-notification-actions">{notification.type === 'store-price-ready' && <button className="primary" onClick={() => { setStorePurchaseHoldId(notification.storeHoldId); setStudioTab('store'); pushStudioPath('store') }}>Buy now{notification.message?.match(/ is (.+)\.$/)?.[1] ? ` • ${notification.message.match(/ is (.+)\.$/)?.[1]}` : ''}</button>}<button onClick={() => onDismissNotification(notification.id)}>Dismiss</button></div></article>)}{studioTab === 'projects' && <div className="studio-project-area">{projectError&&<p className="account-error" role="alert">{projectError}</p>}<div className="studio-create-row"><form className="new-project" onSubmit={event => { event.preventDefault(); onCreate(name.trim() || 'Untitled Robot'); setName('') }}><input value={name} onChange={event => setName(event.target.value)} placeholder="New project name" /><button className="primary" disabled={projectsLoading}>+ Create project</button></form></div><div className="project-grid">{projects.map(project => <article key={`${project.ownerUid ?? user.uid}-${project.id}`}><button className="project-open" onClick={() => onOpen(project)}><span>{project.shared ? `SHARED BY ${project.ownerUsername || 'MEMBER'}` : 'VEX IQ PROJECT'}</span><strong>{project.name}</strong><small>{((project.sizeBytes ?? 0) / 1024).toFixed(1)} KB</small></button>{!project.shared && <ProjectRename project={project} onRename={onRename} />}{!project.shared && <button className="project-delete" onClick={() => onDelete(project.id)}>Delete</button>}</article>)}{projectsLoading&&<p role="status">Loading projects…</p>}{!projectsLoading && !projects.length && <p className="studio-empty">Create your first project to start building.</p>}</div></div>}{studioTab === 'store' && <StoreStudio user={user} username={username} isAdmin={isAdmin} holds={storeHolds} savedPrices={storePrices} storeError={storeError} purchaseHoldId={storePurchaseHoldId} onClearPurchaseHold={() => setStorePurchaseHoldId('')} onPutHold={onPutStoreHold} onSetPrice={onSetStorePrice} onResetSavedPrice={onResetStorePrice} onBuyNow={onBuyStoreHold} />}{studioTab === 'work' && <WorkSection assignedExercises={assignedExercises} createdExercises={createdExercises} exerciseError={exerciseError} onOpenExercise={onOpenExercise} onOpenSubmission={onOpenSubmission} onAcceptExercise={onAcceptExercise} onRejectExercise={onRejectExercise} />}{studioTab === 'organizations' && <section className="organization-list"><span className="eyebrow"><i /> Organizations</span><h2>Your organizations</h2>{memberships.map(organization => <article key={organization.id}><strong>{organization.name}</strong><span><button onClick={() => onOpenMeeting(organization.id)}>Call</button><button onClick={() => onOpenWhiteboard(organization.id)}>Whiteboard</button><button onClick={() => onOpenChat(organization.id)}>Chat</button></span></article>)}{!memberships.length && <p className="studio-empty">Join or create a classroom from the Projects tab.</p>}</section>}{studioTab === 'notebook' && <NotebookStudio user={user} username={username} projects={projects} />}{studioTab === 'gantt' && <GanttStudio user={user} username={username} />}{studioTab === 'admin' && isAdmin && <><AccessAdmin/><ModerationAdmin/><NotebookResponsesAdmin/><TutorialAdmin/><IssueAutomationAdmin issues={issues} issueError={issueError}/><section className="changelog-admin"><span className="eyebrow"><i /> Admin</span><h2>Add changelog entry</h2><form onSubmit={submitChangelog}><input value={changeTitle} onChange={event => setChangeTitle(event.target.value)} placeholder="Short change title" maxLength="90" /><textarea value={changeBody} onChange={event => setChangeBody(event.target.value)} placeholder="What changed?" rows="4" required /><button className="primary">Add change</button></form>{changeStatus && <p>{changeStatus}</p>}</section><section className="issue-inbox"><span className="eyebrow"><i /> Admin</span><h2>Issue inbox</h2>{issueError && <p className="issue-error">{issueError}</p>}{issues.map(issue => { const parsed = parseIssueFlags(issue.rawMessage || issue.message); const kind = issue.kind || parsed.kind; const priority = issue.priority || parsed.priority; return <article className={issue.status === 'fixed' ? 'fixed' : ''} key={issue.id}><div><strong>{issue.projectName || 'Unknown project'}</strong><span>Reported by {issue.reporterUsername || 'unknown user'}</span><div className="issue-flags">{kind && <b>{kind} error</b>}{priority && <b className="priority">{priority} priority</b>}</div></div><p>{issue.rawMessage ? issue.message : parsed.message}</p><div className="issue-actions"><small>{issue.createdAt?.toDate?.().toLocaleString() || 'Just now'}</small><button disabled={issue.status === 'fixed'} onClick={() => onFixIssue(issue)}>{issue.status === 'fixed' ? 'Fixed' : 'Mark fixed'}</button></div></article>})}{!issueError && !issues.length && <p className="studio-empty">No issues have been reported.</p>}</section></>}</section></div>{showOrganization && <div className="dialog-backdrop"><form className="organization-dialog" onSubmit={makeOrganization}><button type="button" className="dialog-close" onClick={() => setShowOrganization(false)}>×</button><span className="eyebrow"><i /> Team workspace</span><h2>New organization</h2>{createdCode ? <><p>Share this code with the people you want to invite. It is only shown now.</p><output>{createdCode}</output><button type="button" className="primary" onClick={() => copyText(createdCode)}>Copy code</button></> : <><label>Organization name<input autoFocus value={organizationName} onChange={event => setOrganizationName(event.target.value)} maxLength="60" /></label>{organizationError && <p className="account-error">{organizationError}</p>}<button className="primary">Create organization</button></>}</form></div>}{showJoinOrganization && <div className="dialog-backdrop"><form className="organization-dialog join-organization-dialog" onSubmit={joinAnotherOrganization}><button type="button" className="dialog-close" onClick={() => setShowJoinOrganization(false)}>×</button><span className="eyebrow"><i /> Join a team</span><h2>Join organization</h2><p>Choose an organization, then enter the code its owner shared with you.</p><label>Classroom<Dropdown label="Classroom" value={joinOrganizationId} onChange={value => { setJoinOrganizationId(value); setJoinError('') }} options={availableOrganizations.map(organization => ({ value: organization.id, label: organization.name }))} /></label><label>Classroom code<input autoFocus value={joinCode} onChange={event => setJoinCode(event.target.value.toUpperCase())} autoComplete="off" placeholder="Enter the classroom code" /></label>{joinError && <p className="account-error">{joinError}</p>}<button className="primary">Join organization</button></form></div>}</main>
}

function MainApp() {
  const [loginOpened,setLoginOpened]=useState(false)
  const [route, setRoute] = useState(() => readAppRoute())
  const [page, setPage] = useState(() => route.page)
  const [studioTab, setStudioTab] = useState(() => route.studioTab)
  const [user, setUser] = useState(undefined)
  const [projects, setProjects] = useState([])
  const [projectsLoading,setProjectsLoading]=useState(true)
  const [project, setProject] = useState(null)
  const [projectRouteError, setProjectRouteError] = useState('')
  const [username, setUsername] = useState('')
  const [organizations, setOrganizations] = useState([])
  const [organizationIds, setOrganizationIds] = useState([])
  const [chatOrganizationId, setChatOrganizationId] = useState(null)
  const [whiteboardOrganizationId, setWhiteboardOrganizationId] = useState(null)
  const [meetingOrganizationId, setMeetingOrganizationId] = useState(null)
  const [activeMeeting, setActiveMeeting] = useState(null)
  const [baseAdmin, setIsAdmin] = useState(false)
  const [testerAccess, setTesterAccess] = useState({ testers: [] })
  const [testerReady, setTesterReady] = useState(false)
  const testerMode = /^\/testers(?:\/|$)/.test(window.location.pathname)
  const isTester = isTesterIdentity(user, testerAccess)
  const isAdmin = baseAdmin || isTester
  const [issues, setIssues] = useState([])
  const [issueError, setIssueError] = useState('')
  const [changelogEntries, setChangelogEntries] = useState(bundledChangelog)
  const [changelogError, setChangelogError] = useState('')
  const [notifications, setNotifications] = useState([])
  const [storeHolds, setStoreHolds] = useState([])
  const [storePrices, setStorePrices] = useState([])
  const [storeError, setStoreError] = useState('')
  const [assignedExercises, setAssignedExercises] = useState([])
  const [createdExercises, setCreatedExercises] = useState([])
  const [exerciseError, setExerciseError] = useState('')
  const [exomakeEnabled, setExomakeEnabled] = useState(false)
  const [activeExercise, setActiveExercise] = useState(null)
  const [activeReviewExercise, setActiveReviewExercise] = useState(null)
  const [adminReady, setAdminReady] = useState(false)
  const [offline, setOffline] = useState(false)
  const navigate = path => { pushAppPath(path); window.dispatchEvent(new PopStateEvent('popstate')) }
  const openProject = (next, mode='build') => {setProject(next);navigate(projectPath(next.id,mode,next.shared?next.ownerUid:'')+(route.classroomId||route.classroomContext?`&class=${encodeURIComponent(route.classroomId||route.classroomContext)}`:''))}
  const go = (next) => {
    if(!testerMode){const paths={studio:'/build',home:'/',account:'/signin','code-studio':'/code'};if(paths[next]){navigate(paths[next]);return}}
    if (testerMode) {
      const paths = { studio: 'build', 'testers-home': '', 'code-studio': 'code', exomake: 'exomake', chat: 'chat', whiteboard: 'whiteboard', 'start-meeting': 'call', home: '' }
      if (next in paths) window.history.pushState(null, '', `/testers${paths[next] ? `/${paths[next]}` : ''}`)
    }
    if(next === 'studio'){setStudioTab('projects');setRoute({page:'studio',studioTab:'projects',chatChannel:''});if(!testerMode)pushStudioPath('projects')}
    if (!testerMode && next === 'home') pushAppPath('/')
    if(next==='workspace')setRoute({page:'workspace',studioTab:'projects',chatChannel:'',classroomContext:route.classroomId||route.classroomContext||''})
    setPage(next); window.scrollTo(0, 0)
  }
  useEffect(() => {
    setTesterAccess({ testers: [] }); setTesterReady(false)
    if (!user) return
    return watchTesterSettings(value => { setTesterAccess(value); setTesterReady(true) }, () => setTesterReady(true))
  }, [user])
  useEffect(() => {
    const handleRouteChange = () => {
      const rawRoute = readAppRoute()
      const memberIds=organizations.filter(o=>organizationIds.includes(o.id)||o.ownerUid===user?.uid).map(o=>o.id)
      const explicit=rawRoute.classroomId||rawRoute.classroomContext||new URLSearchParams(location.search).get('class')
      if(user&&adminReady&&memberIds.includes(explicit))rememberOrganization(localStorage,user.uid,explicit)
      const nextRoute=user&&adminReady?organizationRoute(rawRoute,location.pathname,location.search,readSavedOrganization(localStorage,user.uid),memberIds):rawRoute
      setRoute(nextRoute)
      setStudioTab(nextRoute.studioTab)
      setPage(nextRoute.page)
      window.scrollTo(0, 0)
    }
    handleRouteChange()
    window.addEventListener('popstate', handleRouteChange)
    return () => window.removeEventListener('popstate', handleRouteChange)
  }, [user,adminReady,organizations,organizationIds])
  useEffect(() => watchBuildLabSettings(settings => setOffline(Boolean(settings.offline)), () => setOffline(false)), [])
  useEffect(() => watchChangelog(items => { setChangelogEntries(mergeChangelog(items)); setChangelogError('') }, reason => setChangelogError(reason.message)), [])
  useEffect(() => watchOrganizations(setOrganizations), [])
  useEffect(() => { let generation=0,stopLoad=()=>{}; const unsubscribe=watchAuth(async next => {
    stopLoad();const token=++generation
    setProjectsLoading(Boolean(next))
    setUser(next)
    setAdminReady(false)
    if (!next) { setProjects([]); setUsername(''); setOrganizationIds([]); setChatOrganizationId(null); setWhiteboardOrganizationId(null); setMeetingOrganizationId(null); setActiveMeeting(null); setIsAdmin(false); setAdminReady(true); setIssues([]); setIssueError(''); setNotifications([]); setStoreHolds([]); setStorePrices([]); setStoreError(''); setAssignedExercises([]); setCreatedExercises([]); setExerciseError(''); setExomakeEnabled(false); setActiveExercise(null); setActiveReviewExercise(null); return }
    const load=loadSessionData({
      loadAccount:()=>loadAccount(next.uid),ensureIdentity:account=>ensureAccountIdentity(next,account),checkAdmin:account=>checkAdmin(next,account),
      loadProjects:()=>loadProjects(next.uid),
      onAccount:(account,admin)=>{setUsername(account?.username||'');setOrganizationIds(account?.organizationIds??[]);setIsAdmin(admin);setAdminReady(true);setIssues([]);setIssueError('');setExomakeEnabled(account?.exomake===true)},
      onProjects:items=>setProjects(current=>[...items,...current.filter(item=>item.shared)]),
      onProjectsError:error=>setProjectRouteError(error.message),onProjectsSettled:()=>setProjectsLoading(false),
      onError:error=>{if(token===generation){setProjectRouteError(error.message);setAdminReady(true)}}
    });stopLoad=load.cancel
  }); return()=>{generation++;stopLoad();unsubscribe()} }, [])
  useEffect(() => {
    if (!user || projectsLoading) return
    return watchProjectVisibility(user.uid, items=>setProjects(current=>[...items,...current.filter(item=>item.shared)]),
      error=>setProjectRouteError(error.message))
  },[user,projectsLoading])
  useEffect(() => user ? watchSharedProjects(user.uid, shared => setProjects(current => [...current.filter(item => !item.shared), ...shared])) : undefined, [user])
  useEffect(() => user ? watchNotifications(user.uid, setNotifications, () => setNotifications([])) : undefined, [user])
  useEffect(() => user ? watchStoreHolds(user, isAdmin, items => { setStoreHolds(items); setStoreError('') }, reason => setStoreError(reason.message.includes('permission') ? 'Store permission was denied. Deploy the current Firestore rules, then refresh.' : reason.message)) : undefined, [user, isAdmin])
  useEffect(() => user ? watchStorePrices(items => { setStorePrices(items); setStoreError('') }, reason => setStoreError(reason.message.includes('permission') ? 'Store saved-price permission was denied. Deploy the current Firestore rules, then refresh.' : reason.message)) : undefined, [user])
  useEffect(() => user ? watchAssignedExercises(user.uid, items => { setAssignedExercises(items); setExerciseError('') }, reason => setExerciseError(reason.message)) : undefined, [user])
  useEffect(() => user ? watchCreatedExercises(user.uid, items => { setCreatedExercises(items); setExerciseError('') }, reason => setExerciseError(reason.message)) : undefined, [user])
  useEffect(() => {
    if (!isAdmin) return undefined
    return watchIssues(items => { setIssues(items); setIssueError('') }, reason => setIssueError(reason.message.includes('permission') ? 'Issue inbox permission was denied. Deploy the current Firestore rules, then refresh.' : reason.message))
  }, [isAdmin, user?.uid])
  useEffect(()=>{
    if(!route.projectId || !user || !adminReady)return
    let active=true
    setProjectRouteError('')
    const owner=route.ownerUid||user.uid
    const found=projects.find(p=>p.id===route.projectId&&(p.ownerUid||user.uid)===owner)
    if(found){setProject(found);return}
    setProject(null)
    loadProject(owner,route.projectId).then(value=>{if(!active)return;if(!value)throw new Error('Project not found.');setProject({...value,shared:owner!==user.uid})}).catch(e=>{if(active)setProjectRouteError(e.message)})
    return()=>{active=false}
  },[route.projectId,route.ownerUid,user,adminReady,projects])
  const createProject = async (name) => { if(projectsLoading)return;setProjectRouteError(''); setActiveExercise(null); setActiveReviewExercise(null); const next = { id: newId(), name, data: { placed: [], activeStep: 0 } };try{const saved=await saveProject(user.uid,next,projects.filter(p=>!p.shared));next.sizeBytes=saved.sizeBytes;setProjects(current => [...current, next]);openProject(next)}catch(e){setProjectRouteError(e.message)} }

  useEffect(()=>{
    if(!isVRPath(location.pathname))return
    updateVR({shell:{user,username,projects,organizations:organizations.filter(o=>organizationIds.includes(o.id)||o.ownerUid===user?.uid),isAdmin,issues,assignedExercises,storeHolds,notifications,route,error:projectRouteError,
      openProject,createProject,navigate}})
  },[user,username,projects,organizations,organizationIds,isAdmin,issues,assignedExercises,storeHolds,notifications,route,projectRouteError])
  const putStoreHold = ({ part, quantity, color, savedPrice, waitlisted }) => createStoreHold({ user, username, part, quantity, color, savedPrice, waitlisted })
  const priceStoreHold = (hold, price) => setStoreHoldPrice(hold, price, user, username)
  const resetSavedStorePrice = (priceId) => resetStorePrice(priceId)
  const buyStoreHold = (hold) => requestStorePurchase(hold)
  const openExercise = (exercise) => {
    const exerciseProjectId = `exercise-${exercise.id}`
    const existing = projects.find(item => item.exerciseId === exercise.id || item.id === exerciseProjectId)
    const nextProject = existing || { id: exerciseProjectId, exerciseId: exercise.id, name: `Exercise: ${(exercise.goal || 'Build challenge').slice(0, 42)}${(exercise.goal || '').length > 42 ? '…' : ''}`, data: { placed: [], attachments: [], activeStep: 0, steps: [{ id: newId(), name: 'Exercise build' }], groups: [] } }
    if (!existing) setProjects(current => [...current, nextProject])
    setProject(nextProject)
    setActiveExercise(exercise)
    setActiveReviewExercise(null)
    go('workspace')
  }
  const openSubmission = async (exercise) => {
    const submission = exercise.submission || {}
    if (submission.projectData) {
      setProject({ id: submission.projectId || `review-${exercise.id}`, name: submission.projectName || 'Exercise submission', data: submission.projectData, shared: true, ownerUid: submission.ownerUid || exercise.assigneeUid || '', ownerUsername: submission.submittedByUsername || exercise.assigneeUsername || 'student' })
      setActiveExercise(null)
      setActiveReviewExercise(exercise)
      go('workspace')
      return
    }
    if (!submission.ownerUid || !submission.projectId) { setExerciseError('That exercise submission does not include a saved build. Ask the student to submit it again.'); return }
    try {
      const submittedProject = await loadProject(submission.ownerUid, submission.projectId)
      if (!submittedProject) throw new Error('The submitted project could not be found.')
      setProject({ ...submittedProject, name: submittedProject.name || submission.projectName || 'Exercise submission', shared: true, ownerUsername: submission.submittedByUsername || exercise.assigneeUsername || 'student' })
      setActiveExercise(null)
      setActiveReviewExercise(exercise)
      go('workspace')
    } catch (reason) {
      setExerciseError(reason.message || 'Could not open the submitted project.')
    }
  }
  const submitExerciseWork = async (exercise, submission) => {
    await submitExercise(exercise.id, { ...submission, submittedByUid: user.uid, submittedByUsername: username, submittedAtClient: Date.now() })
  }
  const rejectExerciseWork = async (exercise) => {
    const message = window.prompt('Why are you rejecting this exercise?')
    if (!message?.trim()) return
    await rejectExercise(exercise.id, message.trim())
  }
  if (testerMode && (user === undefined || (user && (!adminReady || !testerReady)))) return <TestersLogin loading />
  if (testerMode && !user) return <TestersLogin />
  if (testerMode && !isAdmin) return <TestersLogin denied onLogout={logoutUser} />
  const frame = content => <>{testerMode ? <TestersShell username={username} onLogout={logoutUser}>{content}</TestersShell> : content}</>
  if (testerMode && page === 'testers-home') return frame(<TestersHome key={user.uid} user={user} username={username} access={testerAccess} canManageAccess={baseAdmin} />)
  if (user === undefined || (user && !adminReady)) return <main className="account-page"><div className="account-card">Loading…</div></main>
  if (page === 'changelog') return <ChangelogPage entries={changelogEntries} error={changelogError} onBack={() => go('home')} />
  if (!user && (page === 'home' || (page === 'classroom' && location.pathname === '/' && !route.classroomId))) return <Home offline={offline} onEnter={() => {setLoginOpened(true);go('account')}} />
  if(!user&&route.whistleShop)return <WhistleShop/>
  if(!user&&studioTab==='gallery')return <Gallery/>
  if (!user && !loginOpened) return <Home offline={offline} onEnter={()=>setLoginOpened(true)}/>
  if (!user) return <Account offline={offline} organizations={organizations} onDone={(organizationId) => { if (organizationId) setOrganizationIds(current => current.includes(organizationId) ? current : [...current, organizationId]); if(page==='account'||page==='home')navigate('/') }} />
  const memberOrganizations = organizations.filter(organization => organizationIds.includes(organization.id)||organization.ownerUid===user.uid)
  if (page === 'docs') return frame(<DocsStudio user={user} username={username} projects={projects} organizations={memberOrganizations}/>)
  const routeChatOrganizationToken = routeToken(route.chatChannel.split('_')[0])
  const routeChatOrganization = routeChatOrganizationToken ? memberOrganizations.find(organization => routeToken(organization.name) === routeChatOrganizationToken || routeToken(organization.id) === routeChatOrganizationToken) : null
  const chatOrganization = memberOrganizations.find(organization => organization.id === chatOrganizationId) ?? routeChatOrganization ?? memberOrganizations[0]
  const whiteboardOrganization = memberOrganizations.find(organization => organization.id === whiteboardOrganizationId) ?? memberOrganizations[0]
  const meetingOrganization = memberOrganizations.find(organization => organization.id === meetingOrganizationId) ?? memberOrganizations[0]
  if (testerMode && ['chat', 'whiteboard', 'start-meeting'].includes(page) && !memberOrganizations.length) return frame(<div className="testers-home"><section className="testers-panel testers-settings-body"><h1>Choose your team.</h1><p>This tab is available. Join or create a classroom to use its shared spaces.</p><button onClick={() => navigateTesters('build')}>Open projects and organizations →</button></section></div>)


  if(page==='workspace'&&route.projectId&&(!adminReady||!project||project.id!==route.projectId))return frame(<main className="account-page"><div className="account-card"><h2>{projectRouteError?'Project unavailable':'Loading project…'}</h2>{projectRouteError&&<p role="alert">{projectRouteError}</p>}<button onClick={()=>navigate('/build')}>Back to projects</button></div></main>)


  if (page === 'meeting-room' && activeMeeting && meetingOrganization) return frame(<MeetingRoom organization={meetingOrganization} meetingId={activeMeeting.meetingId} user={user} username={username} onLeave={() => { setActiveMeeting(null); go('studio') }} />)
  if (page === 'workspace' && project) return frame(<TutorialGate user={user}><Workspace key={`${project.ownerUid ?? user.uid}-${project.id}-${activeExercise?.id || activeReviewExercise?.id || 'free'}`} project={project} mode={route.projectMode||'build'} onModeChange={mode=>openProject(project,mode)} user={user} username={username} organizations={organizations} organizationIds={organizationIds} exercise={activeExercise} reviewExercise={activeReviewExercise} onSubmitExercise={submitExerciseWork} onLiveSave={saved=>{setProject(current=>({...current,data:saved.data,sizeBytes:saved.sizeBytes}));setProjects(current=>current.map(p=>p.id===project.id&&(p.ownerUid??user.uid)===(project.ownerUid??user.uid)?{...p,...saved}:p))}} onShare={(organizationId, recipient) => shareProjectWithMember(user, username, project, organizationId, recipient)} onBack={() => { setActiveExercise(null); setActiveReviewExercise(null); if(route.classroomContext)navigate(classroomPath(route.classroomContext,'projects'));else go('studio') }} /></TutorialGate>)
  const usedBytes = projects.filter(item => !item.shared).reduce((sum, item) => sum + (item.sizeBytes ?? 0), 0)
  const fixIssue = async (issue) => {
    const issueId = typeof issue === 'string' ? issue : issue.id
    setIssueError('')
    try {
      await markIssueFixed(issue)
      setIssues(current => current.map(item => item.id === issueId ? { ...item, status: 'fixed', fixedAt: new Date() } : item))
    } catch (reason) {
      setIssueError(reason.message.includes('permission') ? 'Could not mark fixed because the deployed Firestore rules are stale. Deploy the current rules, then refresh.' : reason.message)
    }
  }
  const activeClass=memberOrganizations.find(o=>o.id===route.classroomId)
  const classTeacher=activeClass&&(activeClass.ownerUid===user.uid||(activeClass.teacherUids||[]).includes(user.uid))
  const effectiveTab=page==='classroom'?({exercises:'work'}[route.classroomTab]||route.classroomTab):studioTab
  const restrictedPersonal=['notebook','gantt','store','work','organizations'].includes(studioTab)||['chat','whiteboard','start-meeting','exomake'].includes(page)
  const personalContent = route.whistleShop?<WhistleShop embedded classroomId={activeClass?.id}/>:effectiveTab==='gallery'?<Gallery embedded projectId={route.galleryProjectId||''} navigate={navigate}/>:effectiveTab==='settings'?<WorkspaceSettings isAdmin={isAdmin}/>:page==='exomake'&&(exomakeEnabled||isAdmin)?<ExomakeStudio organizations={organizations} organizationIds={organizationIds} user={user} username={username} onBack={()=>navigate('/build')}/>:(page==='code-studio'||(activeClass&&route.classroomTab==='code'))?<CodeStudio username={username} onBack={()=>navigate('/build')}/>:<><Studio embedded projectsLoading={projectsLoading} projects={projects} projectError={projectRouteError} usedBytes={usedBytes} issues={issues} issueError={issueError} notifications={notifications} storeHolds={storeHolds} storePrices={storePrices} storeError={storeError} assignedExercises={assignedExercises} createdExercises={createdExercises} exerciseError={exerciseError} exomakeEnabled={exomakeEnabled || isAdmin} isAdmin={isAdmin} organizations={organizations} organizationIds={organizationIds} user={user} username={username} initialTab={effectiveTab} onOrganizationsChanged={organizationId => setOrganizationIds(current => current.includes(organizationId) ? current : [...current, organizationId])} onOpenClassroom={() => navigate('/classroom')} onOpenCode={() => { pushAppPath('/code'); go('code-studio') }} onOpenExomake={() => go('exomake')} onOpenChat={organizationId => { const organization = memberOrganizations.find(item => item.id === organizationId); pushAppPath(`/chat?channel=${encodeURIComponent(`${organization?.name || organizationId}_everyone`)}`); setChatOrganizationId(organizationId); go('chat') }} onOpenWhiteboard={organizationId => { pushAppPath('/whiteboard'); setWhiteboardOrganizationId(organizationId); go('whiteboard') }} onOpenMeeting={organizationId => { pushAppPath('/call'); setMeetingOrganizationId(organizationId); go('start-meeting') }} onOpenExercise={openExercise} onOpenSubmission={openSubmission} onAcceptExercise={exercise => acceptExercise(exercise.id)} onRejectExercise={rejectExerciseWork} onFixIssue={fixIssue} onAddChangelog={entry => addChangelogEntry({ ...entry, authorUsername: username })} onDismissNotification={async id => { setNotifications(current => current.map(item => item.id === id ? { ...item, read: true } : item)); await markNotificationRead(user.uid, id).catch(() => setNotifications(current => current.map(item => item.id === id ? { ...item, read: false } : item))) }} onPutStoreHold={putStoreHold} onSetStorePrice={priceStoreHold} onResetStorePrice={resetSavedStorePrice} onBuyStoreHold={buyStoreHold} onCreate={createProject} onOpen={item => { setActiveExercise(null); setActiveReviewExercise(null); openProject(item) }} onRename={async (id, name) => { await renameProject(user.uid, id, name); setProjects(current => current.map(item => !item.shared && item.id === id ? { ...item, name } : item)); setProject(current => current && !current.shared && current.id === id ? { ...current, name } : current) }} onDelete={async id => { await removeProject(user.uid, id); setProjects(current => current.filter(item => item.id !== id)) }} onLogout={async () => { await logoutUser(); setProjects([]); setProject(null); setActiveExercise(null); setActiveReviewExercise(null); setChatOrganizationId(null); setWhiteboardOrganizationId(null); setMeetingOrganizationId(null); setActiveMeeting(null); setNotifications([]); setAssignedExercises([]); setCreatedExercises([]); setExomakeEnabled(false); go('home') }} quota={USER_QUOTA_BYTES} />{activeClass&&route.classroomTab==='exercises'&&(classTeacher||isAdmin||exomakeEnabled)&&<ExomakeStudio organizations={[activeClass]} organizationIds={[activeClass.id]} user={user} username={username} onBack={()=>navigate(classroomPath(activeClass.id,'exercises'))}/ >}</>
  const openRepairBuild=async (id,roomId,assignmentId)=>{
    const puzzle=repairBuildById(id)
    if(!puzzle)throw new Error('This older schematic puzzle has been replaced. Open one of the new 3D previews in Work.')
    const projectId=`repair-${roomId}-${assignmentId||'preview'}-${id}`
    const existing=projects.find(p=>p.id===projectId&&!p.shared)
    if(existing){openProject(existing);return}
    const next={id:projectId,name:`${assignmentId?'3D challenge':'Private preview'}: ${puzzle.title}`,data:createRepairBuild(id,{roomId,assignmentId})}
    const saved=await saveProject(user.uid,next,projects.filter(p=>!p.shared));next.sizeBytes=saved.sizeBytes
    setProjects(current=>[...current,next]);setActiveExercise(null);setActiveReviewExercise(null);openProject(next)
  }
  const importClassProject=async build=>{const next={id:newId(),name:`${build.name||'Shared build'} (copy)`,data:build.data};const saved=await saveProject(user.uid,next,projects.filter(p=>!p.shared));next.sizeBytes=saved.sizeBytes;setProjects(current=>[...current,next]);openProject(next)}
  return frame(<Classroom user={user} username={username} isAdmin={isAdmin} exomakeEnabled={exomakeEnabled||isAdmin} organizations={organizations} organizationIds={organizationIds} projects={projects} route={route} navigate={navigate} onLogout={logoutUser} onImportProject={importClassProject} onOpenRepair={openRepairBuild} classContent={activeClass?personalContent:null} personalContent={route.whistleShop?personalContent:page==='classroom'||page==='home'?null:restrictedPersonal&&!route.whistleShop?<section className="cl-card"><h2>Choose a classroom</h2><p>Notebook, Plan, Store, Exercises, and Chat belong to a classroom.</p>{memberOrganizations.map(o=><p key={o.id}><button onClick={()=>navigate(classroomPath(o.id,({gantt:'plan',work:'exercises',organizations:'chat',whiteboard:'board'}[studioTab]||studioTab)))}>{o.name}</button></p>)}{!memberOrganizations.length&&<p>Join or create a classroom to use these tools. Projects and Code are available without one.</p>}<button onClick={()=>navigate('/')}>Your classrooms</button></section>:personalContent} onMembership={id=>setOrganizationIds(ids=>ids.includes(id)?ids:[...ids,id])} tools={{board:WhiteboardStudio,chat:OrganizationChat,call:StartMeetingPage,meeting:MeetingRoom,plan:GanttStudio}} />)

}

function RoutedApp() {
  const [locationKey,setLocationKey]=useState(()=>location.pathname+location.search)
  useEffect(()=>{const changed=()=>setLocationKey(location.pathname+location.search);window.addEventListener('popstate',changed);return()=>window.removeEventListener('popstate',changed)},[])
  const path = stripVRPath(locationKey.split('?')[0]).replace(/\/+$/, '')
  if(isVRPath(location.pathname))return <MainApp/>
  if (path === '/tut/newtools') return <NewToolsTutorial />
  if (path === '/form/notebook') return <NotebookForm />
  if (path === '/form/rate') return <RateForm />
  return <MainApp />
}
export default function App(){
 const content=<><RoutedApp/><MatchInvitations/><GlobalNotifications CallCenter={MeetingCenter}/></>
 return isVRPath(location.pathname)?<VRExperience>{content}</VRExperience>:content
}
