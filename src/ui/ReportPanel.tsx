import { landmarkInText } from '../data/landmarks'
import { getCity } from '../data/cities'
import { getLot, lotInText } from '../data/auctions'
import { getDilemma } from '../data/dilemmas'
import { dilemmaWords } from './dilemmaText'
import { getTitle } from '../data/titles'
import { titleMark } from './titleText'
import { getExecRole } from '../data/executives'
import { getProject } from '../data/projects'
import { PlanReview } from './PlanReview'
import { approvedPlan } from './session'
import { OperationsSummary } from './OperationsSummary'
// The report newspaper, split out of panels.tsx: the quarter archive, the
// filterable wire, and the annual review.

import { useState } from 'react'
import { getAircraftType } from '../data/aircraft'
import { getScenario } from '../data/scenarios'
import type { Executive, GameEvent, GameState } from '../engine'
import { viewSeat, type QuarterRecord } from './session'
import { execPerson } from './bosses'
import { money, plural, tone } from './format'
import { EVENT_NAMES, eventImpact, eventWhere } from './toasts'

function describeEvent(state: GameState, e: GameEvent): string | null {
  const who = (exec: Executive): string => execPerson(state, exec.id).name, title = (exec: Executive): string => getExecRole(exec.role).title.toLowerCase()
  const name = (idx: number): string => state.airlines[idx]?.name ?? `airline ${idx}`
  switch (e.type) {
    case 'command_rejected':
      return e.airline === viewSeat() ? `Rejected: ${e.reason}` : null
    case 'route_opened':
      return `${name(e.airline)} opened ${e.from}–${e.to}`
    case 'route_closed':
      return e.airline === viewSeat() ? `Closed route` : null
    case 'aircraft_delivered':
      return `${name(e.airline)} took delivery of a ${getAircraftType(e.aircraftType).name}`
    case 'launch_slipped':
      return e.airline === viewSeat() ? `The ${getAircraftType(e.aircraftType).name} is ${e.quarters} quarters late; ${money(e.refundK)} came back for the wait` : null
    case 'slots_granted':
      return `${name(e.airline)} took ${e.slots} slots at ${e.city}${e.waited > 1 ? ` after ${e.waited}q in line` : ''}`
    case 'slot_requested':
      return e.airline === viewSeat() ? `Joined the list at ${e.city} — #${e.queuePosition} (${money(e.fee)})` : null
    case 'slot_request_cancelled':
      return e.airline === viewSeat() ? `Left the list at ${e.city} — ${money(e.refund)} back` : null
    case 'slots_released':
      return e.airline === viewSeat() ? `Handed ${e.slots} slots back at ${e.city}` : null
    case 'airport_expanded':
      return `${e.city} opened capacity — +${e.slots} slots`
    case 'rival_acquired':
      return `${name(e.airline)} acquired ${name(e.target)} for ${money(e.price)} (${e.routes} routes, ${e.aircraft} aircraft)`
    case 'world_event_started':
      return `World: ${e.eventId.replace('_', ' ')}${e.city ? ` in ${e.city}` : ''}${e.region ? ` in region ${e.region}` : ''}`
    case 'world_event_ended':
      return `World: ${e.eventId.replace('_', ' ')} ended`
    case 'world_event_announced':
      return `Forecast: ${EVENT_NAMES[e.eventId] ?? e.eventId}${eventWhere(e)} lands next quarter (${eventImpact(e.eventId)})`
    case 'terminal_funded':
      return `${name(e.airline)} paid ${money(e.cost)} to open ${e.slots} slots at ${e.city} next quarter`
    case 'landmark_given':
      return `${name(e.airline)} gave ${getCity(e.city).name} ${landmarkInText(e.landmark)} (${money(e.cost)})`
    case 'landmark_opened':
      return `${getCity(e.city).name} opened ${landmarkInText(e.landmark)}, a gift from ${name(e.airline)}`
    case 'project_started':
      return e.airline === viewSeat() ? `Work began on the ${getProject(e.project).stages[e.stage - 1]!.name} (${money(e.cost)})` : null
    case 'pact_ended':
      return e.airline !== viewSeat() ? null : e.how === 'gone' ? `Your agreement with ${name(e.rival)} ended with the airline` : e.how === 'expired' ? `Your ${e.pact === 'fares' ? 'understanding on fares' : e.pact} with ${name(e.rival)} ran its course` : null
    case 'cartel_fined':
      return e.airline === viewSeat() ? `Investigators found your understanding with ${name(e.rival)}: fined ${money(e.fineK)}` : null
    case 'base_founded':
      return `${name(e.airline)} is opening a base in ${getCity(e.city).name}`
    case 'base_opened':
      return `${name(e.airline)} now runs a base in ${getCity(e.city).name}`
    case 'project_opened':
      return `${name(e.airline)} opened its ${getProject(e.project).stages[e.stage - 1]!.name}`
    case 'airport_bought':
      return e.airline === viewSeat() ? `Bought a tenth of ${getCity(e.city).name} airport for ${money(e.price)}` : null
    case 'airport_sold':
      return e.airline === viewSeat() ? `Sold a tenth of ${getCity(e.city).name} airport for ${money(e.price)}` : null
    case 'charter_taken':
      return e.airline === viewSeat() ? `Charter to ${getCity(e.charter.to).name} agreed at ${money(e.charter.payK)} a quarter` : null
    case 'charter_done':
      return e.airline === viewSeat() ? `The charter to ${getCity(e.charter.to).name} is finished and the aircraft is free` : null
    case 'dilemma_posted':
      return e.airline === viewSeat() ? `${dilemmaWords(getDilemma(e.dilemma)!.title, e.city, state.airlines[e.airline]!.hq)}: somebody is waiting at your desk` : null
    case 'title_won':
      return e.airline === viewSeat() ? `You hold ${getTitle(e.title).name}, with ${titleMark(e.title, e.score)}` : e.from === viewSeat() ? `${name(e.airline)} took ${getTitle(e.title).name} from you, with ${titleMark(e.title, e.score)}` : `${name(e.airline)} holds ${getTitle(e.title).name}, with ${titleMark(e.title, e.score)}`
    case 'exec_hired':
      return e.airline === viewSeat() ? `${who(e.exec)} joined as ${title(e.exec)} for ${money(e.exec.payK)} a quarter` : null
    case 'exec_review':
      return e.airline === viewSeat() ? `${who(e.exec)}, ${title(e.exec)}, ${e.improved ? 'got better at the job' : 'stayed on'} and is paid ${money(e.exec.payK)} a quarter` : null
    case 'lot_posted':
      return `Up for auction: ${getLot(e.lot).name}`
    case 'lot_sold':
      return e.winner === null ? `Nobody bid for ${lotInText(e.lot)}` : `${name(e.winner)} won ${lotInText(e.lot)} for ${money(e.bids[0]!.amountK)}${e.bids[1] ? `; the next bid was ${money(e.bids[1].amountK)}` : ', the only bid'}`
    case 'lot_over':
      return e.airline === viewSeat() ? `${getLot(e.lot).name} is no longer yours: the term is up` : null
    case 'exec_bid':
      return e.airline === viewSeat() ? `${name(e.bid.rival)} offered ${who(e.exec)}, ${title(e.exec)}, ${money(e.bid.payK)} a quarter` : null
    case 'exec_kept':
      return e.airline === viewSeat() ? `${who(e.exec)}, ${title(e.exec)}, turned a rival down and is paid ${money(e.exec.payK)} a quarter` : null
    case 'exec_left':
      return e.airline === viewSeat() ? `${who(e.exec)}, ${title(e.exec)}, ${e.reason === 'retired' ? 'retired' : e.reason === 'poached' ? `left for ${name(e.to!)}${e.cost ? `, who paid ${money(-e.cost)}` : ''}` : `left${e.cost ? ` with ${money(e.cost)}` : ''}`}` : null
    case 'airlift_flown':
      return e.airline === viewSeat() ? `Airlift from ${e.city}: ${e.trips} round trips flown for the government` : null
    case 'fuel_hedged':
      return e.airline === viewSeat() ? `Hedged ${e.coverBp !== undefined ? `${e.coverBp / 100}% of ` : ''}fuel for ${e.quarters}q at ${e.bp / 100}% of baseline — ${money(e.premium)}` : null
    case 'airline_bankrupt':
      return `${name(e.airline)} went bankrupt`
    case 'airline_restructured':
      return `${name(e.airline)} restructured — ${money(e.debtWiped)} of debt written off, ${e.routesClosed} routes closed, ${e.fleetSold} aircraft sold`
    case 'airline_entered':
      return `${e.name} enters the market from ${e.hq}${e.capitalK ? ` with ${money(e.capitalK)} behind it` : ''}`
    case 'aircraft_introduced':
      return `New type on the market: ${e.name} — its seats carry extra appeal while it is news`
    case 'strike_hit':
      return e.airline === viewSeat() ? `Strike at ${e.city}: ${plural(e.trips, 'round trip')} cancelled` : null
    case 'operations_report':
      return e.airline === viewSeat() && e.summary.affectedPassengers > 0 ? `Operations: ${plural(e.summary.cancelledTrips, 'round trip')} cancelled; ${e.summary.coveredTrips} covered by other aircraft` : null
    case 'aircraft_grounded':
      return e.airline === viewSeat()
        ? `${getAircraftType(e.aircraftType).name} grounded for maintenance — ${money(e.repairK)} repair`
        : null
    case 'milestone_reached':
      return `Milestone: ${e.pctOfTarget}% of the ${e.label} target`
    case 'offer_made':
      return `Offer on the table: ${e.headline}`
    case 'offer_accepted':
      return `Took the deal — ${money(e.costK)} committed`
    case 'offer_declined':
      return `Passed on an offer`
    case 'offer_expired':
      return `Offer lapsed: ${e.headline}`
    case 'deal_ended':
      return `A commitment ran its course${e.city ? ` at ${e.city}` : ''}`
    case 'quarter_report':
      return e.airline === viewSeat()
        ? `Quarter closed: revenue ${money(e.revenue)}, profit ${money(e.profit)}, net worth ${money(e.netWorth)}`
        : null
    case 'encore_ended':
      return 'Another five years in the book'
    case 'game_over':
      return e.result === 'won' ? `VICTORY: ${e.reason}` : `DEFEAT: ${e.reason}`
    default:
      return null
  }
}

// The newspaper's sections: which events land under which filter.
const LOG_FILTERS = [
  { key: 'all', label: 'All news' },
  { key: 'network', label: 'Routes' },
  { key: 'airports', label: 'Airports' },
  { key: 'fleet', label: 'Fleet' },
  { key: 'world', label: 'World' },
  { key: 'money', label: 'Money' },
] as const
type LogFilter = (typeof LOG_FILTERS)[number]['key']

function eventSection(e: GameEvent): LogFilter {
  switch (e.type) {
    case 'route_opened':
    case 'route_closed':
      return 'network'
    case 'slots_granted':
    case 'slot_requested':
    case 'slot_request_cancelled':
    case 'slots_released':
    case 'airport_expanded':
    case 'terminal_funded':
      return 'airports'
    case 'aircraft_delivered':
    case 'launch_slipped':
    case 'order_cancelled':
    case 'cabin_refit':
    case 'charter_taken':
    case 'charter_done':
    case 'operations_report':
    case 'aircraft_grounded':
      return 'fleet'
    case 'title_won':
    case 'world_event_started':
    case 'world_event_ended':
    case 'world_event_announced':
    case 'airlift_flown':
    case 'airline_bankrupt':
    case 'airline_restructured':
    case 'airline_entered':
    case 'aircraft_introduced':
    case 'strike_hit':
    case 'offer_made':
    case 'offer_accepted':
    case 'offer_declined':
    case 'offer_expired':
    case 'deal_ended':
    case 'rival_acquired':
      return 'world'
    default:
      return 'money'
  }
}

// One resolved quarter rendered as the day's paper: the route results table
// on top, the filtered wire log underneath.
function QuarterPage({ state, events, turn, onInspect }: { state: GameState; events: GameEvent[]; turn: number; onInspect?: (id: number) => void }) {
  const [filter, setFilter] = useState<LogFilter>('all')
  const lines = events
    .filter((e) => filter === 'all' || eventSection(e) === filter)
    .map((e) => describeEvent(state, e))
    .filter((l): l is string => l !== null)
  const results = events
    .filter(
      (e): e is Extract<GameEvent, { type: 'route_result' }> => e.type === 'route_result' && e.airline === viewSeat(),
    )
    .sort((a, b) => b.revenue - b.cost - (a.revenue - a.cost))
  const ops = events.find((e): e is Extract<GameEvent, { type: 'operations_report' }> => e.type === 'operations_report' && e.airline === viewSeat())
  const player = state.airlines[viewSeat()]!
  const routeName = (routeId: number): string => {
    const r = player.routes.find((x) => x.id === routeId)
    return r ? `${r.from}–${r.to}` : '(closed)'
  }
  return (
    <div>
      {player.history.find(h => h.turn === turn) && <PlanReview plan={approvedPlan(turn)} actual={player.history.find(h => h.turn === turn)!} events={events} onInspect={onInspect} />}
      {ops && <OperationsSummary summary={ops.summary} routes={player.routes} />}
      {results.length > 0 && (
        <div className="table-scroll">
          <table data-testid="report-results">
            <thead>
              <tr className="dim">
                <th>route</th>
                <th>pax</th>
                <th>conn</th>
                <th>load</th>
                <th>rev</th>
                <th>cost</th>
                <th>P&L</th>
              </tr>
            </thead>
            <tbody>
              {results.map((r) => (
                <tr key={r.routeId}>
                  <td>{routeName(r.routeId)}</td>
                  <td>{r.pax.toLocaleString('en-US')}</td>
                  <td className="dim">{r.transferPax.toLocaleString('en-US')}</td>
                  <td>{(r.loadFactorBp / 100).toFixed(0)}%</td>
                  <td>{money(r.revenue)}</td>
                  <td>{money(r.cost)}</td>
                  <td className={tone(r.revenue - r.cost)}>{money(r.revenue - r.cost)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="segmented log-filter" role="group" aria-label="news to show">
        {LOG_FILTERS.map((f) => (
          <button
            key={f.key}
            className={`segment${filter === f.key ? ' active' : ''}`}
            data-testid={`report-filter-${f.key}`}
            aria-pressed={filter === f.key}
            onClick={() => setFilter(f.key)}
          >
            {f.label}
          </button>
        ))}
      </div>
      <ul className="report" data-testid="report">
        {lines.map((line, i) => (
          <li key={i}>{line}</li>
        ))}
        {lines.length === 0 && <li className="dim">Nothing on this wire for that quarter.</li>}
      </ul>
    </div>
  )
}

// The annual review: each completed year's totals from the ledger the
// engine already keeps — where the decades came from, at a glance.
function AnnualReview({ state }: { state: GameState }) {
  const player = state.airlines[viewSeat()]!
  const startYear = getScenario(state.scenario).startYear
  const years: { year: number; revenue: number; profit: number; pax: number; endWorth: number }[] = []
  for (let i = 0; i + 4 <= player.history.length; i += 4) {
    const slice = player.history.slice(i, i + 4)
    years.push({
      year: startYear + Math.floor((slice[0]!.turn ?? i) / 4),
      revenue: slice.reduce((s, h) => s + h.revenue, 0),
      profit: slice.reduce((s, h) => s + h.profit, 0),
      pax: slice.reduce((s, h) => s + h.pax, 0),
      endWorth: slice[slice.length - 1]!.netWorth,
    })
  }
  if (years.length === 0) return <p className="hint">Finish a full year to read the annual review.</p>
  const bestProfit = Math.max(...years.map((y) => y.profit))
  return (
    <div className="table-scroll">
      <table data-testid="annual-review">
        <thead>
          <tr className="dim">
            <th>year</th>
            <th>revenue</th>
            <th>profit</th>
            <th>passengers</th>
            <th>net worth</th>
          </tr>
        </thead>
        <tbody>
          {years.map((y) => (
            <tr key={y.year}>
              <td>{y.year}</td>
              <td>{money(y.revenue)}</td>
              <td className={y.profit >= 0 ? (y.profit === bestProfit ? 'pos' : '') : 'neg'}>
                {money(y.profit)}
                {y.profit === bestProfit && years.length > 1 && ' ★'}
              </td>
              <td>{y.pax.toLocaleString('en-US')}</td>
              <td>{money(y.endWorth)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function ReportPanel({ state, archive, onInspect }: { state: GameState; archive: QuarterRecord[]; onInspect?: (id: number) => void }) {
  // idx === null shows the latest edition; the arrows browse the morgue.
  const [idx, setIdx] = useState<number | null>(null)
  const [view, setView] = useState<'quarter' | 'years'>('quarter')
  if (archive.length === 0) return <p className="hint">End the quarter to see your first report.</p>
  const shown = Math.min(idx ?? archive.length - 1, archive.length - 1)
  const record = archive[shown]!
  const startYear = getScenario(state.scenario).startYear
  const dateOf = (turn: number): string => `${startYear + Math.floor(turn / 4)} Q${(turn % 4) + 1}`
  return (
    <div>
      <p className="report-toolbar">
        {/* A segmented control: two bare link buttons ran together into
            "quarterlyannual review". */}
        <span className="segmented" role="group" aria-label="report view">
          <button
            className={`segment${view === 'quarter' ? ' active' : ''}`}
            data-testid="report-view-quarter"
            aria-pressed={view === 'quarter'}
            onClick={() => setView('quarter')}
          >
            Quarterly
          </button>
          <button
            className={`segment${view === 'years' ? ' active' : ''}`}
            data-testid="report-view-years"
            aria-pressed={view === 'years'}
            onClick={() => setView('years')}
          >
            Annual review
          </button>
        </span>
        {view === 'quarter' && (
          <span className="report-nav">
            <button
              aria-label="previous quarter"
              data-testid="report-prev"
              disabled={shown === 0}
              onClick={() => setIdx(shown - 1)}
            >
              ‹
            </button>{' '}
            <strong data-testid="report-date">{dateOf(record.turn)}</strong>{' '}
            <button
              aria-label="next quarter"
              data-testid="report-next"
              disabled={shown >= archive.length - 1}
              onClick={() => setIdx(shown + 1 >= archive.length - 1 ? null : shown + 1)}
            >
              ›
            </button>
            {shown < archive.length - 1 && (
              <button className="link-btn" data-testid="report-latest" onClick={() => setIdx(null)}>
                latest
              </button>
            )}
          </span>
        )}
      </p>
      {view === 'quarter' ? (
        <QuarterPage key={shown} state={state} events={record.events} turn={record.turn} onInspect={onInspect} />
      ) : (
        <AnnualReview state={state} />
      )}
    </div>
  )
}
