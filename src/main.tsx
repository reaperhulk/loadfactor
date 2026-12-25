import { installDisplay } from './ui/display'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './ui/App'
import { installHarness } from './ui/harness'
import { installSounds } from './ui/sounds'
import './ui/styles.css'
import './ui/workspace.css'
import './ui/refinements.css'
import './ui/polish.css'
import './ui/menu.css'
import './ui/people.css'

installDisplay()
installHarness()
installSounds()

// Offline shell for the PWA — production only, dev servers stay uncached.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {
      // Online play and local saves remain available if offline installation fails.
    })
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
