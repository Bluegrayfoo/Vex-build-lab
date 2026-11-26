import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import SnapPointEditor from './SnapPointEditor.jsx'
import {startReleaseUpdates} from './releaseUpdates'
import {startSeasonalTheme} from './seasonalTheme'
import './Halloween.css'
import HalloweenDecorations from './HalloweenDecorations'
import {startThemePreferences} from './themePreferences'

startReleaseUpdates()
startSeasonalTheme()
startThemePreferences()

const Root = new URLSearchParams(window.location.search).has('snap-editor') ? SnapPointEditor : App

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <HalloweenDecorations />
    <Root />
  </StrictMode>,
)
