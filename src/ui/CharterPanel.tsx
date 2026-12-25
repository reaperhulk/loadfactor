// The charter board (rules 14): three jobs that each want a whole aircraft.
import { lazy, Suspense, useState } from 'react'
import { getAircraftType } from '../data/aircraft'
import { CHARTER_FROM_TURN, CHARTER_MAX, type CharterKind } from '../data/charters'
import { getCity } from '../data/cities'
import { CABIN_REFIT_COST_BP } from '../data/constants'
import { getScenario } from '../data/scenarios'
import type { GameState } from '../engine'
import { charterBlocked, charterBoard, charterMisfit, chartersRunning, type CharterJob } from '../engine/charters'
import { cabinSeats, isGrounded } from '../engine/queries'
import type { OwnedAircraft } from '../engine/types'
import { AircraftArt } from './AircraftArt'
import { charterTitle, fill } from './charterText'
import { money, plural } from './format'
import { PosterBand } from './PosterBand'
import { dispatch, getLivery, viewSeat } from './session'
import { shipName } from './shipNames'
import './charters.css'

const WindowSeat = lazy(() => import('./WindowSeat').then((m) => ({ default: m.WindowSeat })))
const CABINS = ['', 'high-density cabin', 'standard cabin', 'premium cabin']
const wants = (kind: CharterKind, job: CharterJob): string => [
  `${job.seats} seats`, `${job.km.toLocaleString('en-US')} km range`, ...(kind.cabin ? [CABINS[kind.cabin]!] : []), ...(kind.maxAge ? [`under ${kind.maxAge / 4 + 1} years old`] : []),
].join(' · ')

function Job({ state, job, onAircraft }: { state: GameState; job: CharterJob; onAircraft: (id: number) => void }) {
  const airline = state.airlines[viewSeat()]!, name = (a: OwnedAircraft) => shipName(getLivery(), a.id) ?? `#${a.id}`
  // The smallest that will do comes first: a big one earns no more.
  const fits = airline.fleet.filter((a) => !a.charter && !charterMisfit(job, a)).sort((a, b) => cabinSeats(a.type, a.cabin) - cabinSeats(b.type, b.cabin) || a.id - b.id)
  const free = fits.filter((a) => a.routeId === null && !isGrounded(a, state.turn))
  const [picked, setPicked] = useState<number | null>(null)
  const chosen = free.find((a) => a.id === picked) ?? free[0]
  const taken = airline.chartersTaken?.includes(job.id), full = !taken && chartersRunning(airline).length >= CHARTER_MAX
  // Nobody free: say who could, and what they earn where they are.
  const busy = fits.filter((a) => a.routeId !== null).map((a) => {
    const route = airline.routes.find((r) => r.id === a.routeId)!, share = airline.fleet.filter((f) => f.routeId === route.id).length
    return { a, route, earns: Math.floor((route.lastRevenue - route.lastCost) / share) }
  }).sort((x, y) => x.earns - y.earns)[0]
  const refit = !fits.length && job.kind.cabin ? airline.fleet.find((a) => a.routeId === null && !a.charter && !charterMisfit(job, { ...a, cabin: job.kind.cabin! })) : undefined
  const last = getScenario(state.scenario).quarters - state.turn
  return (
    <article className={`charter-job ${taken ? 'charter-gone' : ''}`} data-testid={`charter-${job.id}`}>
      <PosterBand cityId={job.to} />
      <div className="charter-copy">
        <h3>{job.kind.title}</h3>
        <p>{fill(job.kind.brief, job)}</p>
        <dl><div><dt>Flight</dt><dd>{getCity(job.from).name} to {getCity(job.to).name}</dd></div><div><dt>Wants</dt><dd>{wants(job.kind, job)}</dd></div><div><dt>For</dt><dd>{plural(job.quarters, 'quarter')}</dd></div><div><dt>Pays</dt><dd className="pos">{money(job.payK)} a quarter{job.quarters > 1 && `, ${money(job.payK * Math.min(last, job.quarters))} in all`}</dd></div></dl>
        <div className="charter-action">
          {taken ? <p>You took this job.</p>
            : full ? <p>{CHARTER_MAX} aircraft are out already. That is as many as your desk can run.</p>
            : chosen ? <>
              {free.length > 1 && <select aria-label={`Aircraft for ${job.kind.title.toLowerCase()}`} value={chosen.id} onChange={(e) => setPicked(Number(e.target.value))}>{free.map((a) => <option key={a.id} value={a.id}>{name(a)}, {getAircraftType(a.type).name}, {cabinSeats(a.type, a.cabin)} seats</option>)}</select>}
              <button className="primary-action" data-testid={`send-${job.id}`} disabled={state.phase !== 'planning' || charterBlocked(state, airline, job.id, chosen.id) !== null} onClick={() => dispatch({ type: 'take_charter', job: job.id, aircraftId: chosen.id })}>Send {free.length > 1 ? name(chosen) : `${name(chosen)}, your ${getAircraftType(chosen.type).name}`}</button>
            </>
            : busy ? <><p>{name(busy.a)} fits, but flies {busy.route.from}–{busy.route.to}, where it {busy.earns >= 0 ? `brings in ${money(busy.earns)}` : `loses ${money(-busy.earns)}`} a quarter.</p><button onClick={() => onAircraft(busy.a.id)}>Look at {name(busy.a)}</button></>
            : refit ? <><p>{name(refit)} would do with a {CABINS[job.kind.cabin!]}, a refit for {money(Math.floor((getAircraftType(refit.type).price * CABIN_REFIT_COST_BP) / 10000))}.</p><button onClick={() => onAircraft(refit.id)}>Look at {name(refit)}</button></>
            : <p>Nothing in your fleet fits this job.</p>}
        </div>
      </div>
    </article>
  )
}

export function CharterPanel({ state, onAircraft }: { state: GameState; onAircraft: (id: number) => void }) {
  const airline = state.airlines[viewSeat()]!, out = chartersRunning(airline), board = charterBoard(state, airline)
  const [aboard, setAboard] = useState<number | null>(null), ride = out.find((a) => a.id === aboard)
  if ((state.rulesVersion ?? 1) < 14) return <section data-testid="charters"><div className="page-heading"><h2>Charters</h2></div><p className="hint">This career began under earlier rules, before charter work. New careers can take it.</p></section>
  const left = board.length ? board[0]!.lastTurn - state.turn + 1 : CHARTER_FROM_TURN - state.turn
  return (
    <section className="charter-page" data-testid="charters">
      <div className="page-heading"><div><span className="eyebrow">{airline.name}</span><h2>Charters</h2></div>{(airline.chartersFlown ?? 0) > 0 && <span className="dim">{plural(airline.chartersFlown!, 'job')} flown</span>}</div>
      <p className="hint">Somebody wants a whole aircraft. The customer pays for the fuel, so the fee is yours to keep, and there are no slots to rent. The aircraft is away until the job is done, and it adds the city to your postcards.</p>
      {out.length > 0 && <div className="charter-out" data-testid="charters-out">{out.map((a) => <article key={a.id}>
        <AircraftArt type={a.type} />
        <div><strong>{shipName(getLivery(), a.id) ?? getAircraftType(a.type).name}</strong><span>{charterTitle(a.charter!.kind)}, {getCity(a.charter!.from).name} to {getCity(a.charter!.to).name}</span><span className="dim">{money(a.charter!.payK)} a quarter, {a.charter!.untilTurn - state.turn === 1 ? 'back after this quarter' : `${a.charter!.untilTurn - state.turn} quarters to go`}</span><button className="link-btn" onClick={() => setAboard(a.id)}>Take the window seat</button></div>
      </article>)}</div>}
      {ride && <Suspense fallback={null}><WindowSeat state={state} route={{ from: ride.charter!.from, to: ride.charter!.to, lastLoadFactorBp: 10000, lastPax: 0, history: [] }} plane={ride} onClose={() => setAboard(null)} /></Suspense>}
      {board.length === 0 ? <p>The first jobs go up {left === 1 ? 'next quarter' : `in ${left} quarters`}.</p> : <>
        <div className="charter-board">{board.map((j) => <Job key={j.id} state={state} job={j} onAircraft={onAircraft} />)}</div>
        <p className="hint">{left === 1 ? 'Last chance: new jobs go up next quarter.' : `These stay up for ${left} quarters.`}</p>
      </>}
    </section>
  )
}
