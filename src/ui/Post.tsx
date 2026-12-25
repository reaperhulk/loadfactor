// One letter on the desk, stamped where it was posted, with a way to the
// route it is about.
import { useMemo } from 'react'
import type { GameState } from '../engine'
import { letterOf } from './letters'
import { PosterBand } from './PosterBand'
import { viewSeat } from './session'
import './gazette.css'

export function Post({ state, onRoute }: { state: GameState; onRoute: (id: number) => void }) {
  const seat = viewSeat(), letter = useMemo(() => letterOf(state, seat), [state, seat])
  if (!letter) return null
  const route = state.airlines[seat]!.routes.find((r) => r.id === letter.routeId)
  return (
    <section className="post" data-testid="post" aria-label="A letter from a passenger">
      <h2>In the post</h2>
      <blockquote className="letter">
        <span className="letter-stamp" aria-hidden="true"><PosterBand cityId={letter.cityId} /></span>
        <p>{letter.text}</p>
        <footer>{letter.from}, {letter.city}</footer>
        {route && <button data-cue="paper" data-testid="post-route" onClick={() => onRoute(route.id)}>See {route.from}–{route.to}</button>}
      </blockquote>
    </section>
  )
}
