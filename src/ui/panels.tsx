import { planningForecast } from './forecast'
import { aircraftBase, checkDueIn } from '../engine/operations'
import { PlanningWorkbench } from './PlanningWorkbench'
import { OperationsPanel } from './OperationsPanel'
// Management panels: routes, fleet, airports, finance, and the quarterly
// report. Every button is a Command dispatch — no state is touched directly.

import { Fragment, lazy, Suspense, use, useMemo, useRef, useState } from 'react'
import { usePlanningLocks } from './planningLocks'
import type { ExpansionOption } from '../engine/expansion'
const NetworkAdvisor = lazy(() => import('./NetworkAdvisor').then(m => ({ default: m.NetworkAdvisor })))
const ExpansionPlanner = lazy(() => import('./ExpansionPlanner').then(m => ({ default: m.ExpansionPlanner })))
import { getAircraftType } from '../data/aircraft'
import { CITIES, distanceKm, getCity } from '../data/cities'
import { getScenario } from '../data/scenarios'
import type { GameState } from '../engine'
import { managementUnits } from '../engine/bases'
import { fleetCommonalityBp } from '../engine/accounting'
import { fareFor, pairWeeklyDemand, routeSpoolBp } from '../engine/market'
import {
  GROUNDING_AGE_QUARTERS,
  MAINT_AGE_BP_PER_QUARTER,
  OPERATIONS_MAINT_AGE_BP_PER_QUARTER,
  SLOTS_PER_GRANT,
  ROUTE_OVERHEAD_QUAD,
} from '../data/constants'
import { inflationBp } from '../engine/market'
import { ProductionLine, QuietLine } from './ProductionLine'
import { cityPool, nextExpansion, slotFee, slotQueue, slotRent, slotsRemaining } from '../engine/slots'
import {
  airlinesOnPair,
  isGrounded,
  allocateTrips,
  cabinSeats,
  effectiveFrequency,
  maxRouteFrequency,
  resaleValue,
  roundTripsPerWeek,
  routeWeeklyCapacity,
  slotsAllocated,
  slotsHeld,
  slotsUsed,
  yearOf,
} from '../engine/queries'
import { AircraftArt } from './AircraftArt'
import { LiveryContext } from './livery'
import { shipName } from './shipNames'
import { Shop } from './Shop'
import { assignAllIdle, assignAndSchedule, balancedScheduleCommands } from './assign'
import { sortHeaderFactory } from './sortHeader'
import { ConfirmButton } from './ConfirmButton'
import { viewSeat, dispatch, dispatchBatch } from './session'
import { copyTsv, inQuarters, money, pct, plural, tone } from './format'
import { Icon } from './Icon'
import {
  CabinLegend,
  ReliabilityLegend,
  ServiceLegend,
  SlotLegend,
} from './legends'

// Sort keys for the routes comparison table. Each computes from the same row
// model the cells render, so what you sort is exactly what you see.
type RouteSortKey =
  | 'goal'
  | 'name'
  | 'km'
  | 'load'
  | 'revenue'
  | 'profit'
  | 'margin'
  | 'rivals'
  | 'pax'
  | 'yield'
  | 'unit'
  | 'cost'

// The questions this table gets asked, as one control.
type RouteFilter = 'all' | 'losing' | 'contested' | 'ramping' | 'long'
const ROUTE_FILTERS: { key: RouteFilter; label: string; title: string }[] = [
  { key: 'all', label: 'All', title: 'every route' },
  { key: 'losing', label: 'Losing', title: 'routes that lost money last quarter' },
  { key: 'contested', label: 'Contested', title: 'pairs a rival also flies' },
  { key: 'ramping', label: 'Ramping', title: 'new markets still attaching their share' },
  { key: 'long', label: 'Long-haul', title: '4,500km and up' },
]

export function RoutesPanel({
  state,
  onInspect,
  onPlan,
  selectedRouteId,
  onAirport,
}: {
  state: GameState
  selectedRouteId?: number | null
  onInspect: (routeId: number) => void
  onPlan?: (from: string, to: string, preset?: ExpansionOption) => void
  onAirport?: (city: string) => void
}) {
  const player = state.airlines[viewSeat()]!
  const [sortKey, setSortKey] = useState<RouteSortKey>('profit')
  const [sortAsc, setSortAsc] = useState(false)
  const [filter, setFilter] = useState<RouteFilter>('all')
  const [routeQuery, setRouteQuery] = useState('')
  const routeSearch = useRef<HTMLInputElement>(null)
  const [allMetrics, setAllMetrics] = useState(false)
  const seat = viewSeat()
  const { locks, toggle } = usePlanningLocks(state, seat)
  // Rows depend on the snapshot alone; a sort, filter or search keystroke
  // must not re-derive capacity and rivals for every route.
  const allRows = useMemo(() => player.routes.map((r) => {
    const prev = r.history.length >= 2 ? r.history[r.history.length - 2] : undefined
    const profit = r.lastRevenue - r.lastCost
    const km = distanceKm(r.from, r.to)
    const seats = routeWeeklyCapacity(player, r, state.turn)
    // lastCapacity is seats flown across the QUARTER; weekly capacity is what
    // the schedule offers now. Mixing the two is how a load factor comes out
    // at 1300%.
    const seatsFlown = r.lastCapacity
    return {
      route: r,
      km,
      planes: player.fleet.filter((a) => a.routeId === r.id).length,
      rivals: airlinesOnPair(state, r.from, r.to, viewSeat()),
      profit,
      cost: r.lastCost,
      pax: r.lastPax,
      transfer: r.lastTransferPax,
      seats,
      // Yield: revenue per passenger carried. The number that says whether a
      // route is cheap-and-full or dear-and-empty — load factor alone cannot.
      yieldPerPax: r.lastPax > 0 ? Math.floor((r.lastRevenue * 1000) / r.lastPax) : 0,
      // Unit cost per seat flown, the airline industry's own comparison across
      // stage lengths (cost per available seat, in dollars).
      seatsFlown,
      costPerSeat: seatsFlown > 0 ? Math.floor((r.lastCost * 1000) / seatsFlown) : 0,
      marginBp: r.lastRevenue > 0 ? Math.floor((profit * 10000) / r.lastRevenue) : 0,
      profitTrend: prev === undefined ? 0 : profit - (prev.revenue - prev.cost),
      ramping: routeSpoolBp(player, r, state.turn) < 10000,
    }
  }), [state, player])
  if (player.routes.length === 0) {
    // Even before the first route, the opportunities list is the guidance
    // that matters most.
    return (
      <div>
        <p className="hint">No routes yet. Click a city on the map, then “Open route from here”.</p>
        <Suspense fallback={<p role="status">Loading expansion planner…</p>}><ExpansionPlanner state={state} onPlan={onPlan} onAirport={onAirport} /></Suspense>
      </div>
    )
  }
  const networkOverhead = Math.floor(
    (ROUTE_OVERHEAD_QUAD *
      managementUnits(player, state.turn) *
      inflationBp(state.turn) *
      (getScenario(state.scenario).rules.routeOverheadBp ?? 10000)) /
      100_000_000,
  )
  // Filters answer the questions actually asked of this table: what is losing
  // money, where am I being fought, what is still ramping, what is long-haul.
  const rows = allRows.filter((x) => {
    if (filter === 'losing' && x.profit >= 0) return false
    if (filter === 'contested' && x.rivals === 0) return false
    if (filter === 'ramping' && !x.ramping) return false
    if (filter === 'long' && x.km < 4500) return false
    const terms = routeQuery.trim().toLowerCase().replace(/[–—]/g, '-').split(/\s+/)
    const name = `${x.route.from}-${x.route.to} ${getCity(x.route.from).name} ${getCity(x.route.to).name}`.toLowerCase()
    if (!terms.every(term => name.includes(term))) return false
    return true
  })
  // Aggregates over what is ON SCREEN: filter to the losers and the totals
  // tell you what the losers cost, not what the whole network earns.
  const totals = rows.reduce(
    (acc, x) => ({
      revenue: acc.revenue + x.route.lastRevenue,
      cost: acc.cost + x.cost,
      profit: acc.profit + x.profit,
      pax: acc.pax + x.pax,
      transfer: acc.transfer + x.transfer,
      seats: acc.seats + x.seats,
      seatsFlown: acc.seatsFlown + x.seatsFlown,
    }),
    { revenue: 0, cost: 0, profit: 0, pax: 0, transfer: 0, seats: 0, seatsFlown: 0 },
  )
  // In eras won on traffic, what each route adds to the score sits beside what
  // it earns: the two rarely agree, and that is the decision.
  const goalLabel = ({ pax: 'Boardings', transfer: 'Connecting', distance: 'M pax-km' } as Partial<Record<string, string>>)[getScenario(state.scenario).objective.kind]
  const goalOf = (x: (typeof allRows)[number]) => goalLabel === 'Boardings' ? x.pax : goalLabel === 'Connecting' ? x.transfer : (x.pax * x.km) / 1_000_000
  const goalText = (n: number) => Math.round(n).toLocaleString('en-US')
  const totalLoadBp =
    totals.seatsFlown > 0 ? Math.floor((totals.pax * 10000) / totals.seatsFlown) : 0
  const totalMarginBp = totals.revenue > 0 ? Math.floor((totals.profit * 10000) / totals.revenue) : 0
  const dir = sortAsc ? 1 : -1
  rows.sort((a, b) => {
    switch (sortKey) {
      case 'name':
        return dir * `${a.route.from}${a.route.to}`.localeCompare(`${b.route.from}${b.route.to}`)
      case 'km':
        return dir * (a.km - b.km)
      case 'load':
        return dir * (a.route.lastLoadFactorBp - b.route.lastLoadFactorBp)
      case 'revenue':
        return dir * (a.route.lastRevenue - b.route.lastRevenue)
      case 'margin':
        return dir * (a.marginBp - b.marginBp)
      case 'rivals':
        return dir * (a.rivals - b.rivals)
      case 'pax':
        return dir * (a.pax - b.pax)
      case 'yield':
        return dir * (a.yieldPerPax - b.yieldPerPax)
      case 'unit':
        return dir * (a.costPerSeat - b.costPerSeat)
      case 'cost':
        return dir * (a.cost - b.cost)
      case 'goal':
        return dir * (goalOf(a) - goalOf(b))
      default:
        return dir * (a.profit - b.profit)
    }
  })
  const header = sortHeaderFactory<RouteSortKey>({
    current: sortKey,
    asc: sortAsc,
    setKey: setSortKey,
    setAsc: setSortAsc,
    defaultAscFor: (k) => k === 'name' || k === 'km' || k === 'unit',
    testPrefix: 'sort-',
  })
  return (
    <div>
    <div className="filter-bar">
      <span className="segmented" role="group" aria-label="route filter">
        {ROUTE_FILTERS.map((f) => (
          <button
            key={f.key}
            className={`segment${filter === f.key ? ' active' : ''}`}
            data-testid={`route-filter-${f.key}`}
            aria-pressed={filter === f.key}
            title={f.title}
            onClick={() => setFilter(f.key)}
          >
            {f.label}
            {f.key !== 'all' && (
              <span className="dim">
                {' '}
                {
                  allRows.filter((x) =>
                    f.key === 'losing'
                      ? x.profit < 0
                      : f.key === 'contested'
                        ? x.rivals > 0
                        : f.key === 'ramping'
                          ? x.ramping
                          : x.km >= 4500,
                  ).length
                }
              </span>
            )}
          </button>
        ))}
      </span>
      <input
        ref={routeSearch}
        type="search"
        className="filter-input"
        placeholder="City or airport code…"
        value={routeQuery}
        onChange={(e) => setRouteQuery(e.target.value)}
        data-testid="route-search"
        aria-label="Find routes by city or airport code"
      />
    <button className="metrics-toggle" aria-pressed={allMetrics} onClick={() => setAllMetrics((value) => !value)}>{allMetrics ? 'Show essential metrics' : 'Show all metrics'}</button>
    </div>
    <div className="search-feedback"><p role="status" data-testid="route-search-results">{rows.length} of {allRows.length} routes{rows.length === 0 ? ' · No matching routes. Try a city name or clear the filters.' : ' · Last quarter’s results'}</p>
      {(routeQuery !== '' || filter !== 'all') && <button onClick={() => { setRouteQuery(''); setFilter('all'); routeSearch.current?.focus() }}>Clear route filters</button>}
    </div>
    {allMetrics && <p className="hint" id="route-metrics-hint">Scroll across to compare all metrics. Route names stay in view. Contribution excludes company fixed costs.</p>}
    <div className={`table-scroll route-comparison${allMetrics ? ' expanded-metrics' : ''}`} tabIndex={allMetrics ? 0 : undefined} role={allMetrics ? 'region' : undefined} aria-label={allMetrics ? 'All route metrics' : undefined} aria-describedby={allMetrics ? 'route-metrics-hint' : undefined}><table data-testid="routes-panel-table" className={`route-table ${allMetrics ? '' : 'route-table-compact'}`}>
      <thead>
        <tr>
          {header('name', 'Route')}
          {header('km', 'km')}
          <th>Fare</th>
          <th>Service</th>
          <th>Planes</th>
          <th>Freq/wk</th>
          {header('rivals', 'Rivals')}
          {header('load', 'Load')}
          {header('pax', 'Pax/q', 'passengers carried last quarter')}
          {header('yield', 'Yield', 'revenue per passenger carried')}
          {header('unit', 'Cost/seat', 'cost per seat flown — comparable across stage lengths')}
          {header('revenue', 'Rev')}
          {header('cost', 'Cost')}
          {header('margin', 'Margin')}
          {goalLabel && header('goal', goalLabel, 'what the route added to the scenario objective last quarter')}
          {header('profit', 'Contribution', 'route revenue minus flight costs; ▲▼ compares with the previous quarter; company fixed costs are reported separately')}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => { const { route: r, km, planes, rivals: rivalsHere, profit, marginBp, profitTrend, pax, transfer, yieldPerPax, costPerSeat, cost, ramping } = row
          const freq = `${effectiveFrequency(player, r, state.turn)}/${maxRouteFrequency(player, r)}`
          return (
            <tr key={r.id} className={selectedRouteId === r.id ? 'selected-row' : undefined} data-testid={`route-${r.from}-${r.to}`}>
              <td>
                <button
                  className="link-btn route-identity"
                  data-testid={`inspect-${r.from}-${r.to}`}
                  onClick={() => onInspect(r.id)}
                  title="open route dossier"
                >
                  {r.from}–{r.to}
                  <small>{getCity(r.from).name} – {getCity(r.to).name}</small>
                </button>
              </td>
              <td>{km}</td>
              <td>${fareFor(km, r.fareLevel)}</td>
              <td>{['', 'basic', 'standard', 'premium'][r.serviceLevel]}</td>
              <td>{planes}</td>
              <td>{freq}</td>
              <td className={rivalsHere > 0 ? 'neg' : 'dim'}>{rivalsHere > 0 ? `⚔ ${rivalsHere}` : '—'}</td>
              <td>
                <span className="lf-bar">
                  <span className="lf-fill" style={{ width: `${r.lastLoadFactorBp / 100}%` }} />
                </span>
                {r.history.length ? `${(r.lastLoadFactorBp / 100).toFixed(0)}%` : '—'}
              </td>
              <td>
                {pax.toLocaleString('en-US')}
                {transfer > 0 && (
                  <span className="dim" title="of which connecting over your hubs">
                    {' '}
                    ({transfer.toLocaleString('en-US')} conn)
                  </span>
                )}
                {ramping && (
                  <span className="neg" title="new market, still attaching its share">
                    {' '}
                    ⏳
                  </span>
                )}
              </td>
              <td>{yieldPerPax > 0 ? `$${yieldPerPax}` : '—'}</td>
              <td className="dim">{costPerSeat > 0 ? `$${costPerSeat}` : '—'}</td>
              <td>{money(r.lastRevenue)}</td>
              <td className="dim">{money(cost)}</td>
              <td className={tone(marginBp)}>{pct(marginBp)}</td>
              {goalLabel && <td className="route-goal">{r.history.length ? goalText(goalOf(row)) : '—'}</td>}
              <td className={tone(profit)}>
                {r.history.length ? money(profit) : <span className="dim">Not flown yet</span>}
                {profitTrend !== 0 && (
                  <span className={tone(profitTrend)} title="vs previous quarter">
                    {' '}
                    {profitTrend > 0 ? '▲' : '▼'}
                  </span>
                )}
              </td>
            </tr>
          )
        })}
      </tbody>
      {/* The aggregate of what is on screen: filter to the losers and this row
          tells you what the losers cost, not what the network earns. */}
      <tfoot><tr data-testid="routes-totals">
        <td><strong>{rows.length === allRows.length ? 'Network' : `${rows.length} shown`}</strong></td>
        <td>—</td><td>—</td><td>—</td><td>{player.fleet.length}</td><td>—</td><td>—</td>
        <td>{totals.seatsFlown ? `${(totalLoadBp / 100).toFixed(0)}%` : '—'}</td>
        <td>{totals.pax.toLocaleString('en-US')}</td>
        <td>{totals.pax > 0 ? `$${Math.floor(totals.revenue*1000/totals.pax)}` : '—'}</td>
        <td>{totals.seatsFlown > 0 ? `$${Math.floor(totals.cost*1000/totals.seatsFlown)}` : '—'}</td>
        <td>{money(totals.revenue)}</td><td>{money(totals.cost)}</td><td>{pct(totalMarginBp)}</td>
        {goalLabel && <td className="route-goal">{goalText(rows.reduce((n, x) => n + goalOf(x), 0))}</td>}
        <td className={tone(totals.profit)}><strong>{money(totals.profit)}</strong></td>
      </tr></tfoot>
    </table></div>
    <aside className="table-note" data-testid="network-overhead" aria-label="Routes table notes">
      <p className="trend-key">▲▼ contribution vs the previous quarter · ⏳ still ramping · ⚔ rivals on the pair</p>
      <p><strong>Network management {money(networkOverhead)}/quarter</strong> for {player.routes.length} route{player.routes.length === 1 ? '' : 's'}. It grows with the square of the routes one office runs, so quality beats sprawl{(state.rulesVersion ?? 1) >= 10 && ', until a second base shares the load (Company, Projects)'}.</p>
      <div className="table-note-actions">
      <button
        className="link-btn"
        data-testid="copy-routes"
        title="copy this table as TSV — paste into any spreadsheet (raw numbers, $k)"
        onClick={() =>
          copyTsv(
            ['route', 'km', 'fareUsd', 'service', 'planes', 'rivals', 'loadBp', 'revenueK', 'marginBp', 'profitK'],
            rows.map((x) => [
              `${x.route.from}-${x.route.to}`,
              x.km,
              fareFor(x.km, x.route.fareLevel),
              x.route.serviceLevel,
              x.planes,
              x.rivals,
              x.route.lastLoadFactorBp,
              x.route.lastRevenue,
              x.marginBp,
              x.profit,
            ]),
            'Routes table',
          )
        }
      >
        ⎘ Copy as spreadsheet
      </button>
      <button
        className="link-btn"
        data-testid="balance-schedules"
        title="right-size every route to forecast demand; undo restores the previous schedules"
        onClick={() => dispatchBatch(balancedScheduleCommands(state, seat, locks))}
      >
        <Icon name="balance" /> Balance schedules
      </button>
      </div>
    </aside>
    <Suspense fallback={<p role="status">Loading network adviser…</p>}><NetworkAdvisor key={`${state.turn}-${seat}`} state={state} locks={locks} onToggle={toggle} /></Suspense>
    <PlanningWorkbench key={`${state.turn}-${seat}`} state={state} suggestions={[]} onSuggest={() => balancedScheduleCommands(state, seat, locks)} />
    <ServiceLegend />
    <Suspense fallback={<p role="status">Loading expansion planner…</p>}><ExpansionPlanner state={state} onPlan={onPlan} onAirport={onAirport} /></Suspense>
    </div>
  )
}

type FleetSortKey = 'type' | 'age' | 'util' | 'maint' | 'value'

export function FleetPanel({ state, view = 'fleet', onInspect, selectedAircraftId, onMarket }: { state: GameState; view?: 'fleet' | 'orders' | 'catalog'; onInspect?: (id: number) => void; selectedAircraftId?: number | null; onMarket?: () => void }) {
  const livery = use(LiveryContext)
  const player = state.airlines[viewSeat()]!
  const year = yearOf(state)
  const readiness = player.operationsPolicy && view === 'fleet' ? planningForecast(state, player.id).operations : undefined
  const [fleetSort, setFleetSort] = useState<FleetSortKey>('type')
  const [fleetAsc, setFleetAsc] = useState(true)
  const [fleetQuery,setFleetQuery] = useState('')
  const [idleOnly,setIdleOnly] = useState(false)
  // Renewal forecast: what the fleet costs to keep today, what the same
  // metal will cost in two years of aging and inflation, and how many
  // airframes cross into geriatric territory on the way.
  const maintAt = (turnsAhead: number): number => {
    let total = 0
    for (const a of player.fleet) {
      const t = getAircraftType(a.type)
      const aged = Math.floor(
        (t.maintBase * (10000 + (player.operationsPolicy ? OPERATIONS_MAINT_AGE_BP_PER_QUARTER : MAINT_AGE_BP_PER_QUARTER) * (a.ageQuarters + turnsAhead))) / 10000,
      )
      total += Math.floor((aged * inflationBp(state.turn + turnsAhead)) / 10000)
    }
    return Math.floor(total * fleetCommonalityBp(state, player) / 10000)
  }
  const geriatricNow = player.fleet.filter((a) => a.ageQuarters >= 48).length
  const geriatricSoon = player.fleet.filter((a) => a.ageQuarters >= 40 && a.ageQuarters < 48).length
  const fleetHeader = sortHeaderFactory<FleetSortKey>({
    current: fleetSort,
    asc: fleetAsc,
    setKey: setFleetSort,
    setAsc: setFleetAsc,
    defaultAscFor: (k) => k === 'type',
    testPrefix: 'fleet-sort-',
  })
  return (
    <div>
      <div className="page-heading"><h2>{view === 'fleet' ? 'Owned aircraft' : view === 'orders' ? 'Orders & deliveries' : 'Aircraft market'}</h2><span className="dim">{year}</span></div>
      {view === 'fleet' && <>
      <details className="fleet-policy-disclosure"><summary>Fleet policy & actions</summary><OperationsPanel state={state} mode="policy" /><ReliabilityLegend modern={!!player.operationsPolicy} />
      {player.fleet.some((a) => a.routeId === null && !a.reserve && !isGrounded(a, state.turn)) && player.routes.length > 0 && (
        <button
          data-testid="assign-all-idle"
          title="assign every idle airframe to the in-range route most starved for seats"
          onClick={assignAllIdle}
        >
          🛠 put idle fleet to work
        </button>
      )}
      {player.fleet.length > 0 && (() => {
        const rep = player.reputationBp ?? 10000
        const atRisk = player.operationsPolicy ? 0 : player.fleet.filter((a) => a.ageQuarters >= GROUNDING_AGE_QUARTERS).length
        if (atRisk === 0 && rep >= 10000) return null
        return (
          <p className={rep < 9500 ? 'neg' : 'dim'} data-testid="reliability-note">
            {atRisk > 0 && (
              <>
                {atRisk} airframe{atRisk > 1 ? 's' : ''} past {GROUNDING_AGE_QUARTERS / 4} years — old metal
                breaks, and a grounded plane still draws its crew.{' '}
              </>
            )}
            Reputation {(rep / 100).toFixed(0)}%
            {rep < 10000 && (player.operationsPolicy ? ' — uncovered passenger disruption reduces appeal' : ' — repeated groundings cost you appeal on contested pairs')}
          </p>
        )
      })()}
      {player.fleet.length > 0 && (
        <p className="dim" data-testid="renewal-forecast">
          Fleet maintenance {money(maintAt(0))}/q now → {money(maintAt(8))}/q in 2 years on the same metal
          {!player.operationsPolicy && geriatricNow > 0 && <span className="neg"> · {geriatricNow} geriatric</span>}
          {!player.operationsPolicy && geriatricSoon > 0 && <span> · {geriatricSoon} more turn geriatric within 2y</span>}{' '}
          <button
            className="link-btn"
            data-testid="copy-fleet"
            title="copy the fleet as TSV — paste into any spreadsheet (raw numbers, $k)"
            onClick={() =>
              copyTsv(
                ['aircraft', 'seats', 'ageQuarters', 'leased', 'cabin', 'maintK', 'valueK', 'route'],
                player.fleet.map((a) => {
                  const t = getAircraftType(a.type)
                  const r = player.routes.find((x) => x.id === a.routeId)
                  return [
                    t.name,
                    cabinSeats(a.type, a.cabin),
                    a.ageQuarters,
                    a.leased ? 1 : 0,
                    a.cabin,
                    Math.floor(
                      (Math.floor((t.maintBase * (10000 + (player.operationsPolicy ? OPERATIONS_MAINT_AGE_BP_PER_QUARTER : MAINT_AGE_BP_PER_QUARTER) * a.ageQuarters)) / 10000) *
                        inflationBp(state.turn)) /
                        10000,
                    ),
                    a.leased ? 0 : resaleValue(a.type, a.ageQuarters),
                    r ? `${r.from}-${r.to}` : 'idle',
                  ]
                }),
                'Fleet table',
              )
            }
          >
            ⎘ Copy as spreadsheet
          </button>
        </p>
      )}
      </details>
      <div className="fleet-filters"><input type="search" aria-label="Find aircraft" placeholder="Find aircraft or route…" value={fleetQuery} onChange={(e)=>setFleetQuery(e.target.value)} /><label><input type="checkbox" checked={idleOnly} onChange={(e)=>setIdleOnly(e.target.checked)} /> Unassigned only</label>{(fleetQuery || idleOnly) && <button onClick={() => { setFleetQuery(''); setIdleOnly(false) }}>Clear aircraft filters</button>}</div>
      {(() => {
        // Row models first so sorting works on exactly what the cells show.
        const fleetRows = player.fleet.filter((a) => {
          const r=player.routes.find((r)=>r.id===a.routeId)
          return (!idleOnly || a.routeId===null && !a.reserve && !isGrounded(a,state.turn)) && `${a.id} ${shipName(livery, a.id) ?? ''} ${getAircraftType(a.type).name} ${r ? `${r.from}-${r.to} ${getCity(r.from).name} ${getCity(r.to).name}` : ''}`.toLowerCase().includes(fleetQuery.trim().toLowerCase())
        }).map((a) => {
          const type = getAircraftType(a.type)
          const route = player.routes.find((r) => r.id === a.routeId)
          const utilBp = Math.min(10000, player.routes.reduce((total, r) => {
            const alloc = allocateTrips(player, r, state.turn).find((x) => x.aircraftId === a.id)
            const maxTrips = roundTripsPerWeek(a.type, distanceKm(r.from, r.to))
            return total + (alloc && maxTrips > 0 ? Math.floor(alloc.trips * 10000 / maxTrips) : 0)
          }, 0))
          const maint = Math.floor(
            (Math.floor((type.maintBase * (10000 + (player.operationsPolicy ? OPERATIONS_MAINT_AGE_BP_PER_QUARTER : MAINT_AGE_BP_PER_QUARTER) * a.ageQuarters)) / 10000) *
              inflationBp(state.turn)) /
              10000,
          )
          const value = a.leased ? 0 : resaleValue(a.type, a.ageQuarters)
          return { a, type, route, utilBp, maint, value }
        })
        const fdir = fleetAsc ? 1 : -1
        fleetRows.sort((x, y) => {
          switch (fleetSort) {
            case 'age':
              return fdir * (x.a.ageQuarters - y.a.ageQuarters)
            case 'util':
              return fdir * (x.utilBp - y.utilBp)
            case 'maint':
              return fdir * (x.maint - y.maint)
            case 'value':
              return fdir * (x.value - y.value)
            default:
              return fdir * (x.type.name.localeCompare(y.type.name) || x.a.id - y.a.id)
          }
        })
        const fheader = fleetHeader
        return (
      <><p className="search-feedback" role="status">{fleetRows.length} of {player.fleet.length} aircraft{fleetRows.length === 0 ? ' · No matching aircraft. Try another name or clear the filters.' : ''}</p>
      <div className="table-scroll"><table className="fleet-table" data-testid="fleet-table">
        <thead>
          <tr>
            {fheader('type', 'Aircraft')}
            {fheader('age', 'Age')}
            {fheader('util', 'Utilization', 'weekly utilization across primary, secondary and standby-cover assignments')}
            {fheader('maint', 'Maint/q', 'maintenance before fleet commonality; the fleet total above includes the family adjustment')}
            {player.operationsPolicy && <th>Readiness</th>}
            {fheader('value', 'Value')}
            <th>Cabin</th>
            <th>Assignment</th>
          </tr>
        </thead>
        <tbody>
          {fleetRows.map(({ a, type, route, utilBp, maint, value }, i) => {
            const geriatric = !player.operationsPolicy && a.ageQuarters >= 48
            // Sorted by type, each family opens with one summary row — how
            // many, how many idle, average age, where they are based — so a
            // long fleet reads as a handful of groups rather than sixty rows.
            const family = fleetSort === 'type' && fleetRows[i - 1]?.type.id !== type.id ? fleetRows.filter((x) => x.type.id === type.id) : null
            const summary = family && family.length >= 2 ? (() => {
              const idle = family.filter((x) => !x.route && !x.a.reserve && !isGrounded(x.a, state.turn)).length
              const bases = new Map<string, number>()
              for (const x of family) bases.set(aircraftBase(player, x.a), (bases.get(aircraftBase(player, x.a)) ?? 0) + 1)
              const avgAge = family.reduce((n, x) => n + x.a.ageQuarters, 0) / family.length / 4
              return `${family.length} × ${type.name} · ${idle ? `${idle} idle · ` : ''}avg age ${avgAge.toFixed(1)}y · ${[...bases.entries()].sort((p, q) => q[1] - p[1]).map(([b, n]) => `${b} ${n}`).join(', ')}`
            })() : null
            return (<Fragment key={a.id}>
              {summary && <tr className="fleet-group" data-testid={`fleet-group-${type.id}`}><td colSpan={player.operationsPolicy ? 8 : 7}><div><AircraftArt type={type.id} /><span>{summary}</span></div></td></tr>}
              <tr className={selectedAircraftId === a.id ? 'selected-row' : undefined}>
                <td>
                  <button className="link-btn entity-name" data-testid={`inspect-aircraft-${a.id}`} onClick={() => onInspect?.(a.id)}>{type.name} <small>#{a.id}</small></button> {a.leased && <span className="dim">(leased)</span>}{' '}
                  {shipName(livery, a.id) && <em className="ship">{shipName(livery, a.id)}</em>}<span className="dim">{cabinSeats(a.type, a.cabin)} seats, {type.rangeKm.toLocaleString()} km</span>
                </td>
                <td className={geriatric ? 'neg' : ''} title={geriatric ? 'maintenance hog — consider retiring' : undefined}>
                  {(a.ageQuarters / 4).toFixed(1)}y
                </td>
                <td>
                  {route || utilBp > 0 ? (
                    <>
                      <span className="lf-bar">
                        <span className="lf-fill" style={{ width: `${utilBp / 100}%` }} />
                      </span>
                      {Math.round(utilBp / 100)}%
                    </>
                  ) : (
                    <>
                      <span className={a.charter ? 'dim' : 'neg'} title={a.charter ? `earns ${money(a.charter.payK)} a quarter` : 'idle metal still draws salaries and ownership'}>
                        {a.charter ? `On charter to ${getCity(a.charter.to).name}` : a.reserve ? 'Standby' : isGrounded(a, state.turn) ? 'Maintenance' : 'Parked'}
                      </span>{' '}
                      {(() => {
                        // Best use for this airframe: the in-range route most
                        // starved for seats — one click assigns and schedules.
                        if (a.reserve || isGrounded(a, state.turn)) return null
                        let bestRoute: (typeof player.routes)[number] | null = null
                        let bestGap = 0
                        for (const r of player.routes) {
                          const rkm = distanceKm(r.from, r.to)
                          if (rkm > type.rangeKm) continue
                          const gap = pairWeeklyDemand(state, r.from, r.to) - routeWeeklyCapacity(player, r, state.turn)
                          if (gap > bestGap) {
                            bestGap = gap
                            bestRoute = r
                          }
                        }
                        if (!bestRoute) return null
                        return (
                          <button
                            className="link-btn"
                            data-testid={`suggest-${a.id}`}
                            title={`${bestGap.toLocaleString('en-US')} unmet weekly seats there`}
                            onClick={() => assignAndSchedule(state, a.id, bestRoute.id)}
                          >
                            → {bestRoute.from}–{bestRoute.to}?
                          </button>
                        )
                      })()}
                    </>
                  )}
                </td>
                <td className={geriatric ? 'neg' : 'dim'}>{money(maint)}</td>
                {player.operationsPolicy && <td>{readiness && (() => {
                  // Fully available is the norm and says nothing; only downtime is worth a number.
                  const off = readiness.aircraft.find(f => f.aircraftId === a.id)?.unavailableMinutes ?? 0
                  return off > 0 ? <div className="neg">{(100 - off * 100 / (13 * 7 * 24 * 60)).toFixed(1)}% available</div> : null
                })()}<span className="dim">{a.operations?.checkStart !== undefined ? 'Check booked' : checkDueIn(player, a, state.turn) === 0 ? 'Check due' : `Check in ${checkDueIn(player, a, state.turn)}q`}</span></td>}
                <td className="dim">{a.leased ? '—' : money(value)}</td>
                <td>{['','Dense','Standard','Premium'][a.cabin]}</td>
                <td>{route ? `${route.from}–${route.to}` : a.charter ? `Charter to ${getCity(a.charter.to).name}` : a.reserve ? 'Standby' : isGrounded(a,state.turn) ? 'Maintenance' : 'Unassigned'}</td>
              </tr>
            </Fragment>)
          })}

        </tbody>
      </table></div></>
        )
      })()}
      <CabinLegend modern={(state.rulesVersion ?? 1) >= 5} />
      </>}
      {view === 'orders' && <>{player.orders.length === 0 ? <QuietLine state={state} onMarket={onMarket} /> : <ProductionLine airline={player} />}</>}
      {view === 'catalog' && <><ReliabilityLegend modern={!!player.operationsPolicy} /><Shop state={state} /></>}
    </div>
  )
}

export function AirportsPanel({ state }: { state: GameState }) {
  const player = state.airlines[viewSeat()]!
  const [onlyMine, setOnlyMine] = useState(true)
  const [query, setQuery] = useState('')
  // Your airports first (held slots, then usage), the rest of the world by
  // city mass — one list, comparable, filterable, searchable.
  const q = query.trim().toLowerCase()
  const cities = [...CITIES]
    .filter((c) => q === '' || c.name.toLowerCase().includes(q) || c.id.toLowerCase().includes(q))
    .filter(
      (c) =>
        q !== '' || // a search overrides the only-mine filter — you searched for a reason
        !onlyMine ||
        slotsHeld(player, c.id) > 0 ||
        player.slotRequests.some((r) => r.city === c.id),
    )
    .sort((a, b) => {
      const ha = slotsHeld(player, a.id)
      const hb = slotsHeld(player, b.id)
      if (ha !== hb) return hb - ha
      const ma = a.pop * 4 + a.biz * 3 + a.tour * 2
      const mb = b.pop * 4 + b.biz * 3 + b.tour * 2
      return mb - ma
    })
  // Capacity held with nothing flying it, everywhere but the home base.
  const idleCities = CITIES.filter((c) => c.id !== player.hq)
    .map((c) => ({ city: c.id, count: slotsHeld(player, c.id) - slotsUsed(player, c.id) }))
    .filter((i) => i.count > 0)
  const idleCount = idleCities.reduce((n, i) => n + i.count, 0)
  const idleRent = idleCities.reduce((n, i) => n + i.count * slotRent(i.city), 0)
  return (
    <div data-testid="airports-panel">
      <label className="dim">
        <input
          type="checkbox"
          data-testid="airports-only-mine"
          checked={onlyMine}
          onChange={(e) => setOnlyMine(e.target.checked)}
        />{' '}
        Only my airports
      </label>{' '}
      <input
        placeholder="find a city…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        data-testid="airports-search"
      />
      <SlotLegend />
      {idleCities.length > 1 && (
        <p data-testid="idle-slots">
          You rent {plural(idleCount, 'slot')} that nothing flies, for {money(idleRent)} a quarter.{' '}
          <ConfirmButton
            className="link-btn"
            label="Hand them all back"
            confirmLabel={`Give up ${plural(idleCount, 'slot')} in ${plural(idleCities.length, 'city', 'cities')}?`}
            title="They return to each airport’s pool. Undo works until the quarter ends."
            data-testid="idle-slots-return"
            onConfirm={() => dispatchBatch(idleCities.map((i) => ({ type: 'release_slots', city: i.city, count: i.count })))}
          />
        </p>
      )}
      <div className="table-scroll"><table>
        <thead>
          <tr>
            <th>City</th>
            <th>Slots held / used</th>
            <th title="allocated across all airlines vs the city's pool, and who is waiting">Pool</th>
            <th title="quarterly rent on the slots you hold here">Rent/q</th>
            <th title="last quarter's passengers on your routes touching this city">Pax/q</th>
            <th title="last quarter's route P&L attributed here (half to each endpoint)">P&L/q</th>
            <th title="the authority's next building programme">Next build</th>
            <th><span className="visually-hidden">Action</span></th>
          </tr>
        </thead>
        <tbody>
          {cities.map((c) => {
            const held = slotsHeld(player, c.id)
            const used = slotsUsed(player, c.id)
            const allocated = slotsAllocated(state, c.id)
            const pool = cityPool(state, c.id)
            const remaining = slotsRemaining(state, c.id)
            const queue = slotQueue(state, c.id)
            const myPlace = queue.findIndex((entry) => entry.airline === viewSeat())
            const expansion = nextExpansion(state, c.id)
            const fee = slotFee(c.id)
            // The city as a business: traffic and P&L across every route
            // touching it (each route splits evenly between its endpoints).
            let cityPax = 0
            let cityProfitHalves = 0
            for (const r of player.routes) {
              if (r.from !== c.id && r.to !== c.id) continue
              cityPax += r.lastPax
              cityProfitHalves += r.lastRevenue - r.lastCost
            }
            const cityProfit = Math.floor(cityProfitHalves / 2)
            // Capacity held with nothing flying it still bills every quarter.
            const idle = c.id !== player.hq && held - used > 0
            return (
              <tr key={c.id}>
                <td>
                  {c.name} <span className="dim">({c.id})</span>
                </td>
                <td>
                  {held} / {used}
                  {idle && ' '}
                  {idle && (
                    <ConfirmButton
                      // Idle slots are a warning only when the rent is real money;
                      // one spare slot at a small field is a quiet link, not an alarm.
                      className={`link-btn slot-release ${(held - used) * slotRent(c.id) >= 200 ? 'neg' : 'dim'}`}
                      label={`${(held - used) * slotRent(c.id) >= 200 ? '⚠ ' : ''}hand back ${held - used}`}
                      confirmLabel="give them up?"
                      title={`${held - used} unused — ${money((held - used) * slotRent(c.id))}/q of rent buying nothing. Released slots go back to the pool.`}
                      data-testid={`release-${c.id}`}
                      onConfirm={() => dispatch({ type: 'release_slots', city: c.id, count: held - used })}
                    />
                  )}
                </td>
                <td className={remaining <= 0 ? 'neg' : 'dim'}>
                  {allocated}/{pool}
                  {queue.length > 0 && <span className="dim"> · {queue.length} in line</span>}
                </td>
                <td className={held > 0 && c.id !== player.hq ? '' : 'dim'}>{c.id === player.hq ? 'Free at home' : held > 0 ? money(held * slotRent(c.id)) : '—'}</td>
                <td className="dim">{cityPax > 0 ? cityPax.toLocaleString('en-US') : '—'}</td>
                <td className={cityPax === 0 ? 'dim' : cityProfit >= 0 ? 'pos' : 'neg'}>
                  {cityPax > 0 ? money(cityProfit) : '—'}
                </td>
                <td className="dim" data-testid={`expansion-${c.id}`} title={expansion.name}>
                  +{plural(expansion.slots, 'slot')} {inQuarters(expansion.quartersAway)}
                </td>
                <td>
                  {myPlace >= 0 ? (
                    <button
                      data-testid={`cancel-${c.id}`}
                      title={`#${myPlace + 1} in line — ${money(fee)} refunded if you leave`}
                      onClick={() => dispatch({ type: 'cancel_slot_request', city: c.id })}
                    >
                      #{myPlace + 1} in line. Leave?
                    </button>
                  ) : (
                    <button
                      disabled={player.cash < fee}
                      data-testid={`request-${c.id}`}
                      title={
                        remaining > 0
                          ? `${SLOTS_PER_GRANT} slots, served from next quarter`
                          : `full — the list moves when ${expansion.name} opens in ${expansion.quartersAway}q`
                      }
                      onClick={() => dispatch({ type: 'request_slots', city: c.id })}
                    >
                      Request {money(fee)}
                    </button>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table></div>
    </div>
  )
}

// Split-out screens re-exported so callers keep one panels entry point.
export { FinancePanel } from './FinancePanel'
export { ReportPanel } from './ReportPanel'
