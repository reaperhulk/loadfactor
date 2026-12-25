// The view from the office: the home airfield as it stands, and last
// quarter's paper on the sill.
import type { GameState } from '../engine'
import { quarterOf, yearOf } from '../engine/queries'
import { CampusScene } from './CampusScene'
import { frontPage } from './gazette'
import { getPlayerColor, getSession, viewSeat } from './session'
import './projects.css'
import './gazette.css'

export function DeskWindow({ state, onRead }: { state: GameState; onRead: () => void }) {
  const seat = viewSeat(), last = getSession()?.reportArchive.at(-1)
  const page = last ? frontPage(state, last.events, seat) : null
  return (
    <div className="desk-window" data-testid="desk-window">
      <CampusScene projects={state.airlines[seat]!.projects} livery={getPlayerColor() ?? '#d87457'} quarter={quarterOf(state)} year={yearOf(state)} />
      {page && <button className="desk-paper" data-cue="paper" data-testid="desk-paper" onClick={onRead}><small>{page.masthead} · {page.date}</small><strong>{page.lead.headline}</strong><span>Read last quarter’s report</span></button>}
    </div>
  )
}
