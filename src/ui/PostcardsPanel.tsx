// Every city you have flown to, as the poster in its ticket-office window.
import { lazy, Suspense, useState } from 'react'
import { CITIES, REGION_NAMES, getCity } from '../data/cities'
import type { GameState } from '../engine'
import { quarterOf, yearOf } from '../engine/queries'
import { Dialog } from './Dialog'
import { Poster } from './Poster'
import { loadPassport } from './passport'
import { shelves, type Rack } from './postcards'

const RouteMap = lazy(() => import('./RouteMap').then((m) => ({ default: m.RouteMap })))

const stampAt = (state: GameState, turn: number): string => `Q${quarterOf({ ...state, turn })} ${yearOf({ ...state, turn })}`

export function PostcardsPanel({ state, seat, rack, onCity }: { state: GameState; seat: number; rack: Rack; onCity: (cityId: string) => void }) {
  const [open, setOpen] = useState<string | null>(null), [print, setPrint] = useState(false)
  const airline = state.airlines[seat]!, have = Object.keys(rack).length
  return (
    <section className="postcards" data-testid="postcards">
      <div className="page-heading"><div><span className="eyebrow">Network</span><h2>Postcards <span>{have}</span></h2></div><span className="dim">{have} of {CITIES.length} cities</span></div>
      <p className="hint">{have ? 'One from every city your passengers have landed in, stamped with the quarter of the first flight.' : 'Every city you fly to sends one back. The first arrive with your first quarter’s report.'}</p>
      {airline.routes.length > 0 && <p><button data-testid="print-route-map" data-cue="paper" onClick={() => setPrint(true)}>Print your route map</button></p>}
      {print && <Dialog label="Route map" className="gameover-overlay" testId="route-map-dialog" onClose={() => setPrint(false)}>
        <div className="poster-large" onClick={(e) => e.stopPropagation()}><Suspense fallback={<p role="status">Printing the route map…</p>}><RouteMap state={state} seat={seat} /></Suspense><div className="dialog-actions"><button data-dialog-initial-focus onClick={() => setPrint(false)}>Close</button></div></div>
      </Dialog>}
      {shelves(rack).filter((s) => s.have.length > 0).sort((a, b) => b.have.length - a.have.length).map((s) => (
        <section key={s.region} className="postcard-region" data-testid={`postcards-${s.region}`}>
          <header><h3>{REGION_NAMES[s.region]}</h3><span className="dim">{s.missing.length ? `${s.have.length} of ${s.have.length + s.missing.length}` : 'The full set'}</span></header>
          <div className="postcard-rack">{s.have.map((id) => <button key={id} aria-label={`${getCity(id).name}, first flown ${stampAt(state, rack[id]!)}`} onClick={() => setOpen(id)}><Poster cityId={id} airline={airline.name} stamp={stampAt(state, rack[id]!)} /></button>)}</div>
        </section>
      ))}
      {have > 0 && <details className="game-legend" data-testid="postcards-missing"><summary className="dim">Cities still to visit</summary>{shelves(rack).filter((s) => s.missing.length > 0).map((s) => <p key={s.region}><strong>{REGION_NAMES[s.region]}</strong> {s.missing.map((c) => <button key={c} className="link-btn" onClick={() => onCity(c)}>{getCity(c).name}</button>)}</p>)}</details>}
      {open && <Dialog label={`${getCity(open).name} poster`} className="gameover-overlay" testId="poster-dialog" onClose={() => setOpen(null)}>
        <div className="poster-large" onClick={(e) => e.stopPropagation()}>
          <Poster cityId={open} airline={airline.name} stamp={stampAt(state, rack[open]!)} />
          <div className="dialog-actions"><button className="primary-action" onClick={() => { setOpen(null); onCity(open) }}>Show on the map</button><button data-dialog-initial-focus onClick={() => setOpen(null)}>Close</button></div>
        </div>
      </Dialog>}
    </section>
  )
}

// The moment in the quarterly report: what came back from the new cities.
export function NewPostcards({ cities, airline }: { cities: readonly string[]; airline: string }) {
  if (!cities.length) return null
  const shown = cities.slice(0, 3)
  return (
    <section className="new-postcards" data-testid="new-postcards">
      <h3>{cities.length === 1 ? 'A new postcard' : `${cities.length} new postcards`}</h3>
      <div>{shown.map((c) => <Poster key={c} cityId={c} airline={airline} />)}</div>
      {cities.length > 3 && <p className="dim">And {cities.slice(3).map((c) => getCity(c).name).join(', ')}. They are all in Network, under Postcards.</p>}
      <p className="dim" data-testid="passport-count">Your passport holds {Object.keys(loadPassport()).length} of {CITIES.length} cities, across every airline you have run.</p>
    </section>
  )
}
