import { installDisplay } from './ui/display'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './ui/App'
import { Crash } from './ui/Crash'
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
    void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).then(async () => {
      if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return
      // After the first screen has everything it wants.
      await new Promise((done) => setTimeout(done, 5000))
      const worker = (await navigator.serviceWorker.ready).active, files = await fetch(`${import.meta.env.BASE_URL}assets.json`)
      if (files.ok) worker?.postMessage({ keep: await files.json() })
    }).catch(() => {
      // Online play and local saves remain available if offline installation fails.
    })
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Crash>
      <App />
    </Crash>
  </StrictMode>,
)
