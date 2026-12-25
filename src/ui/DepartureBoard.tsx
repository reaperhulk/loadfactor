// The quarter, flown: a split-flap departure board between "Fly this quarter"
// and the report. The result is already resolved — this only plays it back,
// from the same events the report reads, and any key or click skips it.

import { useEffect, useMemo, useState } from 'react'
import { getCity } from '../data/cities'
import type { GameEvent, GameState } from '../engine'
import { quarterOf, yearOf } from '../engine/queries'
import { Dialog } from './Dialog'
import { playCue } from './sounds'
import './board.css'

export const BOARD_MS = 3300
const ROWS = 6
const ROW_STAGGER_MS = 230
const CHAR_STAGGER_MS = 16
const FLIP_MS = 230
const LAND_MS = 2500 // the counters reach their totals
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'

type Result = Extract<GameEvent, { type: 'route_result' }>
export interface BoardRow { id: number; route: string; city: string; load: string; status: string; tone: 'good' | 'warn' | 'plain' }

export function boardStatus(r: Pick<Result, 'loadFactorBp' | 'revenue' | 'cost'>): Pick<BoardRow, 'status' | 'tone'> {
  if (r.revenue < r.cost) return { status: 'LOSS', tone: 'warn' }
  if (r.loadFactorBp >= 9500) return { status: 'SOLD OUT', tone: 'good' }
  if (r.loadFactorBp >= 7500) return { status: 'BUSY', tone: 'plain' }
  if (r.loadFactorBp >= 5000) return { status: 'ON TIME', tone: 'plain' }
  return { status: 'HALF EMPTY', tone: 'warn' }
}

// The busiest routes, with the worst loss always given a line of its own.
export function boardRows(state: GameState, events: readonly GameEvent[], seat: number): BoardRow[] {
  const airline = state.airlines[seat]!
  const flown = events.filter((e): e is Result => e.type === 'route_result' && e.airline === seat && e.capacity > 0)
    .filter((r) => airline.routes.some((x) => x.id === r.routeId))
    .sort((a, b) => b.pax - a.pax || a.routeId - b.routeId)
  const shown = flown.slice(0, ROWS)
  const worst = [...flown].sort((a, b) => a.revenue - a.cost - (b.revenue - b.cost))[0]
  if (worst && worst.revenue < worst.cost && !shown.includes(worst)) shown[shown.length - 1] = worst
  return shown.map((r) => {
    const route = airline.routes.find((x) => x.id === r.routeId)!
    const away = route.from === airline.hq ? route.to : route.to === airline.hq ? route.from : route.to
    const start = away === route.to ? route.from : route.to
    return {
      id: r.routeId, route: `${start} ${away}`,
      // The board has no accents, like the real ones.
      city: getCity(away).name.normalize('NFD').replace(/[^\x20-\x7e]/g, '').toUpperCase().slice(0, 13),
      load: `${Math.round(r.loadFactorBp / 100)}%`, ...boardStatus(r),
    }
  })
}

function Flap({ text, width, at, now }: { text: string; width: number; at: number; now: number }) {
  return (
    <span className="flap">
      {Array.from({ length: width }, (_, i) => {
        const settled = now - (at + i * CHAR_STAGGER_MS + FLIP_MS)
        const target = text[i] ?? ' '
        const flipping = settled < 0 && now >= at && target !== ' '
        const glyph = settled >= 0 ? target : flipping ? GLYPHS[(i * 7 + at + Math.floor(now / 50) * 5) % GLYPHS.length]! : ' '
        return <i key={i} className={flipping ? 'flipping' : undefined}>{glyph}</i>
      })}
    </span>
  )
}

export function DepartureBoard({ state, events, seat, turn, onDone }: { state: GameState; events: readonly GameEvent[]; seat: number; turn: number; onDone: () => void }) {
  const rows = useMemo(() => boardRows(state, events, seat), [state, events, seat])
  const pax = state.airlines[seat]!.history.at(-1)?.pax ?? 0
  const [now, setNow] = useState(0)
  useEffect(() => {
    playCue('takeoff')
    const flaps = rows.map((_, i) => window.setTimeout(() => playCue('flap'), 120 + i * ROW_STAGGER_MS))
    const start = performance.now()
    const clock = window.setInterval(() => setNow(performance.now() - start), 50)
    const end = window.setTimeout(onDone, BOARD_MS)
    const hide = () => { if (document.hidden) onDone() }
    document.addEventListener('visibilitychange', hide)
    return () => {
      flaps.forEach(clearTimeout); clearInterval(clock); clearTimeout(end)
      document.removeEventListener('visibilitychange', hide)
    }
  }, [rows, onDone])
  const flown = Math.min(1, now / LAND_MS)
  const week = Math.min(13, 1 + Math.floor(flown * 13))
  const date = { ...state, turn }
  return (
    <Dialog label={`Flying ${yearOf(date)} Q${quarterOf(date)}`} className="gameover-overlay board-overlay" testId="departure-board" onClose={onDone}>
      {/* The whole board is a skip target; the button is the accessible one. */}
      <div className="board" onClick={onDone} onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); onDone() } }}>
        <div className="board-head"><strong>Departures</strong><span>{yearOf(date)} Q{quarterOf(date)}</span><span className="board-week">Week {String(week).padStart(2, '0')}<small> / 13</small></span></div>
        <div className="board-rows" aria-hidden="true">
          {rows.map((row, i) => {
            const at = 120 + i * ROW_STAGGER_MS
            return (
              <div key={row.id} className="board-row">
                <Flap text={row.route} width={7} at={at} now={now} />
                <span className="board-city"><Flap text={row.city} width={13} at={at + 60} now={now} /></span>
                <Flap text={row.load.padStart(4)} width={4} at={at + 140} now={now} />
                <span className={`board-status board-${row.tone}`}><Flap text={row.status} width={10} at={at + 200} now={now} /></span>
              </div>
            )
          })}
        </div>
        <div className="board-foot">
          <span><small>Passengers carried</small><strong>{Math.round(pax * flown).toLocaleString('en-US')}</strong></span>
          <button data-testid="skip-board" data-dialog-initial-focus onClick={(e) => { e.stopPropagation(); onDone() }}>To the results <span aria-hidden="true">→</span></button>
        </div>
        <div className="board-progress" aria-hidden="true"><span style={{ transform: `scaleX(${flown})` }} /></div>
      </div>
    </Dialog>
  )
}
