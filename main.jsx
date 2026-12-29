import {ReportContent} from './Moderation.jsx'
import LarpConnect from './LarpConnect.jsx'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import SnapPointEditor from './SnapPointEditor.jsx'
import {startReleaseUpdates} from './releaseUpdates'
import {startSeasonalTheme} from './seasonalTheme'
import './Halloween.css'
import './Christmas.css'
import ChristmasDecorations from './ChristmasDecorations'
import HalloweenDecorations from './HalloweenDecorations'
import {startThemePreferences} from './themePreferences'

startReleaseUpdates()
startSeasonalTheme()
startThemePreferences()

const Root = window.location.pathname.replace(/\/+$/, '') === '/auth/larp' ? LarpConnect : new URLSearchParams(window.location.search).has('snap-editor') ? SnapPointEditor : App

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <HalloweenDecorations />
    <ChristmasDecorations />
    <Root />
    <ReportContent />
  </StrictMode>,
)
