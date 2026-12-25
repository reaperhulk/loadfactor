import { ScenarioSelect } from './Menu'
import { DilemmaCard } from './DilemmaCard'
import { AuctionCard } from './AuctionCard'
import { JobOffer } from './JobOffer'
import { campaignTitle } from './bosses'
import { BuildStamp, SaveWarning } from './Chrome'
import { needsFullReport, whyStop } from './quarterPacing'
import { DepartureBoard, boardRows } from './DepartureBoard'
import { reducedMotion, useDisplayPreferences } from './display'
import type { FlowFocus } from './PassengerFlows'
import { PlanTray } from './PlanTray'
import type { ExpansionOption } from '../engine/expansion'
import { useInbox } from './inbox'
import { Celebration, useCelebration } from './Celebration'
import { planningForecast } from './forecast'
import { forecastRange } from './forecastRange'
import { LiveryContext, PLAIN } from './livery'
import { AREA_PAGES, PAGE_LABELS, PAGE_SHORT_LABELS, areaFor, type WorkspaceArea, type WorkspacePage } from './workspace'
import { DisplaySettings } from './DisplaySettings'
import { Dialog } from './Dialog'
import { AudioSettings } from './AudioSettings'
import { ManagementBrief } from './ManagementBrief'
import { identityOf } from '../engine/version'
import { lazy, memo, Suspense, useMemo, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { catalogFor, getAircraftType } from '../data/aircraft'
import { getEventDef } from '../data/events'
import { nextMark } from '../data/medals'
import { DOZEN_TAILS, HOUSE_RULES } from '../data/houseRules'
import { tailsHeld } from '../engine/houseRules'
import { careerQuarters } from '../engine/encore'
import { getScenario, objectiveOf } from '../data/scenarios'
import { netWorth, networkCities, objectiveQualified, objectiveScore, quarterOf, yearOf, isGrounded } from '../engine/queries'
import { nextExpansion } from '../engine/slots'
// Inspectors and the launch dialog are lazy like the report surfaces: they
// open on a click, never on the first paint, and the eager shell has a
// 190 KiB budget to keep.
import { CityPanel } from './CityPanel'
import { RouteDossier } from './RouteDossier'
import { RouteSetupDialog } from './RouteSetupDialog'
import { CoachMarks } from './CoachMarks'
import { useCountUp } from './countUp'
import { holdCues, isMuted, setMuted } from './sounds'
import { ActiveDeals, OfferCard } from './OfferCard'
import { DeskTimeline } from './DeskTimeline'
import { AircraftDossier } from './AircraftDossier'
import { AirportsPanel, FleetPanel, RoutesPanel } from './panels'
const loadRivalsPanel = () => import('./RivalsPanel').then(m=>({default:m.RivalsPanel}))
const RivalsPanel = lazy(loadRivalsPanel)
import { canEndQuarter, getLastSentLink, mpStatus, passSeat, receiveTurn, seatOrder, sendSitting, viewSeat,
  canUndo,
  dispatch,
  getChallengeTarget,
  flyOn,
  getLivery,
  getPlayerColor,
  getSession,
  type FlownOn,
  undoLastAction,
} from './session'
import { subscribe } from './session'
import {
  CabinLegend,
  HedgeLegend,
  HubLegend,
  BasesLegend, PactsLegend, TeamLegend, ChartersLegend, TitlesLegend, DilemmasLegend, AuctionsLegend, LandmarksLegend, ProjectsLegend,
  MarketingLegend,
  SeasonLegend,
  ReliabilityLegend,
  RivalryLegend,
  ServiceLegend,
  SharesLegend, SlotLegend,
  SpoolLegend,
  TakeoverLegend,
} from './legends'
import { EVENT_ICONS, EVENT_NAMES, ToastStack } from './toasts'
import type { GameEvent, Replay, Route } from '../engine'
import { copyText, inQuarters, money, objectiveValue, tone, signed } from './format'
import { Icon } from './Icon'

type Tab = 'routes' | 'fleet' | 'airports' | 'rivals' | 'finance' | 'report'

const loadQuarterReview = () => import('./QuarterReview').then(({ QuarterReview }) => ({ default: QuarterReview }))
const QuarterReview = lazy(loadQuarterReview)
const loadReportCard = () => import('./ReportCard').then(({ ReportCard }) => ({ default: ReportCard }))
const ReportCard = lazy(loadReportCard)
const loadReportPanel = () => import('./ReportPanel').then(({ ReportPanel }) => ({ default: ReportPanel }))
const ReportPanel = lazy(loadReportPanel)
const loadFinancePanel = () => import('./FinancePanel').then(m=>({default:m.FinancePanel}))
const FinancePanel = lazy(loadFinancePanel)
const FrameDiagnostics = lazy(() => import('./FrameDiagnostics').then(m=>({default:m.FrameDiagnostics})))
const loadOperationsBoard = () => import('./OperationsBoard').then(m=>({default:m.OperationsBoard}))
const OperationsBoard = lazy(loadOperationsBoard)
const loadCapitalOutlook = () => import('./CapitalOutlook').then(m=>({default:m.CapitalOutlook}))
const CapitalOutlook = lazy(loadCapitalOutlook)
const CareerEnding = lazy(() => import('./CareerEnding').then((m) => ({ default: m.CareerEnding })))
const loadPostcardsPanel = () => import('./PostcardsPanel').then(m=>({default:m.PostcardsPanel}))
const PostcardsPanel = lazy(loadPostcardsPanel)
const Post = lazy(() => import('./Post').then(m=>({default:m.Post})))
const DeskWindow = lazy(() => import('./DeskWindow').then(m=>({default:m.DeskWindow})))
const loadPaintShop = () => import('./PaintShop').then(m=>({default:m.PaintShop}))
const PaintShop = lazy(loadPaintShop)
const loadProjectsPanel = () => import('./ProjectsPanel').then(m=>({default:m.ProjectsPanel}))
const ProjectsPanel = lazy(loadProjectsPanel)
import { AirportShares } from './AirportShares'
const loadCharterPanel = () => import('./CharterPanel').then((m) => ({ default: m.CharterPanel }))
const CharterPanel = lazy(loadCharterPanel)
const loadTeamPanel = () => import('./TeamPanel').then(m=>({default:m.TeamPanel}))
const TeamPanel = lazy(loadTeamPanel)
// Navigation keeps the desk and route editor mounted. Their subscriptions
// still update independently, but changing tabs need not rebuild every row.
const RouteTable = memo(RoutesPanel)
const DeskBrief = memo(ManagementBrief)
const MapView = memo(lazy(() => import('./MapView').then(({ MapView }) => ({ default: MapView }))))
const ReplayViewer = lazy(() => import('./ReplayViewer').then(({ ReplayViewer }) => ({ default: ReplayViewer })))

const TABS: readonly Tab[] = ['routes', 'fleet', 'airports', 'rivals', 'finance', 'report']

function MuteToggle() {
  const [muted, setMutedState] = useState(isMuted)
  return (
    <button
      className="mute-toggle"
      data-testid="mute-toggle"
      aria-label={muted ? 'unmute sounds' : 'mute sounds'}
      onClick={() => {
        setMuted(!muted)
        setMutedState(!muted)
      }}
    >
      <Icon name={muted ? 'mute' : 'volume'} /> {muted ? 'Unmute' : 'Mute'}
    </button>
  )
}

// Final standings, ranked — the scenario is a race, show the podium.
// The objective as a bar, not just two numbers: how far along the era's own
// scoring you are, read in one glance from the HUD.
function ObjectiveBar({ scenario, value, target, unit, qualified, gentle }: { gentle: boolean; scenario: string; value: number; target: number; unit: 'money' | 'count' | 'rate'; qualified: boolean }) {
  // Past the target the bar aims at the next medal, so a lead still has
  // somewhere to go.
  const met = target > 0 && value >= target, next = met && !gentle ? nextMark(scenario, target, value) : null
  const goal = next?.at ?? target
  const pct = goal > 0 ? Math.max(0, Math.min(100, Math.floor((value * 100) / goal))) : 0
  return (<>
    <span className="objective-bar" data-testid="objective-bar" aria-hidden="true">
      <span className={`objective-fill${met ? ' met' : ''}`} style={{ width: `${pct}%` }} />
      {next && <i style={{ left: `${Math.round((target * 100) / goal)}%` }} />}
    </span>
    {met && qualified && <span className="objective-met" data-testid="objective-met" title={gentle ? 'against gentle rivals, passing the target is enough' : 'medals are for winning careers: finish first to take one home'}>✓ met · {next ? `${next.medal} at ${objectiveValue(next.at, unit)}` : gentle ? 'a win takes bronze' : 'gold standard'}</span>}
  </>)
}

// Keep animation state in the two text leaves. Updating a balance must not
// reconcile the map and every retained workspace page on each animation frame.
function AnimatedMoney({ value }: { value: number }) {
  return money(useCountUp(value))
}

const NO_EVENTS: GameEvent[] = []

function useMapEvents(events: readonly GameEvent[], seat: number, routes: readonly Route[]) {
  return useMemo(() => {
    const newRouteIds = new Set<number>()
    const newSlotCities = new Set<string>()
    for (const e of events) {
      if (e.type === 'route_opened' && e.airline === seat) newRouteIds.add(e.routeId)
      if (e.type === 'slots_granted' && e.airline === seat) newSlotCities.add(e.city)
    }
    // Acquired routes are appended to the acquiring airline.
    const deal = events.find(e => e.type === 'rival_acquired' && e.airline === seat)
    const acquiredRouteIds = deal?.type === 'rival_acquired' && deal.routes > 0
      ? new Set(routes.slice(-deal.routes).map(r => r.id)) : new Set<number>()
    return { newRouteIds, newSlotCities, acquiredRouteIds }
  }, [events, seat, routes])
}

function GameScreen({ onWatchReplay }: { onWatchReplay: (r: Replay) => void }) {
  useEffect(() => {
    // Keep first paint light, then warm the quarter flow for offline play.
    const warm = () => { void Promise.allSettled([loadQuarterReview(), loadReportCard(), loadReportPanel(), loadRivalsPanel(), loadFinancePanel(), loadOperationsBoard(), loadCapitalOutlook(), import('./PassengerFlows')]) }
    const timer = window.setTimeout(warm, 500)
    window.addEventListener('online', warm)
    return () => { clearTimeout(timer); window.removeEventListener('online', warm) }
  }, [])
  const session = getSession()!
  const state = session.state, seat = viewSeat(), player = state.airlines[seat]!
  // The turn whose departure board is playing; its scenes, toasts and report
  // wait behind it.
  const [flying, setFlying] = useState<number | null>(null)
  const landed = useCallback(() => { setFlying(null); holdCues(false) }, [])
  const celebration = useCelebration(session.lastEvents, seat, state.phase === 'planning', state.turn)
  const scenario = getScenario(state.scenario)
  // A new career opens on the Desk, where the first-market choices and the
  // flight-school card live; a career already under way reopens on the map.
  const [tab, setTabState] = useState<WorkspacePage>(() => state.turn === 0 && player.routes.length === 0 ? 'desk' : 'map')
  const [visited, setVisited] = useState<ReadonlySet<WorkspacePage>>(() => new Set(['map', 'desk']))
  const lastPage = useRef<Record<WorkspaceArea, WorkspacePage>>({ desk: 'desk', network: 'map', fleet: 'fleet', company: 'finance' })
  const setTab = useCallback((page: WorkspacePage) => {
    lastPage.current[areaFor(page)] = page
    setVisited((old) => old.has(page) ? old : new Set([...old, page]))
    setTabState(page)
  }, [])
  const area = areaFor(tab)
  // On a phone the tab strip scrolls: keep the current tab in view.
  useEffect(() => {
    document.querySelector(`[data-testid="tab-${tab}"]`)?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
  }, [tab])
  const [flowFocus, setFlowFocus] = useState<FlowFocus | null>(null)
  const [selectedCity, setSelectedCity] = useState<string | null>(null)
  const [selectedRoute, setSelectedRoute] = useState<number | null>(null)
  const [selectedAircraft, setSelectedAircraft] = useState<number | null>(null)
  const inspectedAircraft = player.fleet.find((a) => a.id === selectedAircraft)
  const inspectedRoute = player.routes.find((r) => r.id === selectedRoute)
  const [routeFrom, setRouteFrom] = useState<string | null>(null)
  const [pendingRoute, setPendingRoute] = useState<{ from: string; to: string; preset?: Pick<ExpansionOption, 'aircraftId' | 'frequency'> } | null>(null)
  const display = useDisplayPreferences()
  const [quietTurn,setQuietTurn]=useState<number | null>(null)
  const [showReport, setShowReport] = useState(false)
  const [showReview, setShowReview] = useState(false)
  const [showHelp, setShowHelp] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const forecast = planningForecast(state, seat)
  const range = forecastRange(state, seat, forecast)
  const attentionCount = useInbox(state, seat, forecast.cashAfter, tab === 'desk')
  const highlightFlow = (focus: FlowFocus) => { setFlowFocus(focus); setSelectedCity(null); setSelectedRoute(null); setTab('map') }
  const handleCityClick = useCallback((cityId: string): void => {
    setFlowFocus(null)
    setSelectedRoute(null)
    if (routeFrom !== null && routeFrom !== cityId) {
      setPendingRoute({ from: routeFrom, to: cityId }); setRouteFrom(null)
    } else if (routeFrom === cityId) setRouteFrom(null)
    else setSelectedCity(selectedCity === cityId ? null : cityId)
  }, [routeFrom, selectedCity, setSelectedCity, setRouteFrom, setSelectedRoute, setFlowFocus, setPendingRoute])
  const openAircraft = useCallback((id: number) => {
    setSelectedAircraft(id)
    setTab('fleet')
  }, [setTab, setSelectedAircraft])
  const openRoute = useCallback((id: number) => {
    setSelectedRoute(id)
    setTab('routes')
  }, [setTab, setSelectedRoute])
  const planRoute = useCallback((from: string, to: string, preset?: Pick<ExpansionOption, 'aircraftId' | 'frequency'>) => {
    setPendingRoute({ from, to, preset })
  }, [setPendingRoute])
  const openAirport = useCallback((city: string) => {
    setTab('map')
    setSelectedCity(city)
    setSelectedRoute(null)
  }, [setTab, setSelectedCity, setSelectedRoute])
  const focusRoute = useCallback((routeId: number) => {
    setFlowFocus(null)
    setSelectedCity(null)
    setRouteFrom(null)
    setSelectedRoute(routeId)
  }, [setFlowFocus, setSelectedCity, setRouteFrom, setSelectedRoute])
  const inspectRoute = (routeId: number): void => {
    focusRoute(routeId)
    if (tab !== 'map') setTab('routes')
  }
  const mapEvents = useMapEvents(session.lastEvents, seat, player.routes)
  const closeRoute = (): void => {
    const r = player.routes.find((r) => r.id === selectedRoute)
    setSelectedRoute(null)
    if (r) requestAnimationFrame(() => (document.querySelector<HTMLElement>(`[data-testid="inspect-${r.from}-${r.to}"]`) ?? document.querySelector<HTMLElement>('[data-testid=route-search]'))?.focus({ preventScroll: true }))
  }
  const clearSelection = (): void => {
    setFlowFocus(null)
    setSelectedRoute(null); setSelectedAircraft(null); setSelectedCity(null); setRouteFrom(null)
  }
  // The quarters flown in one go, for the report that ends them.
  const [flownOn, setFlownOn] = useState<FlownOn | null>(null)
  const endQuarter = (toYearEnd = false): void => {
    if (getSession()?.state.phase !== 'planning' || !canEndQuarter()) return
    if (getSession()?.mode === 'hotseat') clearSelection()
    const flownTurn = state.turn
    setShowReview(false); holdCues(true)
    const trip = toYearEnd ? flyOn(whyStop) : null
    if (!trip) dispatch({ type: 'end_quarter' })
    setFlownOn(trip && (trip.turns.length > 1 || trip.reason) ? trip : null)
    const next=getSession()
    if (next && display.board && !reducedMotion() && next.mode !== 'hotseat' && boardRows(next.state, next.reportEvents, seat).length > 0) setFlying(toYearEnd ? next.state.turn - 1 : flownTurn)
    else holdCues(false)
    const full=!display.quietReports || !!trip || !next || needsFullReport(next.state,next.reportEvents,seat)
    setShowReport(full); setQuietTurn(full ? null : next!.state.turn); if(!full) setTab('desk')
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const target = e.target as HTMLElement | null
      if (e.defaultPrevented || document.querySelector('[role=dialog]')) return
      if (e.key === 'Escape') {
        setSelectedRoute(null); setSelectedAircraft(null); setPendingRoute(null)
        setRouteFrom((armed) => { if (armed === null) setSelectedCity(null); return null })
        return
      }
      if (target?.closest('input, select, textarea, [contenteditable=true]')) return
      if (target?.closest('.table-scroll[tabindex]') && [' ', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return
      if (e.altKey || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() !== 'z')) return
      if (target?.closest('button, summary, a[href], [role=button]') && [' ', 'e', 'E', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        if (undoLastAction()) e.preventDefault()
      } else if ([' ', 'e', 'E'].includes(e.key)) {
        e.preventDefault()
        if (getSession()?.state.phase === 'planning' && canEndQuarter()) setShowReview(true)
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        const s = getSession()?.state
        if (!s) return
        const cities = [...networkCities(s.airlines[viewSeat()]!)].sort()
        if (!cities.length) return
        e.preventDefault(); setTab('map'); setSelectedRoute(null)
        const step = e.key === 'ArrowRight' ? 1 : -1
        setSelectedCity((cur) => { const idx = cur !== null ? cities.indexOf(cur) : step > 0 ? -1 : 0; return cities[(idx + step + cities.length) % cities.length]! })
      } else if (e.key >= '1' && e.key <= String(TABS.length)) setTab(TABS[Number(e.key) - 1]!)
      else if (e.key === '?') setShowHelp((h) => !h)

    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [setTab])
  // An offer heads the desk, except that a parked aircraft costs money today
  // and an offer with quarters to run does not.
  const offersWait = player.fleet.some((a) => a.routeId === null && !a.reserve && !isGrounded(a, state.turn))
    && !state.world.offers.some((o) => (o.airline ?? 0) === seat && o.expiresTurn <= state.turn)
  const livery = getPlayerColor()
  return <LiveryContext value={getLivery() ?? PLAIN}><main className={`game game-shell era-${Math.min(2000, Math.max(1960, Math.floor(yearOf(state) / 10) * 10))}`} style={livery ? ({ '--livery': livery } as React.CSSProperties) : undefined}>
    {/* First tab stop: past the header, status strip and both nav rows
        straight into the page being worked on. */}
    <a className="skip-link" href="#workspace-content" data-testid="skip-link" onClick={(e) => { e.preventDefault(); document.getElementById('workspace-content')?.focus() }}>Skip to content</a>
    <SaveWarning />
    <header className="app-header" data-testid="app-header">
      <div className="airline-brand"><Icon name="aircraft" /><div><h1 title={player.name}>{player.name}</h1><small>Load Factor</small></div></div>
      <span className="app-date"><span data-testid="date">{yearOf(state)} Q{quarterOf(state)}</span><small data-testid="race-clock">{Math.max(0, careerQuarters(state) - state.turn)}q left</small></span>
      {/* Not a separate inbox: the Desk is where new items live. The button
          says so, and lands on the Desk's heading. */}
      <button className="inbox-button" data-testid="open-inbox" aria-label={attentionCount ? `Desk · ${attentionCount} new` : 'Desk'} title="Go to the Desk. The count is what is new since your last visit; opening the Desk marks it as seen." onClick={() => { setTab('desk'); requestAnimationFrame(() => document.getElementById('desk-heading')?.focus()) }}><Icon name="inbox" /><span>Desk</span>{attentionCount > 0 && <b aria-hidden="true">{attentionCount} new</b>}</button>
      <button className="settings-button" data-testid="open-settings" aria-label="Open settings" onClick={() => setShowSettings(true)}><Icon name="settings" /></button>
    </header>
    <div className="turn-actions" data-testid="turn-actions"><span className="mobile-profit"><small>Planned net profit</small><strong className={tone(forecast.profit)}>{money(forecast.profit)}</strong>{range.low !== range.high && <small className="hud-range">{money(range.low)} to {money(range.high)}</small>}</span>
        {state.phase === 'planning' &&
          (() => {
            const sess = getSession()!
            if (sess.mode === 'hotseat') {
              const order = seatOrder()
              const at = order.indexOf(sess.activeSeat)
              const next = order[at + 1]
              return (
                <span className="hotseat-controls">
                  <span className="seat-chip" data-testid="active-seat">
                    🎮 {state.airlines[sess.activeSeat]!.name}
                  </span>
                  {next !== undefined ? (
                    <button
                      className="end-quarter"
                      data-testid="pass-seat"
                      onClick={() => { clearSelection(); passSeat() }}
                    >
                      Done — pass to {state.airlines[next]!.name} ▶
                    </button>
                  ) : (
                    <button className="end-quarter" data-testid="end-quarter" onClick={() => setShowReview(true)}>
                      Review quarter →
                    </button>
                  )}
                </span>
              )
            }
            if (sess.mode === 'link') {
              const st = mpStatus()
              if (!st) return null
              if (!st.yourSitting) {
                return (
                  <span className="hotseat-controls" data-testid="mp-waiting">
                    ✉ waiting for opponent
                    {getLastSentLink() !== null && (
                      <button onClick={() => copyText(getLastSentLink()!, 'Turn link')}>
                        Copy link again
                      </button>
                    )}
                  </span>
                )
              }
              return (
                <span className="hotseat-controls">
                  {canEndQuarter() && (
                    <button className="end-quarter" data-testid="end-quarter" onClick={() => setShowReview(true)}>
                      Review quarter →
                    </button>
                  )}
                  <button
                    className="end-quarter"
                    data-testid="mp-send"
                    title="package everything since their last look into a link — send it to them over any channel"
                    onClick={() => {
                      void sendSitting().then((url) => {
                        if (url) copyText(url, 'Turn link')
                      })
                    }}
                  >
                    ✉ Send turn
                  </button>
                </span>
              )
            }
            return (
              <button className="end-quarter" data-testid="end-quarter" onClick={() => setShowReview(true)}>
                Review quarter →
              </button>
            )
          })()}

    </div>
    <section className="status-bar" aria-label="Airline status" data-testid="status-bar">
      <span className="hud-stat hud-figure" data-label="Cash now" data-testid="cash"><AnimatedMoney value={player.cash} /></span>
      <span className={`hud-stat hud-figure planned-profit ${tone(forecast.profit)}`} data-label="Planned net profit / q" data-testid="planned-profit" title={`Likely ${money(range.low)} to ${money(range.high)} — ${range.drivers.map((d) => d.label).join('; ') || 'nothing in play'}`}>{money(forecast.profit)}{range.low !== range.high && <span className="hud-range" data-testid="planned-range">{money(range.low)} to {money(range.high)}</span>}</span>
      <span className="hud-stat hud-figure planned-cash" data-label="Planned ending cash" data-testid="planned-cash">{money(forecast.cashAfter)}</span>
        <span className="hud-stat hud-figure hud-objective" data-label="Objective" data-testid="networth">
          {scenario.objective.kind === 'netWorth' ? (
            <>
              <span data-testid="objective-progress"><AnimatedMoney value={netWorth(player)} /> <span className="hud-target">/ {money(objectiveOf(scenario.id, state.rulesVersion).target)} {scenario.objective.label}</span></span>
              <ObjectiveBar gentle={state.rivalry === 'gentle'} scenario={scenario.id} unit="money" value={netWorth(player)} target={objectiveOf(scenario.id, state.rulesVersion).target} qualified={objectiveQualified(state, player)} />
            </>
          ) : (
            <>
              <span data-testid="objective-progress">
                {objectiveValue(objectiveScore(player, scenario.objective.kind), scenario.objective.unit)}{' '}
                <span className="hud-target">
                  / {objectiveValue(objectiveOf(scenario.id, state.rulesVersion).target, scenario.objective.unit)}{' '}
                  {scenario.objective.label}
                </span>
              </span>
              <ObjectiveBar
                gentle={state.rivalry === 'gentle'}
                scenario={scenario.id}
                unit={scenario.objective.unit}
                value={objectiveScore(player, scenario.objective.kind)}
                target={objectiveOf(scenario.id, state.rulesVersion).target}
                qualified={objectiveQualified(state, player)}
              />
            </>
          )}
        </span>
        {(() => {
          // The race, always on screen: current rank among the living, and
          // the gap to whoever must be caught (or is catching up).
          const worths = state.airlines.filter((a) => !a.bankrupt).map((a) => ({ id: a.id, w: objectiveScore(a, scenario.objective.kind) }))
          worths.sort((a, b) => b.w - a.w)
          const rank = worths.findIndex((x) => x.id === viewSeat()) + 1
          if (rank === 0) return null
          const me = objectiveScore(player, scenario.objective.kind)
          const gapTo = rank === 1 ? worths[1] : worths[rank - 2]
          return (
            <span
              data-testid="rank"
              className={`hud-stat hud-figure ${rank === 1 ? 'pos' : 'neg'}`}
              data-label="Position"
            >
              #{rank}/{worths.length}
              {gapTo && (
                <span className="dim">
                  {' '}
                  ({rank === 1 ? '+' : '−'}
                  {objectiveValue(Math.abs(me - gapTo.w), scenario.objective.unit)})
                </span>
              )}
            </span>
          )
        })()}

    </section>
    <nav className="primary-nav" aria-label="Game areas" data-testid="primary-nav">
      {(['desk', 'network', 'fleet', 'company'] as const).map((item) => <button key={item} data-testid={`nav-${item}`} aria-current={area === item ? 'page' : undefined} className={area === item ? 'active' : ''} onClick={() => setTab(lastPage.current[item])}><Icon name={item === 'fleet' ? 'aircraft' : item} /><span>{item === 'desk' ? 'Desk' : item === 'network' ? 'Network' : item === 'fleet' ? 'Fleet' : 'Company'}</span></button>)}
      <div className="nav-footer"><button className="link-btn" onClick={() => setShowHelp(true)}>Handbook <span aria-hidden="true">?</span></button><small>{scenario.name}</small><BuildStamp /></div>
    </nav>
    <section className="workspace" data-testid="workspace">
      <nav className="workspace-tabs tabs" aria-label={`${area} views`} data-testid="workspace-tabs">
        {AREA_PAGES[area].map((page) => <button key={page} data-testid={`tab-${page}`} aria-current={tab === page ? 'page' : undefined} aria-label={PAGE_SHORT_LABELS[page] ? PAGE_LABELS[page] : undefined} className={tab === page ? 'active' : ''} onClick={() => setTab(page)}>{PAGE_SHORT_LABELS[page] ? <><span className="tab-long">{PAGE_LABELS[page]}</span><span className="tab-short" aria-hidden="true">{PAGE_SHORT_LABELS[page]}</span></> : PAGE_LABELS[page]}</button>)}
        <button className="undo-action" data-testid="undo-action" disabled={!canUndo()} aria-label="Undo last planning action" onClick={() => undoLastAction()}><Icon name="undo" /><span>Undo</span></button>
      </nav>
      <div className="workspace-pages" id="workspace-content" tabIndex={-1}>
        <section className="workspace-page desk-page" hidden={tab !== 'desk'} data-testid="page-desk">
          <div className="page-heading"><div><span className="eyebrow">{yearOf(state)} Q{quarterOf(state)}</span><h2 id="desk-heading" tabIndex={-1}>Operations desk</h2></div><span className="dim">{scenario.name}{state.rivalry && `, ${state.rivalry} rivals`}{state.house && <span data-testid="house-rule" title={HOUSE_RULES[state.house].blurb}>{`, ${HOUSE_RULES[state.house].name}`}{state.house === 'dozen' && ` (${tailsHeld(player)} of ${DOZEN_TAILS})`}</span>}</span></div>
          {player.history.length > 0 && <Suspense fallback={<div className="desk-window desk-window-wait" />}><DeskWindow state={state} onRead={() => { setQuietTurn(null); setShowReport(true) }} /></Suspense>}
        {(() => {
          // The duel, always on screen: a challenge career shows the number
          // to beat in the HUD, not just on a chart two tabs away.
          const duel = getChallengeTarget()
          if (!duel) return null
          const mine = objectiveScore(player, duel.kind ?? 'netWorth')
          const duelValue = (n: number) => objectiveValue(n, duel.kind ? scenario.objective.unit : 'money')
          const ahead = mine > duel.worth
          return (
            <span
              className={ahead ? 'pos' : 'neg'}
              data-testid="duel-chip"
              title={`challenge target: beat ${duel.by ?? 'the challenger'}'s ${duelValue(duel.worth)}`}
            >
              ⚔ {ahead ? 'ahead of' : 'behind'} {duel.by ?? 'challenger'} by {duelValue(Math.abs(mine - duel.worth))}
            </span>
          )
        })()}
        {(player.insolventQuarters > 0 || player.cash < 0) && state.phase === 'planning' && (
          <span className="neg insolvency-warning" data-testid="insolvency-warning">
            ⚠ INSOLVENT — {player.insolventQuarters > 0 ? 'one more losing quarter folds the airline' : 'end the quarter in the red and the clock starts'}
          </span>
        )}
      {quietTurn===state.turn && <div className="quiet-result" role="status" data-testid="quiet-result"><strong>Quarter complete</strong><span>{money(player.history.at(-1)?.profit ?? 0)} profit · {money(player.cash)} cash</span><button onClick={()=>setShowReport(true)}>Read full report</button></div>}
      <div className="desk-columns"><div className="desk-priorities">
      <JobOffer state={state} />
      <AuctionCard state={state} />
      {!offersWait && <OfferCard state={state} />}
      {state.phase === 'planning' && <DeskBrief key={seat} state={state} onTab={setTab} onAircraft={openAircraft} onInspect={openRoute} onPlan={planRoute} />}
      {offersWait && <OfferCard state={state} />}
      <DilemmaCard state={state} />
      <Suspense fallback={null}><Post state={state} onRoute={openRoute} /></Suspense></div><aside className="desk-agenda"><h2>Coming up</h2><DeskTimeline state={state} onTab={setTab} /><ActiveDeals state={state} />
      {state.world.events.length > 0 && (
        <div className="events-strip" data-testid="events-strip">
          {state.world.events.map((e) => {
            const def = getEventDef(e.id)
            const pct = def.demandModBp !== undefined ? (def.demandModBp - 10000) / 100 : null
            return (
              <span key={`${e.id}-${e.city ?? e.region ?? 'world'}`} className="event-chip">
                {EVENT_ICONS[e.id] ?? '🌍'} {EVENT_NAMES[e.id] ?? def.name}
                {e.city ? ` · ${e.city}` : e.region ? ` · ${e.region.toUpperCase()}` : ''}
                {pct !== null && (
                  <span className={tone(pct)}>
                    {' '}
                    {signed(pct)}%
                  </span>
                )}
                <span className="dim"> · {e.quartersLeft}q</span>
              </span>
            )
          })}
        </div>
      )}
      {(state.rulesVersion ?? 1) >= 2 && <details className="world-outlook" data-testid="world-outlook">
        <summary>Planning calendar · next board opportunity {inQuarters(state.turn % 8 === 0 ? 0 : 8 - state.turn % 8)}</summary>
        <p>Board opportunities arrive every eight quarters with four quarters to decide. Accepted commitments can run for several years.</p>
        <p>{objectiveOf(scenario.id, state.rulesVersion).blurb} {scenario.objective.kind === 'loadFactor' ? 'Qualification also requires 1.5M total passengers and three active routes.' : ''}</p>
        <p>Scheduled deliveries: {player.orders.length === 0 ? 'none' : player.orders.map((o) => `${getAircraftType(o.type).name} ${inQuarters(o.quartersLeft)}${o.replacesAircraftId ? ' (replacement)' : ''}`).join(' · ')}</p>
        <p>Aircraft entering the market within two years: {catalogFor(state.rulesVersion).filter((t) => t.availableFrom > yearOf(state) && t.availableFrom <= yearOf(state) + 2).map((t) => `${t.name} (${t.availableFrom})`).join(' · ') || 'none announced'}.</p>
        <p>Airport programmes on your network: {[...new Set([...Object.keys(player.slots), ...player.slotRequests.map((r) => r.city)])].map((city) => ({ city, ...nextExpansion(state, city) })).filter((e) => e.quartersAway <= 8).sort((a,b) => a.quartersAway-b.quartersAway).map((e) => `${e.city}: +${e.slots} slots ${inQuarters(e.quartersAway)}`).join(' · ') || 'none opening in the next eight quarters'}.</p>
        {state.airlines.filter((a) => a.campaign).map((a) => <p key={a.id}>{a.name}: {campaignTitle(a.campaign!)}, until {yearOf({ ...state, turn: a.campaign!.untilTurn })} Q{quarterOf({ ...state, turn: a.campaign!.untilTurn })}.</p>)}
      </details>}
      </aside></div>
      <CoachMarks state={state} />

        </section>
        <section className="workspace-page map-page" hidden={tab !== 'map'} data-testid="page-map">
      <div className={`map-area split-view${selectedCity !== null || inspectedRoute !== undefined ? " has-inspector" : ""}`}>
      {display.diagnostics && tab==='map' && <Suspense fallback={null}><FrameDiagnostics /></Suspense>}
        <Suspense
          fallback={
            <div className="map-wrap map-loading" data-testid="map-loading" aria-busy="true">
              <span>Loading route map…</span>
            </div>
          }
        >
          <MapView
            key={seat}
            flowRouteIds={flowFocus?.routes}
            selectedRouteId={inspectedRoute?.id}
            state={state}
            active={tab === "map"}
            selected={selectedCity}
            routeFrom={routeFrom}
            onCityClick={handleCityClick}
            onRouteClick={focusRoute}
            {...mapEvents}
          />
        </Suspense>
        {state.turn === 0 && player.routes.length === 0 && !selectedCity && !inspectedRoute && !routeFrom && <aside className="first-flight" data-testid="first-flight">
          <strong>Your aircraft are ready. Choose their first route.</strong>
          <p>Compare launch costs and profit on your Desk, then review the quarter to fly.</p>
          <button className="primary-action" onClick={() => setTab('desk')}>Compare first routes <span aria-hidden="true">→</span></button>
        </aside>}
        {flowFocus && <div className="flow-focus-banner" data-testid="flow-focus"><strong>{flowFocus.label}</strong><button onClick={()=>setFlowFocus(null)}>Clear journey</button></div>}
        {tab === "map" && selectedCity !== null && (
          <CityPanel
            state={state}
            cityId={selectedCity}
            onHighlight={highlightFlow}
            routeFrom={routeFrom}
            onPlanRoute={(from) => { setRouteFrom(routeFrom === from ? null : from); setSelectedCity(null) }}
            onPlanPair={(from, to) => {
              setSelectedCity(null)
              setRouteFrom(null)
              setPendingRoute({ from, to })
            }}
            onClose={() => {
              setSelectedCity(null)
              setRouteFrom(null)
              requestAnimationFrame(() => document.querySelector<HTMLButtonElement>('[data-testid=tab-map]')?.focus({preventScroll:true}))
            }}
          />
        )}
        {tab === "map" && inspectedRoute !== undefined && (
          <RouteDossier
            state={state}
            routeId={inspectedRoute!.id}
            onClose={() => { setSelectedRoute(null); requestAnimationFrame(() => document.querySelector<HTMLButtonElement>('[data-testid=tab-map]')?.focus({preventScroll:true})) }}
            onSelectRoute={setSelectedRoute}
            onHighlight={highlightFlow}
          />
        )}
      </div>

        </section>
        {visited.has('routes') && <section className={`workspace-page route-page split-view${inspectedRoute !== undefined ? ' has-inspector' : ''}`} hidden={tab !== 'routes'} data-testid="page-routes">
          <div className="split-list"><div className="page-heading"><div><span className="eyebrow">Network</span><h2>Routes <span>{player.routes.length}</span></h2></div><span className="dim">Last quarter’s results</span></div><RouteTable key={seat} state={state} selectedRouteId={selectedRoute} onInspect={focusRoute} onPlan={planRoute} onAirport={openAirport} /></div>
          {tab === 'routes' && inspectedRoute !== undefined && <RouteDossier state={state} routeId={inspectedRoute!.id} onClose={closeRoute} onSelectRoute={setSelectedRoute} onHighlight={highlightFlow} />}
        </section>}
        {visited.has('fleet') && <section className={`workspace-page fleet-page split-view${inspectedAircraft ? ' has-inspector' : ''}`} hidden={tab !== 'fleet'} data-testid="page-fleet"><div className="split-list"><FleetPanel state={state} selectedAircraftId={selectedAircraft} onInspect={setSelectedAircraft} /></div>{tab === 'fleet' && inspectedAircraft && <AircraftDossier state={state} aircraftId={inspectedAircraft.id} onClose={() => { setSelectedAircraft(null); requestAnimationFrame(() => document.querySelector<HTMLButtonElement>(`[data-testid="inspect-aircraft-${inspectedAircraft.id}"]`)?.focus({ preventScroll:true })) }} />}</section>}
        {visited.has('orders') && <section className="workspace-page" hidden={tab !== 'orders'} data-testid="page-orders" tabIndex={0} aria-label="Orders"><FleetPanel state={state} view="orders" onMarket={() => setTab('catalog')} /></section>}
        {visited.has('catalog') && <section className="workspace-page" hidden={tab !== 'catalog'} data-testid="page-catalog"><FleetPanel state={state} view="catalog" /></section>}
        {visited.has('airports') && <section className="workspace-page" hidden={tab !== 'airports'} data-testid="page-airports"><div className="page-heading"><h2>Airports</h2></div><AirportsPanel state={state} /><AirportShares state={state} /></section>}
        {visited.has('rivals') && <section className="workspace-page" hidden={tab !== 'rivals'} data-testid="page-rivals"><div className="page-heading"><h2>Rivals</h2></div><Suspense fallback={<p role="status">Loading rival intelligence…</p>}><RivalsPanel state={state} /></Suspense></section>}
        {visited.has('operations') && <section className="workspace-page" hidden={tab !== 'operations'} data-testid="page-operations"><Suspense fallback={<p role="status">Preparing operations calendar…</p>}><OperationsBoard state={state} active={tab==='operations'} /></Suspense></section>}
        {visited.has('outlook') && <section className="workspace-page" hidden={tab !== 'outlook'} data-testid="page-outlook"><Suspense fallback={<p role="status">Preparing capital outlook…</p>}><CapitalOutlook state={state} active={tab==='outlook'} /></Suspense></section>}
        {visited.has('paint') && <section className="workspace-page" hidden={tab !== 'paint'} data-testid="page-paint"><Suspense fallback={<p role="status">Opening the hangar doors…</p>}><PaintShop state={state} /></Suspense></section>}
        {visited.has('postcards') && <section className="workspace-page" hidden={tab !== 'postcards'} data-testid="page-postcards"><Suspense fallback={<p role="status">Sorting the post…</p>}><PostcardsPanel state={state} seat={seat} rack={session.postcards[seat] ?? {}} onCity={(id) => { setTab('map'); setSelectedCity(id) }} /></Suspense></section>}
        {visited.has('projects') && <section className="workspace-page" hidden={tab !== 'projects'} data-testid="page-projects" tabIndex={0} aria-label="Projects"><Suspense fallback={<p role="status">Loading projects…</p>}><ProjectsPanel state={state} active={tab === 'projects'} /></Suspense></section>}
        {visited.has('charters') && <section className="workspace-page" hidden={tab !== 'charters'} data-testid="page-charters" tabIndex={0} aria-label="Charters"><Suspense fallback={<p role="status">Reading the board…</p>}><CharterPanel state={state} onAircraft={openAircraft} /></Suspense></section>}
        {visited.has('team') && <section className="workspace-page" hidden={tab !== 'team'} data-testid="page-team" tabIndex={0} aria-label="Your team"><Suspense fallback={<p role="status">Calling everyone in…</p>}><TeamPanel state={state} active={tab === 'team'} /></Suspense></section>}
        {visited.has('finance') && <section className="workspace-page" hidden={tab !== 'finance'} data-testid="page-finance"><Suspense fallback={<p role="status">Loading finances…</p>}><FinancePanel state={state} /></Suspense></section>}
        {visited.has('report') && <section className="workspace-page" hidden={tab !== 'report'} data-testid="page-report"><div className="page-heading"><h2>Reports</h2></div><Suspense fallback={<p role="status">Loading reports…</p>}><ReportPanel state={state} archive={session.reportArchive} onInspect={(id) => { setTab('routes'); inspectRoute(id) }} /></Suspense></section>}
      </div>
      <PlanTray state={state} />
    </section>
    {flying !== null && <DepartureBoard state={state} events={session.reportEvents} seat={seat} turn={flying} onDone={landed} />}
    {flying === null && celebration.milestones.length > 0 && <Celebration milestones={celebration.milestones} state={state} onClose={celebration.dismiss} onNext={(page) => { celebration.dismiss(); setTab(page) }} />}
    <ToastStack events={flying === null ? session.lastEvents : NO_EVENTS} state={state} unlocks={flying === null ? session.lastUnlocks : undefined} onOpenRoute={inspectRoute} celebrated={celebration.milestones} />
    {showReview && <Suspense fallback={<Dialog label="Review quarter" className="gameover-overlay" onClose={() => setShowReview(false)}><p role="status">Loading quarter review…</p></Dialog>}><QuarterReview state={state} forecast={forecast} onClose={() => setShowReview(false)} onConfirm={() => endQuarter()} onFlyOn={session.mode === 'solo' && state.turn >= 3 && state.turn % 4 !== 3 ? () => endQuarter(true) : undefined} /></Suspense>}
    {flying === null && state.phase === 'planning' && showReport && !celebration.milestones.length && session.reportEvents.length > 0 && <Suspense fallback={<Dialog label="Quarterly report" className="gameover-overlay" onClose={() => setShowReport(false)}><p role="status">Loading quarterly report…</p></Dialog>}><ReportCard state={state} events={session.reportEvents} flownOn={flownOn} onClose={() => setShowReport(false)} onInspect={(id) => { setShowReport(false); setTab('routes'); inspectRoute(id) }} /></Suspense>}
    {pendingRoute !== null && <RouteSetupDialog state={state} from={pendingRoute.from} to={pendingRoute.to}
        preset={pendingRoute.preset} onClose={() => setPendingRoute(null)} />}
    {flying === null && state.phase !== 'planning' && <Suspense fallback={<Dialog label="Career results" className="gameover-overlay" onClose={() => {}}><p role="status">Writing the company history…</p></Dialog>}><CareerEnding state={state} earned={session.careerUnlocks} onWatchReplay={onWatchReplay} /></Suspense>}
    {showSettings && <Dialog label="Settings" className="gameover-overlay" testId="settings-dialog" onClose={() => setShowSettings(false)}><div className="settings-card"><div className="dialog-heading"><h2>Settings</h2><button onClick={() => setShowSettings(false)} aria-label="Close settings">×</button></div><div className="settings-scroll">
        <button
          data-testid="share-challenge"
          title="copy a challenge link — same scenario, same seed, same world for whoever opens it"
          aria-label="copy challenge link"
          onClick={() => {
            // The link carries your current net worth as the number to beat —
            // sharing mid-career throws down where you stand right now.
            const me = state.airlines[viewSeat()]!
            const url =
              `${window.location.origin}${window.location.pathname}?scenario=${encodeURIComponent(
                state.scenario,
              )}&seed=${encodeURIComponent(state.seed)}` +
              `&target=${objectiveScore(me, scenario.objective.kind)}&metric=${scenario.objective.kind}&rules=${identityOf(state).rulesVersion}&by=${encodeURIComponent(me.name)}${state.rivalry ? `&rivals=${state.rivalry}` : ''}${state.house ? `&house=${state.house}` : ''}`
            copyText(url, 'Challenge link')
          }}
        >
          <Icon name="share" /> share
        </button>
        <MuteToggle />
        <AudioSettings />
        <DisplaySettings />
<button onClick={() => { setShowSettings(false); setShowHelp(true) }}>Open handbook</button></div></div></Dialog>}
      {showHelp && (
        <Dialog label="Airline handbook" className="gameover-overlay" testId="help-overlay" onClose={() => setShowHelp(false)}>
          <div className="settings-card handbook">
            <div className="dialog-heading"><h2>Handbook</h2><button data-testid="help-close" onClick={() => setShowHelp(false)} aria-label="Close handbook">×</button></div>
            <div className="settings-scroll">
            <p className="dim" data-testid="handbook-intro">
              Each quarter you plan: open routes, assign aircraft, set fares, ask for airport slots. Then everyone
              flies. Travellers choose between airlines on schedule, cabin, fare, service and name, and the world
              moves on. Take your time. Nothing happens until you say so.
            </p>
            <p className="dim" data-testid="handbook-objective">
              <strong>This era: {objectiveOf(scenario.id, state.rulesVersion).blurb}</strong> Win it for a bronze medal; silver and
              gold ask for more, and the goal bar shows the next mark.
            </p>
            <div data-testid="handbook-systems">
              <h3>Routes and aircraft</h3>
              <HubLegend />
              <SpoolLegend />
              <SeasonLegend />
              <CabinLegend modern={(state.rulesVersion ?? 1) >= 5} />
              <ServiceLegend />
              <ReliabilityLegend />
              {(state.rulesVersion ?? 1) >= 14 && <ChartersLegend />}
              <h3>Airports</h3>
              <SlotLegend />
              {(state.rulesVersion ?? 1) >= 13 && <SharesLegend />}
              {(state.rulesVersion ?? 1) >= 10 && <BasesLegend />}
              <h3>Money</h3>
              <MarketingLegend />
              <HedgeLegend modern={(state.rulesVersion ?? 1) >= 6} />
              {(state.rulesVersion ?? 1) >= 8 && <ProjectsLegend />}
              {(state.rulesVersion ?? 1) >= 18 && <AuctionsLegend />}
              {(state.rulesVersion ?? 1) >= 19 && <LandmarksLegend />}
              <h3>People and rivals</h3>
              {(state.rulesVersion ?? 1) >= 12 && <TeamLegend offers={(state.rulesVersion ?? 1) >= 17} />}
              {(state.rulesVersion ?? 1) >= 16 && <DilemmasLegend />}
              <RivalryLegend />
              {(state.rulesVersion ?? 1) >= 9 && <PactsLegend />}
              {(state.rulesVersion ?? 1) >= 15 && <TitlesLegend />}
              <TakeoverLegend />
            </div>
            <h3 className="shortcuts">Shortcuts</h3>
            <table className="report-lines shortcuts">
              <tbody>
                <tr>
                  <td>Space / E</td>
                  <td>review the quarter, then fly it</td>
                </tr>
                <tr>
                  <td>1–6</td>
                  <td>Routes, Fleet, Airports, Rivals, Finances, Reports</td>
                </tr>
                <tr>
                  <td>← / →</td>
                  <td>step through your cities</td>
                </tr>
                <tr>
                  <td>Esc</td>
                  <td>close whatever is open</td>
                </tr>
                <tr>
                  <td>Drag / wheel</td>
                  <td>move and zoom the map, or spin the globe</td>
                </tr>
                <tr>
                  <td>?</td>
                  <td>this card</td>
                </tr>
              </tbody>
            </table>
            </div>
          </div>
        </Dialog>
      )}

  </main></LiveryContext>
}

export function App() {
  const session = useSyncExternalStore(subscribe, getSession)
  const [replay, setReplay] = useState<Replay | null>(null)
  const [mpNotice, setMpNotice] = useState<string | null>(null)
  // Turn links arrive as a URL fragment, and they must work from ANY screen —
  // a player mid-game opens their opponent's reply directly. Same-page hash
  // navigation fires hashchange rather than a reload, so both paths feed the
  // same intake.
  useEffect(() => {
    const intake = (): void => {
      const hash = window.location.hash
      if (!hash.startsWith('#mpturn=')) return
      void receiveTurn(hash.slice('#mpturn='.length)).then((res) => {
        window.history.replaceState(null, '', window.location.pathname)
        setMpNotice(res.ok ? null : res.reason)
      })
    }
    intake()
    window.addEventListener('hashchange', intake)
    return () => window.removeEventListener('hashchange', intake)
  }, [])
  if (replay)
    return (
      <Suspense fallback={<main className="menu">
      <SaveWarning />Loading replay…</main>}>
        <ReplayViewer replay={replay} onExit={() => setReplay(null)} />
      </Suspense>
    )
  return (
    <>
      {mpNotice !== null && (
        <div className="mp-notice" data-testid="mp-notice" role="alert">
          ✉ {mpNotice} <button onClick={() => setMpNotice(null)}>Dismiss</button>
        </div>
      )}
      {session ? <GameScreen key={`${session.state.scenario}-${session.state.seed}`} onWatchReplay={setReplay} /> : <ScenarioSelect onWatchReplay={setReplay} />}
    </>
  )
}

