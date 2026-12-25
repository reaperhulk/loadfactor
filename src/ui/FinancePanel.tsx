import { CustomerIdentity } from './CustomerIdentity'
// The finance desk, split out of panels.tsx: loans, hedging, marketing, and
// the cost-mix exhibits that explain where every dollar went.

import { useState } from 'react'
import {
  DOMINANCE_PARITY_MULT_BP,
  DOMINANCE_SCRUTINY_BP,
  DOMINANCE_SCRUTINY_MAX_BP,
  HEDGE_MAX_QUARTERS,
  HEDGE_MIN_QUARTERS,
  HEDGE_PREMIUM_PER_AIRCRAFT,
  MARKETING_BASE_PER_LEVEL,
  MARKETING_PER_ROUTE_PER_LEVEL,
  MARKETING_WEIGHT_BP_PER_LEVEL,
  HEDGE_COVER_OPTIONS_BP,
} from '../data/constants'
import { getScenario } from '../data/scenarios'
import { TicketSplit } from './TicketSplit'
import type { CostBreakdown, GameState } from '../engine'
import { inflationBp } from '../engine/market'
import { hedgePremium as engineHedgePremium } from '../engine/commands'
import { hedgeLockBpFor } from '../engine/worldEvents'
import { getEventDef } from '../data/events'
import { getCity } from '../data/cities'
import { airportIncome } from '../engine/airports'
import { titlesHeld } from '../engine/titles'
import { getTitle } from '../data/titles'
import { currentLoanRateBp, debtCeiling, quarterOf, yearOf, routeWeeklyCapacity, stakeValue, totalDebt } from '../engine/queries'
import { HedgeLegend, MarketingLegend, RivalryLegend } from './legends'
import { planningForecast } from './forecast'
import { Sparkline } from './Sparkline'
import { viewSeat, dispatch } from './session'
import { COST_LABELS, money, pct, plural, tone } from './format'

// The cost buckets in a stable presentation order, labelled from the shared
// format module so every surface names them identically.
const COST_BUCKETS: readonly { key: keyof CostBreakdown; label: string }[] = (
  ['fuel', 'salaries', 'ownership', 'maintenance', 'fees', 'service', 'flightPay', 'overhead', 'admin', 'slots', 'marketing', 'interest'] as const
).map((key) => ({ key, label: COST_LABELS[key] }))

// One color per bucket, shared by the mix bands and the structure table so
// the chart and the numbers read as one exhibit.
const BUCKET_COLORS: Record<keyof CostBreakdown, string> = {
  fuel: '#d0636e',
  salaries: '#58c98a',
  ownership: '#4fa3ff',
  maintenance: '#9d7bd8',
  fees: '#d8a052',
  service: '#3fc1c9',
  flightPay: '#e6d86a',
  overhead: '#5b6b8c',
  admin: '#a3b4d6',
  slots: '#b38f7a',
  marketing: '#e07ab8',
  interest: '#efeadb',
}

// The table and the chart stack in the same order — largest bucket last
// quarter first (bottom of the chart, top of the table) — so reading one
// against the other is a matter of colour and position, not a hunt.
function bucketOrder(breakdown: CostBreakdown): (typeof COST_BUCKETS)[number][] {
  return [...COST_BUCKETS].sort((a, b) => breakdown[b.key] - breakdown[a.key])
}

// How the cost mix evolved: each quarter is a 100%-stacked slice of its
// breakdown. Structure drift (fuel creeping up, ownership swelling after a
// buying spree) is visible at a glance; absolutes live in the table below.
function CostMixHistory({ state }: { state: GameState }) {
  const player = state.airlines[viewSeat()]!
  const hist = player.history.slice(-16).filter((h) => h.costs > 0)
  if (hist.length < 2) return null
  const order = bucketOrder(hist[hist.length - 1]!.breakdown)
  const w = 360
  const h = 72
  const bw = w / hist.length
  return (
    <div className="cost-mix" data-testid="cost-mix">
      <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" role="img" aria-label="cost mix by quarter">
        {hist.map((q, i) => {
          let yTop = h
          return order.map((b) => {
            const v = q.breakdown[b.key]
            if (v <= 0) return null
            const bh = (v / q.costs) * h
            yTop -= bh
            return (
              <rect
                key={`${q.turn}-${b.key}`}
                x={i * bw}
                y={yTop}
                width={bw + 0.4}
                height={bh}
                fill={BUCKET_COLORS[b.key]}
              >
                <title>{`t${q.turn} ${b.label}: ${money(v)} (${Math.round((v * 100) / q.costs)}%)`}</title>
              </rect>
            )
          })
        })}
      </svg>
      <span className="dim">Cost mix, last {hist.length} quarters (oldest left) · colours match the table above</span>
    </div>
  )
}

// Where the money went last quarter: exact engine attribution (the buckets
// sum to reported costs), largest first, with proportional bars and the
// quarter-over-quarter move per bucket.
function CostStructure({ state }: { state: GameState }) {
  const player = state.airlines[viewSeat()]!
  const now = player.history[player.history.length - 1]
  const prev = player.history[player.history.length - 2]
  if (!now || now.costs <= 0) return null
  const rows = bucketOrder(now.breakdown).map((b) => ({
    ...b,
    value: now.breakdown[b.key],
    prevValue: prev?.breakdown[b.key],
  }))
    .filter((r) => r.value > 0 || (r.prevValue ?? 0) > 0)
    .sort((a, b) => b.value - a.value)
  const max = Math.max(...rows.map((r) => r.value), 1)
  return (
    <div className="cost-structure" data-testid="cost-structure">
      <h3>Cost structure — {money(now.costs)} last quarter</h3>
      <div className="table-scroll"><table>
        <tbody>
          {rows.map((r) => {
            const delta = r.prevValue === undefined ? null : r.value - r.prevValue
            return (
              <tr key={r.key}>
                <td>
                  <span className="bucket-chip" style={{ background: BUCKET_COLORS[r.key] }} /> {r.label}
                </td>
                <td className="cost-bar-cell">
                  <span className="cost-bar" style={{ width: `${Math.round((r.value * 100) / max)}%`, background: BUCKET_COLORS[r.key] }} />
                </td>
                <td>{money(r.value)}</td>
                <td className="dim">{Math.round((r.value * 100) / now.costs)}%</td>
                <td className={delta === null || delta === 0 ? 'dim' : delta > 0 ? 'neg' : 'pos'}>
                  {delta === null || delta === 0 ? '±0' : delta > 0 ? `▲ ${money(delta)}` : `▼ ${money(-delta)}`}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table></div>
    </div>
  )
}

export function FinancePanel({ state }: { state: GameState }) {
  const player = state.airlines[viewSeat()]!
  const plan = planningForecast(state,viewSeat())
  // Rules 6 prices a hedge off the fuel bill it covers and offers half
  // cover; earlier rules keep the per-airframe premium and full cover only.
  const modernHedge = (state.rulesVersion ?? 1) >= 6
  const replaceable = (state.rulesVersion ?? 1) >= 7
  const hedgePremium = (quarters: number, coverBp = 10000): number => modernHedge ? engineHedgePremium(state, player, quarters, coverBp) :
    Math.floor(
      (HEDGE_PREMIUM_PER_AIRCRAFT *
        player.fleet.length *
        quarters *
        (getScenario(state.scenario).rules.hedgePremiumBp ?? 10000)) /
        10000,
    )
  const hedgeOptions = modernHedge ? [4, 8].flatMap((q) => HEDGE_COVER_OPTIONS_BP.map((coverBp) => ({ q, coverBp }))) : [4, 8].map((q) => ({ q, coverBp: 10000 }))
  const warnedFuel = (state.world.announced ?? []).filter((e) => (getEventDef(e.id).fuelModBp ?? 10000) !== 10000)
  const [amount, setAmount] = useState(5000)
  const ceiling = debtCeiling(player)
  const held = titlesHeld(state, player.id)
  const debt = totalDebt(player)
  // Unit economics: the airline industry's own way of comparing a network to
  // itself over time. Totals alone hide whether growth is earning or just
  // getting bigger.
  const last = player.history[player.history.length - 1]
  const prev = player.history[player.history.length - 2]
  const unit = (h: (typeof player.history)[number] | undefined) => {
    if (!h) return null
    const seats = h.capacity ?? 0
    return {
      revPerPax: h.pax > 0 ? Math.floor((h.revenue * 1000) / h.pax) : 0,
      costPerPax: h.pax > 0 ? Math.floor((h.costs * 1000) / h.pax) : 0,
      costPerSeat: seats > 0 ? Math.floor((h.costs * 1000) / seats) : 0,
      loadBp: seats > 0 ? Math.floor((h.pax * 10000) / seats) : 0,
      marginBp: h.revenue > 0 ? Math.floor((h.profit * 10000) / h.revenue) : 0,
    }
  }
  const u = unit(last)
  const up = unit(prev)
  const delta = (now: number, before: number | undefined): string => {
    if (before === undefined || before === 0) return ''
    const d = now - before
    if (d === 0) return ''
    return ` ${d > 0 ? '▲' : '▼'}`
  }
  return (
    <div className="finance-page">
      <div className="page-heading"><h2>Finance</h2><span className="dim">Company totals</span></div>
      <dl className="company-summary"><div><dt>Cash now</dt><dd>{money(player.cash)}</dd></div><div><dt>Last quarter · net profit</dt><dd className={last ? tone(last.profit) : ''}>{last ? money(last.profit) : 'Not flown yet'}</dd></div><div><dt>Next quarter · planned profit</dt><dd className={tone(plan.profit)}>{money(plan.profit)}</dd></div><div><dt>Next quarter · ending cash</dt><dd>{money(plan.cashAfter)}</dd></div></dl>
      {last && <TicketSplit airline={player} quarter={last} />}
      <CustomerIdentity airline={player} />
      {u && (
        <div data-testid="unit-economics">
          <h3>Unit economics — last quarter</h3>
          <table className="unit-table">
            <tbody>
              <tr>
                <td className="dim" title="revenue per passenger carried">
                  Revenue / pax
                </td>
                <td>
                  ${u.revPerPax}
                  <span className={tone(u.revPerPax - (up?.revPerPax ?? u.revPerPax))}>
                    {delta(u.revPerPax, up?.revPerPax)}
                  </span>
                </td>
                <td className="dim" title="all costs divided by passengers carried">
                  Cost / pax
                </td>
                <td>
                  ${u.costPerPax}
                  <span className={tone(u.costPerPax - (up?.costPerPax ?? u.costPerPax), true)}>
                    {delta(u.costPerPax, up?.costPerPax)}
                  </span>
                </td>
              </tr>
              <tr>
                <td className="dim" title="cost per seat flown, filled or not">
                  Cost / seat
                </td>
                <td>
                  ${u.costPerSeat}
                  <span className={tone(u.costPerSeat - (up?.costPerSeat ?? u.costPerSeat), true)}>
                    {delta(u.costPerSeat, up?.costPerSeat)}
                  </span>
                </td>
                <td className="dim" title="passengers carried against seats flown">
                  Load factor
                </td>
                <td>
                  {(u.loadBp / 100).toFixed(0)}%
                  <span className={tone(u.loadBp - (up?.loadBp ?? u.loadBp))}>
                    {delta(u.loadBp, up?.loadBp)}
                  </span>
                </td>
              </tr>
              <tr>
                <td className="dim">Margin</td>
                <td className={tone(u.marginBp)}>{pct(u.marginBp, 1)}</td>
                <td className="dim" title="every passenger you carried, including connections">
                  Passengers
                </td>
                <td>{(last?.pax ?? 0).toLocaleString('en-US')}</td>
              </tr>
            </tbody>
          </table>
          <p className="hint">
            Revenue per passenger is what you sell a seat for; cost per seat is what it costs to fly
            one whether it sells or not. The gap between them, times load factor, is the airline.
          </p>
        </div>
      )}
      {player.history.length >= 2 && (
        <details className="dossier-history" data-testid="quarter-ledger">
          <summary className="dim">Quarter by quarter ({Math.min(12, player.history.length)}q)</summary>
          <div className="table-scroll">
            <table>
              <thead>
                <tr className="dim">
                  <th>q</th>
                  <th>revenue</th>
                  <th>costs</th>
                  <th>profit</th>
                  <th>margin</th>
                  <th>pax</th>
                  <th>net worth</th>
                </tr>
              </thead>
              <tbody>
                {player.history.slice(-12).map((h) => {
                  const m = h.revenue > 0 ? Math.floor((h.profit * 10000) / h.revenue) : 0
                  return (
                    <tr key={h.turn}>
                      <td className="dim">{yearOf({ ...state, turn: h.turn })} Q{quarterOf({ ...state, turn: h.turn })}</td>
                      <td>{money(h.revenue)}</td>
                      <td className="dim">{money(h.costs)}</td>
                      <td className={tone(h.profit)}>{money(h.profit)}</td>
                      <td className={tone(m)}>{pct(m)}</td>
                      <td>{h.pax.toLocaleString('en-US')}</td>
                      <td>{money(h.netWorth)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </details>
      )}
      {player.history.length >= 2 && (
        <div className="finance-trends">
          <div className="trend-row">
            <span className="dim">Net worth</span>
            <Sparkline points={player.history.map((h) => h.netWorth)} width={180} label="Net worth" />
            <span>{money(player.history[player.history.length - 1]!.netWorth)}</span>
          </div>
          <div className="trend-row">
            <span className="dim">Profit</span>
            <Sparkline points={player.history.map((h) => h.profit)} width={180} className="sparkline spark-profit" label="Net profit per quarter" />
            <span
              className={tone(player.history[player.history.length - 1]!.profit)}
            >
              {money(player.history[player.history.length - 1]!.profit)}/q
            </span>
          </div>
        </div>
      )}
      {state.world.indexHistory.length >= 2 && (
        <div data-testid="world-indices">
          <h3>The world</h3>
          <div className="trend-row">
            <span className="dim">Economy</span>
            <Sparkline
              points={state.world.indexHistory.map((h) => h.economyBp)}
              width={180}
              className="sparkline spark-profit"
              format={(v) => pct(v)}
              label="Economy index"
            />
            <span className={tone(state.world.economyBp - 10000)}>
              {(state.world.economyBp / 100).toFixed(0)}%
            </span>
          </div>
          <div className="trend-row">
            <span className="dim" title="effective fuel index, event shocks included">
              Fuel
            </span>
            <Sparkline
              points={state.world.indexHistory.map((h) => h.fuelBp)}
              width={180}
              className="sparkline spark-lf"
              format={(v) => pct(v)}
              label="Fuel price index"
            />
            <span
              className={
                (state.world.indexHistory[state.world.indexHistory.length - 1]?.fuelBp ?? 10000) > 11000
                  ? 'neg'
                  : 'dim'
              }
            >
              {((state.world.indexHistory[state.world.indexHistory.length - 1]?.fuelBp ?? 10000) / 100).toFixed(0)}%
            </span>
          </div>
        </div>
      )}
      <CostStructure state={state} />
      <CostMixHistory state={state} />
      {(player.stakes?.length ?? 0) > 0 && <p data-testid="finance-shares">Airport shares worth {money(stakeValue(player))}, in {player.stakes!.map((s) => `${getCity(s.city).name} (${s.lots * 10}%)`).join(', ')}. They pay {money(airportIncome(state, player))} this quarter.</p>}
      {held.length > 0 && <p data-testid="finance-titles">You hold {held.map((id) => getTitle(id).name).join(', ')}. Last quarter {held.length > 1 ? 'titles' : 'the title'} added {money(player.history.at(-1)?.titleIncome ?? 0)} to ticket sales.</p>}
      <p>
        Debt {debt > 0 ? money(debt) : 'none'} · borrowing ceiling {money(ceiling)}
      </p>
      <div className="city-negotiate" data-testid="hedge-panel">
        {player.fuelHedge !== null && (
          <span>
            ⛽ Fuel {player.fuelHedge.coverBp !== undefined && player.fuelHedge.coverBp < 10000 ? `${player.fuelHedge.coverBp / 100}% ` : ''}hedged at index {(player.fuelHedge.bp / 100).toFixed(0)}% for{' '}
            {plural(player.fuelHedge.quartersLeft, 'more quarter')}
            {player.fuelHedge.quartersLeft === 1 && (
              <span className="neg"> — expires next quarter, you'll be back on the market index</span>
            )}
          </span>
        )}
        {/* Rules 7: a running contract can be replaced (its remaining
            quarters are forfeited), so the desk stays open. */}
        {(player.fuelHedge === null || replaceable) && (
          <>
            <span>{player.fuelHedge === null ? 'Fuel hedge' : 'Replace it'}{modernHedge ? ` at index ${(hedgeLockBpFor(state) / 100).toFixed(0)}%` : ''}:</span>
            {hedgeOptions.map(({ q, coverBp }) => (
              <button
                key={`${q}-${coverBp}`}
                data-testid={coverBp === 10000 ? `hedge-${q}` : `hedge-${q}-${coverBp / 100}`}
                disabled={
                  player.fleet.length === 0 ||
                  q < HEDGE_MIN_QUARTERS ||
                  q > HEDGE_MAX_QUARTERS ||
                  player.cash < hedgePremium(q, coverBp)
                }
                title={coverBp === 10000 ? 'lock the fuel index for your whole burn' : 'lock the fuel index for half your burn; the rest rides the market'}
                onClick={() => dispatch(modernHedge ? { type: 'hedge_fuel', quarters: q, coverBp } : { type: 'hedge_fuel', quarters: q })}
              >
                {q}q{modernHedge ? ` · ${coverBp / 100}%` : ''} — {money(hedgePremium(q, coverBp))}
              </button>
            ))}
            {warnedFuel.length > 0 && (
              <span className="neg" data-testid="hedge-warning">
                {warnedFuel.map((e) => getEventDef(e.id).name).join(', ')} announced for next quarter — the desk has priced in {(state.rulesVersion ?? 1) >= 7 ? 'most' : 'half'} of it
              </span>
            )}
          </>
        )}
      </div>
      <div className="city-negotiate" data-testid="marketing-panel">
        <span title="brand spend buys pair appeal in every share battle: schedule × cabin × fare × service × brand">
          Marketing:
        </span>
        {/* A segmented control: the current level is filled, the others
            are plain choices. The active level used to be a disabled button,
            which read as "unavailable" rather than "selected". */}
        <span className="segmented marketing-levels" role="group" aria-label="marketing level">
        {[0, 1, 2, 3].map((level) => (
          <button
            key={level}
            data-testid={`marketing-${level}`}
            className={player.marketing === level ? 'segment active' : 'segment'}
            aria-pressed={player.marketing === level}
            onClick={() => {
              if (player.marketing !== level) dispatch({ type: 'set_marketing', level })
            }}
          >
            {['off', 'low', 'mid', 'high'][level]}
            {level > 0 &&
              ` ${money(
                level *
                  Math.floor(
                    ((MARKETING_BASE_PER_LEVEL + MARKETING_PER_ROUTE_PER_LEVEL * player.routes.length) *
                      inflationBp(state.turn)) /
                      10000,
                  ),
              )}/q`}
          </button>
        ))}
        </span>
        <span className="dim">
          +{(MARKETING_WEIGHT_BP_PER_LEVEL / 100).toFixed(0)}% appeal per level on every pair
        </span>
      </div>
      {(() => {
        // Where the player sits against regulatory scrutiny right now.
        const seatsOf = (a: (typeof state.airlines)[number]): number => {
          let n = 0
          for (const r of a.routes) n += routeWeeklyCapacity(a, r, state.turn)
          return n
        }
        const mine = seatsOf(player)
        let industry = 0
        let live = 0
        for (const a of state.airlines) {
          industry += seatsOf(a)
          if (!a.bankrupt) live++
        }
        if (industry === 0 || mine === 0) return null
        const shareBp = Math.floor((mine * 10000) / industry)
        const thresholdBp = Math.floor(
          (Math.floor(10000 / Math.max(1, live)) * DOMINANCE_PARITY_MULT_BP) / 10000,
        )
        const over = shareBp > thresholdBp
        return (
          <p className={over ? 'neg' : 'dim'} data-testid="scrutiny-note">
            Market share {(shareBp / 100).toFixed(0)}% of industry seats — scrutiny starts at{' '}
            {(thresholdBp / 100).toFixed(0)}%
            {over
              ? ` · regulators are charging you ${(
                  Math.min(
                    DOMINANCE_SCRUTINY_MAX_BP,
                    Math.floor(((shareBp - thresholdBp) * DOMINANCE_SCRUTINY_BP) / 10000),
                  ) / 100
                ).toFixed(2)}% of revenue`
              : ' · clear for now'}
          </p>
        )
      })()}
      <RivalryLegend />
      <MarketingLegend />
      <HedgeLegend modern={(state.rulesVersion ?? 1) >= 6} />
      <h3>Loans</h3>
      <div className="loan-row">
        <label className="loan-amount">
          <span>Amount</span>
          <span className="input-unit">
            <span aria-hidden="true">$</span>
            <input
              type="number"
              data-testid="loan-amount"
              value={amount}
              min={100}
              step={100}
              inputMode="numeric"
              aria-describedby="loan-amount-unit"
              onChange={(e) => setAmount(Math.max(0, Math.floor(Number(e.target.value) || 0)))}
            />
            <span id="loan-amount-unit">k</span>
          </span>
          <span className="dim" data-testid="loan-amount-readout">= {money(amount)}</span>
        </label>
        <button data-testid="take-loan" disabled={amount <= 0 || state.house === 'cash'} onClick={() => dispatch({ type: 'take_loan', amount })}>Take loan</button>
      </div>
      <span className="dim" data-testid="loan-rate">
        {state.house === 'cash' && 'Your house rule: no loans. '}today's rate {(currentLoanRateBp(state) / 100).toFixed(1)}%/yr
        <span title="the rate follows the economy — borrow in booms, not busts">
          {' '}
          ({state.world.economyBp >= 10000 ? 'cheap money' : 'tight money'})
        </span>
      </span>
      {player.loans.length > 0 && <div className="table-scroll"><table className="loan-table">
        <thead>
          <tr><th>Outstanding</th><th>Rate</th><th><span className="visually-hidden">Action</span></th></tr>
        </thead>
        <tbody>
          {player.loans.map((l) => (
            <tr key={l.id}>
              <td>{money(l.principal)}</td>
              <td>{(l.annualRateBp / 100).toFixed(1)}%/yr</td>
              <td>
                <button onClick={() => dispatch({ type: 'repay_loan', loanId: l.id, amount })}>
                  Repay {money(Math.min(amount, l.principal))}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table></div>}
      <h3>History</h3>
      <div className="table-scroll"><table>
        <thead>
          <tr>
            <th>Q</th>
            <th>Revenue</th>
            <th>Costs</th>
            <th>Profit</th>
            <th>Net worth</th>
          </tr>
        </thead>
        <tbody>
          {player.history.slice(-8).reverse().map((h) => (
            <tr key={h.turn}>
              <td>{h.turn + 1}</td>
              <td>{money(h.revenue)}</td>
              <td>{money(h.costs)}</td>
              <td className={tone(h.profit)}>{money(h.profit)}</td>
              <td>{money(h.netWorth)}</td>
            </tr>
          ))}
        </tbody>
      </table></div>
    </div>
  )
}
