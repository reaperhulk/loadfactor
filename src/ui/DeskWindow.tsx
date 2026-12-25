// The view from the office: the home airfield as it stands, and last
// quarter's paper on the sill.
import type { GameState } from '../engine'
import { quarterOf, yearOf } from '../engine/queries'
import { getAircraftType } from '../data/aircraft'
import { AircraftArt } from './AircraftArt'
import { CampusScene } from './CampusScene'
import { frontPage } from './gazette'
import { getPlayerColor, getSession, viewSeat } from './session'
import { weatherOf } from './weather'
import './projects.css'
import './gazette.css'

export function DeskWindow({ state, onRead }: { state: GameState; onRead: () => void }) {
  const seat = viewSeat(), last = getSession()?.reportArchive.at(-1)
  const page = last ? frontPage(state, last.events, seat) : null
  const me = state.airlines[seat]!, weather = weatherOf(state, me.hq)
  // The pride of the fleet taxies past in the paint the player gave it.
  const flagship = me.fleet.reduce<string | null>((best, a) => (best && getAircraftType(best).seats >= getAircraftType(a.type).seats ? best : a.type), null)
  return (
    <div className={`desk-window weather-${weather}`} data-testid="desk-window">
     <div className="desk-pane">
      <CampusScene wide fleet={me.fleet.length} projects={state.airlines[seat]!.projects} livery={getPlayerColor() ?? 'var(--accent, #d87457)'} quarter={quarterOf(state)} year={yearOf(state)} />
      {flagship && <div className="desk-flagship" aria-hidden="true"><AircraftArt type={flagship} /></div>}
      {weather !== 'clear' && <i className="desk-weather" aria-hidden="true" />}
     </div>
      {page && <button className="desk-paper" data-cue="paper" data-testid="desk-paper" onClick={onRead}><small>{page.masthead} · {page.date}</small><strong>{page.lead.headline}</strong><span>Read last quarter’s report</span></button>}
    </div>
  )
}
