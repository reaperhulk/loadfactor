// Small pieces of chrome shared by the menu and the game shell.
import { useSyncExternalStore } from 'react'
import { exportCurrentCareer, getStorageWarning, subscribe } from './session'

// Which build is running. Small, dim, and selectable, in the footer of the
// menu and of the game — the deployed page and the repo are otherwise
// impossible to line up by eye. A trailing "+" means the build was made from
// a working tree with uncommitted changes, so the hash alone would be a lie.
export function BuildStamp() {
  return (
    <span
      className="build-stamp"
      data-testid="build-stamp"
      title={`build ${__BUILD_SHA__} · ${__BUILD_TIME__}`}
    >
      {__BUILD_SHA__}
    </span>
  )
}

export function SaveWarning() {
  const warning = useSyncExternalStore(subscribe, getStorageWarning)
  if (!warning) return null
  return <aside role="alert" className="save-warning">{warning} <button onClick={() => {
    const text = exportCurrentCareer()
    if (!text) return
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url; a.download = 'loadfactor-career.json'; a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }}>Download career</button></aside>
}
