// Competitor intelligence: the net-worth race and a dossier card per rival —
// personality, hubs, fleet composition, network size, momentum.

import { paceTo } from './pace'
import { CustomerIdentity } from './CustomerIdentity'
import { useState } from 'react'
import { getAircraftType } from '../data/aircraft'
import { getCity, pairKey } from '../data/cities'
import type { Airline, GameState } from '../engine'
import { netWorth, objectiveScore, objectiveScoreAt, routeWeeklyCapacity, slotCities } from '../engine/queries'
import { ENTRANT_GRACE_QUARTERS } from '../data/constants'
import { takeoverQuote } from '../engine/takeover'
import { getScenario, objectiveOf } from '../data/scenarios'
import { ConfirmButton } from './ConfirmButton'
import { AwardsHistory } from './Awards'
import { TitleShelf, TitleSign } from './TitleShelf'
import { titleName } from './titleText'
import { titlesHeld } from '../engine/titles'
import { RivalAircraft } from './RivalAircraft'
import { Agreements, DiplomacyCall, Standing } from './Diplomacy'
import { BossPortrait } from './BossPortrait'
import { campaignLeft } from './ManagementBrief'
import { bossOf, campaignTitle, standingWord } from './bosses'
import { RIVAL_COLORS, rivalColor } from './mapStyle'
import { RaceChart, Sparkline } from './Sparkline'
import { PactsLegend, TakeoverLegend } from './legends'
import { viewSeat, dispatch, getChallengeTarget } from './session'
import { nextMark } from '../data/medals'
import { getProject, PROJECTS } from '../data/projects'
import { copyTsv, joinParts, leaderTone, money, objectiveValue, pct, plural, signedMoney, tone } from './format'

const PERSONALITY_BLURBS: Record<string, string> = {
  player: '',
  balanced: 'Balanced — steady expansion on the busiest pairs.',
  price_war: 'Price war — cheap seats and a fast-growing fleet.',
  premium: 'Premium — full service at a markup.',
  fortress: 'Fortress — a dense home-region web first.',
}

function fleetSummary(airline: Airline): string {
  const byType = new Map<string, number>()
  for (const a of airline.fleet) byType.set(a.type, (byType.get(a.type) ?? 0) + 1)
  return (
    [...byType.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([type, n]) => `${n}× ${getAircraftType(type).name}`)
      .join(', ') || 'no aircraft'
  )
}

// What a rival has built, by the name of its latest stage in each programme.
function projectLine(airline: Airline): string {
  const built = PROJECTS.filter((p) => airline.projects?.built[p.id]).map((p) => p.stages[airline.projects!.built[p.id]! - 1]!.name.toLowerCase())
  const work = airline.projects?.building
  const homes = (airline.bases ?? []).map((b) => getCity(b.city).name)
  return joinParts([homes.length > 0 && `Bases: ${homes.join(', ')}`, built.length > 0 && `Built: ${built.join(', ')}`, work && `building ${getProject(work.id).stages[work.stage - 1]!.name.toLowerCase()}`])
}

// Total weekly seats an airline fields across its whole network — the
// hardware race behind the money race.
function fieldedSeats(airline: Airline, turn: number): number {
  let seats = 0
  for (const r of airline.routes) seats += routeWeeklyCapacity(airline, r, turn)
  return seats
}

// The vitals every airline reports each quarter, side by side. One row per
// airline (you first), best value per column highlighted — the spreadsheet
// answer to "how am I doing relative to them".
function StandingsTable({ state }: { state: GameState }) {
  const worldPax = state.airlines.reduce(
    (sum, a) => sum + (a.history[a.history.length - 1]?.pax ?? 0),
    0,
  )
  const rows = state.airlines.map((a) => {
    const last = a.history[a.history.length - 1]
    const prev = a.history[a.history.length - 2]
    return {
      id: a.id,
      name: a.id === viewSeat() ? `${a.name} (you)` : a.name,
      bankrupt: a.bankrupt,
      netWorth: netWorth(a),
      worthTrend: last && prev ? last.netWorth - prev.netWorth : 0,
      cash: a.cash,
      revenue: last?.revenue ?? 0,
      profit: last?.profit ?? 0,
      marginBp: last && last.revenue > 0 ? Math.floor((last.profit * 10000) / last.revenue) : 0,
      pax: last?.pax ?? 0,
      shareBp: worldPax > 0 ? Math.floor(((last?.pax ?? 0) * 10000) / worldPax) : 0,
      seats: fieldedSeats(a, state.turn),
      routes: a.routes.length,
      cities: slotCities(a).length,
      fleet: a.fleet.length,
    }
  })
  const best = (key: keyof (typeof rows)[number]): number =>
    Math.max(...rows.filter((r) => !r.bankrupt).map((r) => r[key] as number))
  const cell = (r: (typeof rows)[number], key: keyof (typeof rows)[number], text: string) => (
    <td className={r.bankrupt ? '' : leaderTone(r[key] as number, best(key))}>{text}</td>
  )
  return (
    <div className="table-scroll">
      <p className="dim">
        <button
          className="link-btn"
          data-testid="copy-standings"
          title="copy this table as TSV — paste into any spreadsheet (raw numbers, $k)"
          onClick={() =>
            copyTsv(
              ['airline', 'netWorthK', 'cashK', 'revenueK', 'profitK', 'marginBp', 'pax', 'shareBp', 'seatsWk', 'routes', 'cities', 'fleet'],
              rows.map((r) => [
                r.name,
                r.netWorth,
                r.cash,
                r.revenue,
                r.profit,
                r.marginBp,
                r.pax,
                r.shareBp,
                r.seats,
                r.routes,
                r.cities,
                r.fleet,
              ]),
              'Standings',
            )
          }
        >
          ⎘ Copy as spreadsheet
        </button>
      </p>
      <table data-testid="standings">
        <thead>
          <tr className="dim">
            <th>airline</th>
            <th>net worth</th>
            <th>cash</th>
            <th>rev/q</th>
            <th>profit/q</th>
            <th>margin</th>
            <th>pax/q</th>
            <th title="share of all passengers flown industry-wide last quarter">share</th>
            <th>seats/wk</th>
            <th>routes</th>
            <th>cities</th>
            <th>fleet</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className={r.id === viewSeat() ? 'me' : r.bankrupt ? 'dim' : ''}>
              <td>{r.bankrupt ? `${r.name} ✝` : r.name}</td>
              <td className={r.bankrupt ? '' : leaderTone(r.netWorth, best('netWorth'))}>
                {money(r.netWorth)}
                {!r.bankrupt && r.worthTrend !== 0 && (
                  <span
                    className={tone(r.worthTrend)}
                    title={`${signedMoney(r.worthTrend)} vs last quarter`}
                  >
                    {' '}
                    {r.worthTrend > 0 ? '▲' : '▼'}
                  </span>
                )}
              </td>
              {cell(r, 'cash', money(r.cash))}
              {cell(r, 'revenue', money(r.revenue))}
              {cell(r, 'profit', money(r.profit))}
              {cell(r, 'marginBp', pct(r.marginBp, 1))}
              {cell(r, 'pax', r.pax.toLocaleString('en-US'))}
              {cell(r, 'shareBp', `${(r.shareBp / 100).toFixed(1)}%`)}
              {cell(r, 'seats', r.seats.toLocaleString('en-US'))}
              {cell(r, 'routes', String(r.routes))}
              {cell(r, 'cities', String(r.cities))}
              {cell(r, 'fleet', String(r.fleet))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const RACE_METRICS = [
  { key: 'objective', label: 'Scenario objective' },
  { key: 'netWorth', label: 'Net worth' },
  { key: 'revenue', label: 'Revenue' },
  { key: 'pax', label: 'Passengers' },
] as const

// Where the fighting actually happens. Standings say who is bigger; this says
// who is taking YOUR passengers, on which pairs, and whether you are winning
// there — the difference between a league table and intelligence.
function HeadToHead({ state }: { state: GameState }) {
  const player = state.airlines[viewSeat()]!
  const myPairs = new Map(player.routes.map((r) => [pairKey(r.from, r.to), r]))
  const rows = state.airlines
    .filter((a) => a.id !== viewSeat() && !a.bankrupt)
    .map((a) => {
      let pairs = 0
      let minePax = 0
      let theirsPax = 0
      let biggest: { pair: string; mine: number; theirs: number } | null = null
      for (const their of a.routes) {
        const key = pairKey(their.from, their.to)
        const mine = myPairs.get(key)
        if (!mine) continue
        pairs++
        minePax += mine.lastPax
        theirsPax += their.lastPax
        const total = mine.lastPax + their.lastPax
        if (biggest === null || total > biggest.mine + biggest.theirs) {
          biggest = { pair: `${mine.from}–${mine.to}`, mine: mine.lastPax, theirs: their.lastPax }
        }
      }
      return { id: a.id, name: a.name, pairs, minePax, theirsPax, biggest }
    })
    .filter((r) => r.pairs > 0)
  if (rows.length === 0) {
    return (
      <p className="hint" data-testid="head-to-head-empty">
        No direct rival flies your pairs. Connecting itineraries may still compete for your passengers.
      </p>
    )
  }
  return (
    <div data-testid="head-to-head">
      <h3>Where you meet</h3>
      <div className="table-scroll">
        <table>
          <thead>
            <tr className="dim">
              <th>rival</th>
              <th title="pairs you both fly">contested</th>
              <th>your pax</th>
              <th>their pax</th>
              <th title="your share of the traffic on those pairs">your share</th>
              <th>biggest fight</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const total = r.minePax + r.theirsPax
              const sharePct = total > 0 ? Math.round((r.minePax * 100) / total) : 0
              return (
                <tr key={r.id} data-testid={`h2h-${r.id}`}>
                  <td>
                    <span
                      className="rival-swatch"
                      style={{ background: RIVAL_COLORS[(r.id + RIVAL_COLORS.length - 1) % RIVAL_COLORS.length] }}
                    />{' '}
                    {r.name}
                  </td>
                  <td>{r.pairs}</td>
                  <td>{r.minePax.toLocaleString('en-US')}</td>
                  <td>{r.theirsPax.toLocaleString('en-US')}</td>
                  <td className={sharePct >= 50 ? 'pos' : 'neg'}>{sharePct}%</td>
                  <td className="dim">
                    {r.biggest
                      ? `${r.biggest.pair} — ${r.biggest.mine.toLocaleString('en-US')} v ${r.biggest.theirs.toLocaleString('en-US')}`
                      : '—'}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="hint">
        Share on a contested pair is set by appeal — schedule, cabin, fare posture, service, brand.
        Losing one badly is a signal to out-schedule, undercut, or leave.
      </p>
    </div>
  )
}

export function RivalsPanel({ state }: { state: GameState }) {
  const [calling, setCalling] = useState<number | null>(null)
  const modern = (state.rulesVersion ?? 1) >= 9
  const [metric, setMetric] = useState<(typeof RACE_METRICS)[number]['key']>(() => { const duel = getChallengeTarget(); return duel && (!duel.kind || duel.kind === 'netWorth') ? 'netWorth' : 'objective' })
  // Late entrants have shorter histories than the founders. The chart spaces
  // points by index, so pad on the left with zeros — every series then shares
  // one time axis, and an entrant's line correctly starts at the quarter it
  // arrived rather than being stretched across the whole era.
  const span = Math.max(...state.airlines.map((a) => a.history.length), 0)
  const series = state.airlines.map((a, i) => {
    const own = a.history.map((h, index) => metric === 'objective' ? objectiveScoreAt(a, getScenario(state.scenario).objective.kind, index + 1) : h[metric])
    const pad = Array<number>(Math.max(0, span - own.length)).fill(0)
    return {
      label: a.id === viewSeat() ? `${a.name} (you)` : a.name,
      points: [...pad, ...own],
      className: i === viewSeat() ? 'race-me' : `race-rival-${i}`,
    }
  })
  // The longest history carries the calendar the chart's x-axis reads.
  const longest = state.airlines.reduce((best, a) => (a.history.length > best.history.length ? a : best), state.airlines[0]!)
  const startYear = getScenario(state.scenario).startYear
  const raceDate = (i: number): string => {
    const turn = longest.history[i]?.turn ?? i
    return `${startYear + Math.floor(turn / 4)} Q${(turn % 4) + 1}`
  }
  const mySeats = fieldedSeats(state.airlines[viewSeat()]!, state.turn)

  return (
    <div data-testid="rivals-panel">
      <h3 className="race-head">
        <span>The race, by quarter</span>
        {/* A segmented control: three link buttons in a row ran together into
            one unreadable word ("net worthrevenuepassengers"). */}
        <span className="segmented" role="group" aria-label="race metric">
          {RACE_METRICS.map((m) => (
            <button
              key={m.key}
              className={`segment${metric === m.key ? ' active' : ''}`}
              data-testid={`race-metric-${m.key}`}
              aria-pressed={metric === m.key}
              onClick={() => setMetric(m.key)}
            >
              {m.label}
            </button>
          ))}
        </span>
      </h3>
      <RaceChart
        series={series}
        fit={metric === 'objective' && getScenario(state.scenario).objective.unit === 'rate'}
        xLabel={raceDate}
        label={`Race chart: ${RACE_METRICS.find((m) => m.key === metric)?.label.toLowerCase() ?? 'objective'} by airline, quarter by quarter`}
        format={metric === 'objective' ? (v) => objectiveValue(v, getScenario(state.scenario).objective.unit) : metric === 'pax' ? (v) => v.toLocaleString('en-US') : undefined}
        target={(() => {
          // A duel career races the challenger's ghost — their final net
          // worth as a dashed line the player climbs toward.
          if (metric !== 'objective' && metric !== 'netWorth') return undefined
          const duel = getChallengeTarget()
          const duelTarget = duel && (metric === 'objective' ? duel.kind === getScenario(state.scenario).objective.kind : !duel.kind || duel.kind === 'netWorth') ? { v: duel.worth, label: `⚔ ${duel.by ?? 'challenger'}` } : undefined
          if (duelTarget || metric !== 'objective') return duelTarget || undefined
          // Otherwise the next medal is the line to cross.
          const next = nextMark(state.scenario, objectiveOf(state.scenario, state.rulesVersion).target, objectiveScore(state.airlines[viewSeat()]!, getScenario(state.scenario).objective.kind))
          // A line far overhead would only flatten the race below it.
          return next && next.at <= 1.6 * Math.max(...series.flatMap((s) => s.points)) ? { v: next.at, label: `${next.medal[0]!.toUpperCase()}${next.medal.slice(1)} at` } : undefined
        })()}
      />
      {(() => {
        // Pace: extrapolate the last two years' net-worth trend to the
        // deadline. A projection, not a promise — but it turns "am I
        // winning?" into a number you can steer by.
        const scenario = getScenario(state.scenario)
        const me = state.airlines[viewSeat()]!
        const h = me.history
        const remaining = scenario.quarters - state.turn
        if (h.length < 8 || remaining <= 0 || state.encore) return null
        const now = objectiveScore(me, scenario.objective.kind)
        const lately = Array.from({ length: 7 }, (_, i) => objectiveScoreAt(me, scenario.objective.kind, h.length - 7 + i))
        const projected = Math.min(scenario.objective.kind === 'loadFactor' ? 10000 : Number.MAX_SAFE_INTEGER, paceTo([...lately, now], remaining))
        const leader = Math.max(
          ...state.airlines.filter((a) => !a.bankrupt).map((a) => objectiveScore(a, scenario.objective.kind)),
        )
        return (
          <p className="dim" data-testid="race-pace">
            Pace: at the current trend you finish near{' '}
            <strong className={projected >= objectiveOf(scenario.id, state.rulesVersion).target ? 'pos' : 'neg'}>{objectiveValue(projected, scenario.objective.unit)}</strong>{' '}
            in {Math.floor(remaining / 4)}y {remaining % 4}q. This era is won on{' '}
            <strong>{scenario.objective.label}</strong> ({objectiveValue(objectiveOf(scenario.id, state.rulesVersion).target, scenario.objective.unit)} plus #1)
            {now < leader && <span className="neg"> (currently behind the leader)</span>}
          </p>
        )
      })()}
      <TitleShelf state={state} seat={viewSeat()} />
      <div className="rival-cards">
        {state.airlines.filter((a) => a.id !== viewSeat()).map((rival) => {
          const last = rival.history[rival.history.length - 1]
          // Pairs where this rival and the player are in direct battle.
          const myPairs = new Set(state.airlines[viewSeat()]!.routes.map((r) => pairKey(r.from, r.to)))
          const contested = rival.routes.filter((r) => myPairs.has(pairKey(r.from, r.to))).length
          return (
            <div key={rival.id} className="rival-card" data-testid={`rival-${rival.id}`}>
              {(() => {
                const boss = rival.controller === 'rival' ? bossOf(state, rival) : null
                const word = boss ? standingWord(state, rival, viewSeat()) : null
                return (
                  <>
                    <div className="rival-head">
                      {boss && <BossPortrait look={boss.look} ring={rivalColor(rival.id)} mood={word?.mood ?? 'calm'} size={64} />}
                      <div>
                        <h4>{rival.name} {rival.soldTo ? <span className="dim">— now part of {state.airlines[rival.soldTo.airline]!.name}</span> : rival.bankrupt && <span className="neg">— bankrupt</span>}</h4>
                        {boss && <p className="boss-name" data-testid={`boss-${rival.id}`}>{boss.name}<span className="dim"> · {boss.style}</span></p>}
                      </div>
                      {titlesHeld(state, rival.id).length > 0 && !rival.bankrupt && <span className="rival-titles" role="img" aria-label={`Holds ${titlesHeld(state, rival.id).map(titleName).join(', ')}`}>{titlesHeld(state, rival.id).map((id) => <TitleSign key={id} id={id} color={rivalColor(rival.id)} size={24} />)}</span>}
                    </div>
                    {boss && word && <blockquote className="rival-word">“{word.text}”</blockquote>}
                  </>
                )
              })()}
              {modern && !rival.bankrupt && rival.controller === 'rival' && <>
                <Standing rival={rival} seat={viewSeat()} />
                <Agreements state={state} rival={rival} seat={viewSeat()} />
                <p><button data-cue="ring" data-testid={`call-${rival.id}`} disabled={state.phase !== 'planning'} onClick={() => setCalling(rival.id)}>📞 Call {bossOf(state, rival).name.split(' ')[0]}</button></p>
              </>}
              {!rival.bankrupt && <RivalAircraft state={state} rivalId={rival.id} />}
              <p className="dim">{PERSONALITY_BLURBS[rival.personality] ?? rival.personality}</p>
              {rival.campaign && <p className="campaign" data-testid={`campaign-${rival.id}`}><strong>{campaignTitle(rival.campaign)}{rival.campaign.kind === 'raid' && rival.campaign.target === viewSeat() ? ' (your market)' : ''}</strong> · {campaignLeft(rival.campaign.untilTurn - state.turn)}{rival.campaign.fromTurn > state.turn ? ' · starts next quarter' : ''}</p>}
              {rival.campaign?.evidence && <div className="campaign-evidence"><p><strong>Why:</strong> {rival.campaign.evidence}</p><p><strong>Plan:</strong> {rival.campaign.response}</p></div>}
                            {!rival.bankrupt && (
                <>
                  <dl className="rival-stats">
                    <div><dt>Net worth</dt><dd>{money(netWorth(rival))}</dd></div>
                    <div><dt>Network</dt><dd>{plural(rival.routes.length, 'route')}<small>{plural(slotCities(rival).length, 'city', 'cities')}, hub {rival.hq}</small></dd></div>
                    <div><dt>Seats / week</dt><dd>{fieldedSeats(rival, state.turn).toLocaleString('en-US')}{mySeats > 0 && <small>{Math.round((fieldedSeats(rival, state.turn) * 100) / mySeats)}% of yours</small>}</dd></div>
                    <div><dt>Passengers</dt><dd>{(last?.pax ?? 0).toLocaleString('en-US')}{(() => {
                      // Momentum: passengers now vs a year ago.
                      const then = rival.history[rival.history.length - 5]?.pax ?? 0
                      if (then <= 0) return null
                      const change = Math.round((((last?.pax ?? 0) - then) * 100) / then)
                      return <small className={tone(change)}>{change >= 0 ? '▲' : '▼'}{Math.abs(change)}% in a year</small>
                    })()}</dd></div>
                  </dl>
                  {contested > 0 && <p className="neg">⚔ {contested} pair{contested === 1 ? '' : 's'} contested with you</p>}
                  {projectLine(rival) && <p className="dim" data-testid={`rival-projects-${rival.id}`}>{projectLine(rival)}</p>}
                  {rival.customerPreference && <CustomerIdentity airline={rival} compact />}
                  <p className="dim">{fleetSummary(rival)}{rival.marketing > 0 && ` · ${['', 'low', 'mid', 'high'][rival.marketing]} brand spend`}</p>
                  {(() => {
                    // The endgame lever: distressed rivals can be bought
                    // outright — fleet, routes, slots, and their debt.
                    const me = state.airlines[viewSeat()]!
                    const quote = takeoverQuote(state, viewSeat(), rival.id)
                    if (quote.reason?.startsWith('they launched')) {
                      // Rules 6: a newly launched carrier is protected for everyone.
                      return <p className="dim" data-testid={`acquire-${rival.id}-grace`}>New carrier: cannot be bought for {plural(ENTRANT_GRACE_QUARTERS - (state.turn - rival.enteredTurn!), 'more quarter')}.</p>
                    }
                    if (quote.kind !== 'rescue') return null
                    const price = quote.priceK
                    return (
                      <p>
                        <ConfirmButton
                          data-testid={`acquire-${rival.id}`}
                          label={`💼 acquire for ${money(price)}`}
                          confirmLabel={`buy ${rival.name} — fleet, routes, slots${(state.rulesVersion ?? 1) >= 6 ? ', cash' : ''} and their debt?`}
                          disabled={me.cash < price}
                          title={
                            me.cash < price
                              ? `need ${money(price)} cash`
                              : (state.rulesVersion ?? 1) >= 6 ? 'everything transfers: aircraft, routes, slots, orders, their cash — and the loans' : 'everything transfers: aircraft, routes, slots, orders — and the loans'
                          }
                          onConfirm={() => dispatch({ type: 'acquire_rival', target: rival.id })}
                        />
                      </p>
                    )
                  })()}
                  {rival.routes.length > 0 && (
                    <p className="dim" data-testid={`rival-${rival.id}-newest`}>
                      {/* Route ids ascend as routes open — the tail is where
                          they're expanding right now. */}
                      Newest routes:{' '}
                      {[...rival.routes]
                        .sort((a, b) => b.id - a.id)
                        .slice(0, 3)
                        .map((r) => `${r.from}–${r.to}`)
                        .join(', ')}
                    </p>
                  )}
                  <div className="trend-row">
                    <span className="dim">Profit</span>
                    <Sparkline points={rival.history.slice(-16).map((h) => h.profit)} className="sparkline spark-profit" label={`${rival.name} profit per quarter`} />
                    <span className={tone(last?.profit ?? 0)}>
                      {last ? `${money(last.profit)}/q` : '—'}
                    </span>
                  </div>
                </>
              )}
            </div>
          )
        })}
      </div>
      <AwardsHistory state={state} seat={viewSeat()} />
      <StandingsTable state={state} />
      <HeadToHead state={state} />
      {modern && <PactsLegend />}
      <TakeoverLegend mergers={(state.rulesVersion ?? 1) >= 11} />
      {calling !== null && state.airlines[calling] && !state.airlines[calling]!.bankrupt && <DiplomacyCall state={state} rivalId={calling} onClose={() => setCalling(null)} />}
    </div>
  )
}
