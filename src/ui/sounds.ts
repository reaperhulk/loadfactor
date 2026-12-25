// A tiny WebAudio synth for reward moments — no samples, just enveloped
// oscillators. Muting persists; the AudioContext is created lazily on the
// first user-gesture-driven event so autoplay policies stay happy.

import type { GameEvent } from '../engine'
import { viewSeat, subscribe, getSession } from './session'

const MUTE_KEY = 'loadfactor:muted:v1'

let muted = false
try {
  muted = localStorage.getItem(MUTE_KEY) === '1'
} catch {
  // storage unavailable — default unmuted
}

export { getAudioMix, setAudioMix, audioTheme } from './audioScore'
export { holdMusic } from './audioScore'
export { playCue }
import { muteScore, playCue, resumeScore, suspendScore, unlockScore } from './audioScore'

export function isMuted(): boolean { return muted }
export function setMuted(value: boolean): void {
  muted = value
  muteScore(value)
  if (!value) unlockScore()
  try { localStorage.setItem(MUTE_KEY, value ? '1' : '0') } catch { /* session-only preference */ }
}

function soundFor(events: GameEvent[]): string | null {
  // Loudest moment wins; one jingle per engine call.
  for (const e of events) {
    if (e.type === 'encore_ended') return 'victory'
    if (e.type === 'game_over') return e.result === 'won' ? 'victory' : 'defeat'
  }
  for (const e of events) {
    if (e.type === 'slots_granted' && e.airline === viewSeat()) return 'slots'
  }
  for (const e of events) {
    if (e.type === 'landmark_opened' && e.airline === viewSeat()) return 'slots'
    if (e.type === 'project_opened' && e.airline === viewSeat()) return 'slots'
    if ((e.type === 'pact_signed' || e.type === 'slots_bought') && e.airline === viewSeat()) return 'slots'
    if ((e.type === 'cartel_fined' || (e.type === 'pact_ended' && e.how === 'broken')) && e.airline === viewSeat()) return 'loss'
    if ((e.type === 'exec_hired' || e.type === 'exec_kept' || e.type === 'charter_taken' || e.type === 'airport_bought') && e.airline === viewSeat()) return 'slots'
    if (e.type === 'lot_sold' && e.bids.some((b) => b.airline === viewSeat())) return 'gavel'
    if (e.type === 'title_won' && e.airline === viewSeat()) return 'slots'
    if (e.type === 'title_won' && e.from === viewSeat()) return 'loss'
    if (e.type === 'base_opened' && e.airline === viewSeat()) return 'slots'
    if ((e.type === 'project_started' || e.type === 'base_founded') && e.airline === viewSeat()) return 'route'
    if (e.type === 'route_opened' && e.airline === viewSeat()) return 'route'
    if (e.type === 'aircraft_delivered' && e.airline === viewSeat()) return 'delivery'
  }
  for (const e of events) {
    // A rival opening on a pair the player serves is an act of war.
    if (e.type === 'route_opened' && e.airline !== viewSeat()) {
      const mine = getSession()?.state.airlines[viewSeat()]?.routes ?? []
      if (mine.some((r) => (r.from === e.from && r.to === e.to) || (r.from === e.to && r.to === e.from))) {
        return 'incursion'
      }
    }
  }
  for (const e of events) {
    if (e.type === 'slots_released' && e.airline === viewSeat()) return 'loss'
  }
  for (const e of events) {
    if (e.type === 'quarter_report' && e.airline === viewSeat()) return e.profit < 0 ? 'deficit' : 'profit'
  }
  return null
}

// While the departure board plays, the quarter's own cue waits for the
// landing: hearing the till before the plane is down gives the ending away.
let holding = false, held: string | null = null
export function holdCues(hold: boolean): void {
  holding = hold
  if (!hold && held) { const cue = held; held = null; if (!muted) playCue(cue) }
}

// Listen to the session and score its events. Installed once from main.tsx.
export function installSounds(): void {
  muteScore(muted)
  const activate = () => unlockScore()
  document.addEventListener('pointerdown', activate, { passive: true })
  document.addEventListener('keydown', activate)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) suspendScore()
    else if (!muted) resumeScore()
  })
  // A quiet click under every button, below the moment cues. A control that
  // stands for a thing (a phone, a newspaper) names its own with data-cue.
  document.addEventListener('click', (e) => {
    const control = e.target instanceof Element ? e.target.closest('button, summary, input[type=checkbox]') : null
    if (control) playCue(control.closest<HTMLElement>('[data-cue]')?.dataset.cue ?? 'tap')
  }, { passive: true })
  let lastEvents: GameEvent[] | null = null
  subscribe(() => {
    const session = getSession()
    if (!session || session.lastEvents === lastEvents) return
    lastEvents = session.lastEvents
    if (muted) return
    const jingle = soundFor(session.lastEvents)
    const play = (cue: string) => { if (holding) held = cue; else playCue(cue) }
    // Achievements outrank everything except the game ending itself.
    if (session.lastUnlocks.length > 0 && jingle !== 'victory' && jingle !== 'defeat') {
      play('achievement')
      return
    }
    if (jingle) play(jingle)
  })
}
