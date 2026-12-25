// The last net. Anything that throws while drawing would otherwise leave an
// empty page. Every command is saved as it is given, so the way back is short.
import { Component, type ReactNode } from 'react'

// How browsers word a part of the game that would not download: usually a tab
// left open while a new version replaced the files it was built from.
const MISSING_PART = /dynamically imported module|module script failed|error loading dynamically|unable to preload/i

export class Crash extends Component<{ children: ReactNode }, { error: Error | null }> {
  override state: { error: Error | null } = { error: null }
  static getDerivedStateFromError(error: unknown): { error: Error } {
    return { error: error instanceof Error ? error : new Error(String(error)) }
  }
  override render(): ReactNode {
    const { error } = this.state
    if (!error) return this.props.children
    const stale = MISSING_PART.test(error.message)
    return (
      <main className="crash" data-testid="crash" role="alert">
        <h1>{stale ? 'This page has gone out of date' : 'The game has hit a fault'}</h1>
        <p>{stale ? (navigator.onLine ? 'A new version of Load Factor has landed since you opened it.' : 'You are offline, and this part of the game has not been downloaded yet.') : 'Sorry. Something went wrong while drawing the screen.'} Your career is saved up to your last decision.</p>
        <p><button className="primary-action" onClick={() => window.location.reload()}>{stale && navigator.onLine ? 'Load the new version' : 'Open it again'}</button></p>
        {!stale && <details><summary>What went wrong</summary><pre>{error.message}{'\n'}{`build ${__BUILD_SHA__}`}</pre></details>}
      </main>
    )
  }
}
