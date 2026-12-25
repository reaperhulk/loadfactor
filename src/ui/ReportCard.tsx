import { PlanReview } from './PlanReview'
import { approvedPlan, getSession, type FlownOn } from './session'
import { OperationsSummary } from './OperationsSummary'
import { Dialog } from './Dialog'
// The quarterly report card: what just happened, at a glance — shown after
// every End Quarter. Built purely from the session's reportEvents plus the
// player's stats history (this quarter vs last).

import { getScenario } from '../data/scenarios'
import { catalogFor, getAircraftType } from '../data/aircraft'
import { pairKey } from '../data/cities'
import { getEventDef } from '../data/events'
import type { GameEvent, GameState, QuarterStats } from '../engine'
import { objectiveScoreAt, quarterOf, yearOf } from '../engine/queries'
import { COST_LABELS, count, money, pct, plural, tone } from './format'
import { Gazette } from './Gazette'
import { frontPage } from './gazette'
import { YearAwards } from './Awards'
import { NewPostcards } from './PostcardsPanel'
import { newPostcards } from './postcards'
import { BossQuote } from './BossPortrait'
import { bossOf, wordOfTheQuarter } from './bosses'
import { rivalColor } from './mapStyle'
import { Sparkline } from './Sparkline'
import { viewSeat } from './session'

function delta(now: number, prev: number | undefined): string {
  if (prev === undefined) return ''
  const d = now - prev
  if (d === 0) return '±0'
  return d > 0 ? `▲ ${money(d)}` : `▼ ${money(-d)}`
}

function deltaCount(now: number, prev: number): string {
  return now === prev ? '±0' : `${now > prev ? '▲' : '▼'} ${count(Math.abs(now - prev))}`
}

interface ReportCardProps {
  state: GameState
  events: GameEvent[]
  onClose: () => void
  onInspect?: (id: number) => void
  flownOn?: FlownOn | null // several quarters flown in one go, ending here
}

// What came in besides fares. Nothing to say while fares are all there is.
function extraIncome(q: QuarterStats): [string, number][] {
  const extra: [string, number | undefined][] = [['of it, freight and bookings', q.projectIncome], ['of it, charters', q.charterIncome], ['of it, the mail contract', q.lotIncome], ['of it, airport shares', q.airportIncome], ['of it, for titles held', q.titleIncome]]
  return extra.filter((e): e is [string, number] => (e[1] ?? 0) > 0)
}

export function ReportCard({ state, events, onClose, onInspect, flownOn }: ReportCardProps) {
  const player = state.airlines[viewSeat()]!
  const now = player.history[player.history.length - 1]
  const prev = player.history[player.history.length - 2]
  if (!now) return null

  const paper = frontPage(state, events, viewSeat())
  const routeResults = events.filter(
    (e): e is Extract<GameEvent, { type: 'route_result' }> => e.type === 'route_result' && e.airline === viewSeat(),
  )
  let best: (typeof routeResults)[number] | null = null
  let worst: (typeof routeResults)[number] | null = null
  for (const r of routeResults) {
    if (best === null || r.revenue - r.cost > best.revenue - best.cost) best = r
    if (worst === null || r.revenue - r.cost < worst.revenue - worst.cost) worst = r
  }
  const routeName = (routeId: number): string => {
    const r = player.routes.find((x) => x.id === routeId)
    return r ? `${r.from}–${r.to}` : 'closed route'
  }

  let transferPax = 0
  for (const r of routeResults) transferPax += r.transferPax

  const deliveries = events.filter(
    (e): e is Extract<GameEvent, { type: 'aircraft_delivered' }> =>
      e.type === 'aircraft_delivered' && e.airline === viewSeat(),
  )
  const slotWins = events.filter(
    (e): e is Extract<GameEvent, { type: 'slots_granted' }> => e.type === 'slots_granted' && e.airline === viewSeat(),
  )
  const expansions = events.filter(
    (e): e is Extract<GameEvent, { type: 'airport_expanded' }> => e.type === 'airport_expanded',
  )
  // Rivals moving onto pairs the player serves — the quarter's declarations
  // of war belong on the front page.
  const myPairs = new Set(player.routes.map((r) => pairKey(r.from, r.to)))
  const incursions = events.filter(
    (e): e is Extract<GameEvent, { type: 'route_opened' }> =>
      e.type === 'route_opened' && e.airline !== viewSeat() && myPairs.has(pairKey(e.from, e.to)),
  )
  const worldNews = events.filter(
    (e): e is Extract<GameEvent, { type: 'world_event_started' }> => e.type === 'world_event_started',
  )
  const rivalReports = events.filter(
    (e): e is Extract<GameEvent, { type: 'quarter_report' }> => e.type === 'quarter_report' && e.airline !== viewSeat(),
  )

  return (
    <Dialog label="Quarterly report" className="gameover-overlay report-overlay" testId="report-card" onClose={onClose}>
      <div className="gameover-card report-card review-layout" onClick={(e) => e.stopPropagation()}>
        <div className="dialog-heading"><h2>Quarterly report</h2><button aria-label="Close quarterly report" onClick={onClose}>×</button></div>
        <div className="dialog-scroll">
        {flownOn && <section className="flown-on" data-testid="flown-on">
          <p>{flownOn.reason && now.turn % 4 !== 3 ? <>Back early: {flownOn.reason}.</> : <>The year is flown.</>} {flownOn.turns.length > 1 && `${flownOn.turns.length} quarters on one plan.`}</p>
          {flownOn.turns.length > 1 && <ol>{player.history.slice(-flownOn.turns.length).map((h) => <li key={h.turn}><span>Q{quarterOf({ ...state, turn: h.turn })}</span><strong className={tone(h.profit)}>{money(h.profit)}</strong></li>)}</ol>}
        </section>}
        {paper && <Gazette page={paper} />}
        {/* The quarter's headline, not its ledger. A profit figure the size of
            a poster, its direction, and the margin behind it — the table below
            is the supporting detail, which is the order a reader wants it in. */}
        <div className="report-hero" data-testid="report-hero" data-dialog-initial-focus tabIndex={-1}>
          <div className="report-hero-label">
            {yearOf({ ...state, turn: now.turn })} Q{quarterOf({ ...state, turn: now.turn })} · {now.profit >= 0 ? 'profit' : 'loss'}
          </div>
          <div className={`report-hero-figure ${tone(now.profit)}`}>
            {money(Math.abs(now.profit))}
          </div>
          <div className="report-hero-sub">
            {now.revenue > 0 ? `${pct(Math.round((now.profit * 10000) / now.revenue), 1)} margin` : 'no revenue'}
            {prev && ` · ${delta(now.profit, prev.profit)} on last quarter`}
          </div>
          {player.history.length >= 3 && (
            <Sparkline
              points={player.history.slice(-12).map((h) => h.profit)}
              width={220}
              className="sparkline spark-profit report-hero-spark"
              label="Net profit per quarter"
            />
          )}
        </div>
        {(() => {
          const word = wordOfTheQuarter(state, events, viewSeat())
          const rival = word ? state.airlines[word.airline] : undefined
          if (!word || !rival) return null
          const boss = bossOf(state, rival)
          return <BossQuote testId="boss-word" name={boss.name} airline={rival.name} look={boss.look} ring={rivalColor(rival.id)} mood={word.mood} text={word.text} />
        })()}
        <NewPostcards cities={newPostcards(getSession()?.postcards[viewSeat()] ?? {}, now.turn, player.hq)} airline={player.name} />
        <YearAwards state={state} seat={viewSeat()} />
        <PlanReview plan={approvedPlan(now.turn)} actual={now} events={events} onInspect={onInspect} />
        {(() => {
          // Records are reward moments: call them out the quarter they land.
          if (player.history.length < 5) return null
          const older = player.history.slice(0, -1)
          const records: string[] = []
          if (now.pax > Math.max(...older.map((h) => h.pax))) records.push('most passengers ever')
          if (now.profit > 0 && now.profit > Math.max(...older.map((h) => h.profit)))
            records.push('best profit ever')
          if (records.length === 0) return null
          return (
            <p className="pos" data-testid="report-records">
              🎉 Record quarter — {records.join(' · ')}
            </p>
          )
        })()}

        {best && (
          <p>
            🥇 Best route: <strong>{routeName(best.routeId)}</strong>{' '}
            <span className="pos">{money(best.revenue - best.cost)}</span>
            {worst && worst.routeId !== best.routeId && (
              <>
                {' · '}worst: <strong>{routeName(worst.routeId)}</strong>{' '}
                <span className={tone(worst.revenue - worst.cost)}>
                  {money(worst.revenue - worst.cost)}
                </span>
              </>
            )}
          </p>
        )}

        {(deliveries.length > 0 || slotWins.length > 0 || expansions.length > 0) && (
          <p>
            📦{' '}
            {[
              ...deliveries.map((d) => `${getAircraftType(d.aircraftType).name} delivered`),
              ...slotWins.map((s) => `${s.slots} slots at ${s.city}`),
              ...expansions.map((e) => `${e.city} built +${e.slots} slots`),
            ].join(' · ')}
          </p>
        )}

        {(now.operations?.cancelledTrips ?? 0) > 0 && (
          <p className="neg" data-testid="report-cancelled">
            🔧 {plural(now.operations!.cancelledTrips, 'round trip')} cancelled for want of an aircraft{now.operations!.affectedPassengers > 0 && `, ${count(now.operations!.affectedPassengers)} passengers let down`}
          </p>
        )}

        {incursions.length > 0 && (
          <p className="neg" data-testid="report-incursions">
            ⚔{' '}
            {incursions
              .map((i) => `${state.airlines[i.airline]?.name ?? 'A rival'} moved onto ${i.from}–${i.to}`)
              .join(' · ')}
          </p>
        )}

        {(() => {
          // Espionage-lite: rivals winning slots at YOUR airports are staging
          // for something — say so before the routes appear.
          const myCities = new Set<string>()
          for (const r of player.routes) {
            myCities.add(r.from)
            myCities.add(r.to)
          }
          for (const c of Object.keys(player.slots).sort()) if ((player.slots[c] ?? 0) > 0) myCities.add(c)
          const rivalGains = events.filter(
            (e): e is Extract<GameEvent, { type: 'slots_granted' }> =>
              e.type === 'slots_granted' && e.airline !== viewSeat() && myCities.has(e.city),
          )
          if (rivalGains.length === 0) return null
          return (
            <p className="neg" data-testid="report-rival-slots">
              🕵{' '}
              {rivalGains
                .map((g) => `${state.airlines[g.airline]?.name ?? 'A rival'} won ${g.slots} slots at ${g.city} — your airport`)
                .join(' · ')}
            </p>
          )
        })()}

        {(() => {
          // Year in review: when a Q4 resolves (the report shows as the new
          // year's Q1), digest the four quarters just flown against the four
          // before them. The annual rhythm is the era's heartbeat.
          if (quarterOf(state) !== 1 || player.history.length < 4) return null
          const h = player.history
          const yearSlice = h.slice(-4)
          const prevSlice = h.slice(-8, -4)
          const sum = (rows: typeof yearSlice, pick: (q: (typeof h)[number]) => number) =>
            rows.reduce((acc, q) => acc + pick(q), 0)
          const revenue = sum(yearSlice, (q) => q.revenue)
          const profit = sum(yearSlice, (q) => q.profit)
          const pax = sum(yearSlice, (q) => q.pax)
          const prevPax = prevSlice.length === 4 ? sum(prevSlice, (q) => q.pax) : null
          const paxGrowth = prevPax !== null && prevPax > 0 ? Math.round(((pax - prevPax) * 100) / prevPax) : null
          return (
            <div className="year-review" data-testid="year-review">
              <h3>{yearOf(state) - 1} in review</h3>
              <p>
                Revenue {money(revenue)} · profit{' '}
                <span className={tone(profit)}>{money(profit)}</span> ·{' '}
                {pax.toLocaleString('en-US')} pax
                {paxGrowth !== null && (
                  <span className={tone(paxGrowth)}>
                    {' '}
                    ({paxGrowth >= 0 ? '▲' : '▼'}
                    {Math.abs(paxGrowth)}% vs prior year)
                  </span>
                )}{' '}
                · {player.routes.length} routes · {player.fleet.length} aircraft
              </p>
            </div>
          )
        })()}

        {quarterOf(state) === 1 &&
          catalogFor(state.rulesVersion).some((t) => t.availableFrom === yearOf(state)) && (
            <p className="pos" data-testid="new-aircraft-news">
              🛒{' '}
              {catalogFor(state.rulesVersion).filter((t) => t.availableFrom === yearOf(state))
                .map((t) => `${t.name} enters the market`)
                .join(' · ')}
            </p>
          )}

        <details className="report-books" data-testid="report-books">
          <summary>The full books</summary>
        <p className="profit-bridge" data-testid="profit-bridge">
          Route contribution {money(now.revenue - now.breakdown.fuel - now.breakdown.fees - now.breakdown.flightPay - now.breakdown.service)}
          {' '}− fleet, airport and company costs {money(now.costs - now.breakdown.fuel - now.breakdown.fees - now.breakdown.flightPay - now.breakdown.service)}
          {' '}= airline net profit {money(now.profit)}.
        </p>
        {now.operations && <OperationsSummary summary={now.operations} routes={player.routes} />}
        <table className="report-lines">
          <tbody>
            <tr>
              <td>Revenue</td>
              <td>{money(now.revenue)}</td>
              <td className="dim">{delta(now.revenue, prev?.revenue)}</td>
            </tr>
            {extraIncome(now).map(([label, amount]) => <tr key={label} data-testid="report-income"><td className="dim">{label}</td><td>{money(amount)}</td><td /></tr>)}
            <tr>
              <td>Costs</td>
              <td>{money(now.costs)}</td>
              <td className="dim">{delta(now.costs, prev?.costs)}</td>
            </tr>
            <tr>
              <td>Profit</td>
              <td className={tone(now.profit)}>{money(now.profit)}</td>
              <td className="dim">{delta(now.profit, prev?.profit)}</td>
            </tr>
            {now.revenue > 0 && (
              <tr>
                <td className="dim">margin</td>
                <td className={tone(now.profit)}>
                  {pct(Math.round((now.profit * 10000) / now.revenue), 1)}
                </td>
                <td />
              </tr>
            )}
            {(now.debtPayment ?? 0) > 0 && (
              <tr data-testid="report-debt-payment">
                <td className="dim" title="principal amortized this quarter — cash out, not a cost">
                  debt paid down
                </td>
                <td>{money(now.debtPayment!)}</td>
                <td />
              </tr>
            )}
            {(() => {
              // Position in the race, and whether this quarter moved it.
              const rankAt = (pick: (a: (typeof state.airlines)[number]) => number): number => {
                const alive = state.airlines.filter((a) => !a.bankrupt)
                alive.sort((a, b) => pick(b) - pick(a))
                return alive.findIndex((a) => a.id === viewSeat()) + 1
              }
              const rankNow = rankAt((a) => objectiveScoreAt(a, getScenario(state.scenario).objective.kind, a.history.length))
              const rankPrev = prev ? rankAt((a) => objectiveScoreAt(a, getScenario(state.scenario).objective.kind, Math.max(0, a.history.length - 1))) : rankNow
              if (rankNow === 0) return null
              return (
                <tr>
                  <td>Position</td>
                  <td className={rankNow === 1 ? 'pos' : ''}>#{rankNow}</td>
                  <td className={rankNow < rankPrev ? 'pos' : rankNow > rankPrev ? 'neg' : 'dim'}>
                    {rankNow < rankPrev ? `▲ from #${rankPrev}` : rankNow > rankPrev ? `▼ from #${rankPrev}` : '±0'}
                  </td>
                </tr>
              )
            })()}
            <tr>
              <td>Passengers</td>
              <td>{now.pax.toLocaleString('en-US')}</td>
              <td className="dim">{prev ? deltaCount(now.pax, prev.pax) : ''}</td>
            </tr>
            {transferPax > 0 && (
              <tr>
                <td className="dim">of which connecting</td>
                <td className="dim">{transferPax.toLocaleString('en-US')}</td>
                <td />
              </tr>
            )}
            <tr>
              <td>Net worth</td>
              <td>{money(now.netWorth)}</td>
              <td className="dim">{delta(now.netWorth, prev?.netWorth)}</td>
            </tr>
          </tbody>
        </table>

        {(() => {
          // The quarter's biggest cost move, from the exact engine breakdown.
          if (!prev) return null
          let bigKey: keyof typeof now.breakdown | null = null
          let bigDelta = 0
          for (const key of Object.keys(now.breakdown) as (keyof typeof now.breakdown)[]) {
            const d = now.breakdown[key] - prev.breakdown[key]
            if (Math.abs(d) > Math.abs(bigDelta)) {
              bigDelta = d
              bigKey = key
            }
          }
          if (bigKey === null || Math.abs(bigDelta) < 500) return null
          return (
            <p className="dim" data-testid="cost-mover">
              Biggest cost move: {COST_LABELS[bigKey]}{' '}
              <span className={bigDelta > 0 ? 'neg' : 'pos'}>
                {bigDelta > 0 ? '▲' : '▼'} {money(Math.abs(bigDelta))}
              </span>
            </p>
          )
        })()}
        {(() => {
          // The macro backdrop: how the economy and fuel indices moved this
          // quarter — the two lines most margin stories trace back to.
          const ih = state.world.indexHistory
          if (ih.length < 2) return null
          const nowIdx = ih[ih.length - 1]!
          const prevIdx = ih[ih.length - 2]!
          const dEcon = nowIdx.economyBp - prevIdx.economyBp
          const dFuel = nowIdx.fuelBp - prevIdx.fuelBp
          if (Math.abs(dEcon) < 100 && Math.abs(dFuel) < 100) return null
          return (
            <p className="dim" data-testid="report-macro">
              Macro: economy {(nowIdx.economyBp / 100).toFixed(0)}%
              {Math.abs(dEcon) >= 100 && (
                <span className={tone(dEcon)}>
                  {' '}
                  ({dEcon > 0 ? '▲' : '▼'}
                  {Math.abs(dEcon / 100).toFixed(0)})
                </span>
              )}{' '}
              · fuel {(nowIdx.fuelBp / 100).toFixed(0)}%
              {Math.abs(dFuel) >= 100 && (
                <span className={dFuel > 0 ? 'neg' : 'pos'}>
                  {' '}
                  ({dFuel > 0 ? '▲' : '▼'}
                  {Math.abs(dFuel / 100).toFixed(0)})
                </span>
              )}
            </p>
          )
        })()}

        {worldNews.length > 0 && (
          <p className="dim">
            World:{' '}
            {worldNews
              .map((w) => `${getEventDef(w.eventId).name}${w.city ? ` (${w.city})` : w.region ? ` (${w.region.toUpperCase()})` : ''}`)
              .join(' · ')}
          </p>
        )}

        {rivalReports.length > 0 && (
          <p className="dim">
            {rivalReports
              .map((r) => `${state.airlines[r.airline]?.name}: ${money(r.profit)} profit`)
              .join(' · ')}
          </p>
        )}
        </details>
        </div>
        <div className="dialog-actions"><button className="primary-action" data-testid="report-card-close" onClick={onClose}>
          Continue<span className="key-hint"> (space)</span>
        </button></div>
      </div>
    </Dialog>
  )
}
