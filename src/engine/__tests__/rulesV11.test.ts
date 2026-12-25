import { describe, expect, it } from 'vitest'
import { applyCommand, endQuarter, newGame } from '..'
import { MERGER_EARNINGS_QUARTERS, MERGER_GAP_QUARTERS, TAKEOVER_PREMIUM_BP } from '../../data/constants'
import { WORLD_EVENTS_V5 } from '../../data/events'
import { MERGER_TERMS, STANDING_MERGER } from '../../data/pacts'
import { checkInvariants } from '../invariants'
import { standingOf } from '../pacts'
import { netWorth } from '../queries'
import { mergerPrice, takeoverQuote } from '../takeover'
import type { GameState } from '../types'

// A few years into the Jet Age, with a rich player and rivals who like them.
function table(rules = 11): GameState {
  let state = newGame('jet_age', 'merger', undefined, undefined, rules)
  for (const [to, i] of [['ORD', 0], ['MIA', 1]] as const) state = applyCommand(state, { type: 'open_route', from: 'JFK', to, aircraftId: state.airlines[0]!.fleet[i]!.id, frequency: 10 }).state
  for (let q = 0; q < 8; q++) state = endQuarter(state).state
  const me = state.airlines[0]!
  me.cash = 900_000
  for (const rival of state.airlines.slice(1)) { rival.standing = [60]; rival.history.at(-1)!.profit = Math.max(500, rival.history.at(-1)!.profit); rival.insolventQuarters = 0 }
  me.history.at(-1)!.pax = 10_000
  return state
}
const buy = (state: GameState, target = 1) => applyCommand(state, { type: 'acquire_rival', target })
const reason = (state: GameState, target = 1) => { const e = buy(state, target).events[0]!; return e.type === 'command_rejected' ? e.reason : null }

describe('buying a healthy rival (rules 11)', () => {
  it('takes standing, a price, and everything it owns', () => {
    const state = table(), rival = state.airlines[1]!, quote = takeoverQuote(state, 0, 1)
    expect(quote).toMatchObject({ ok: true, kind: 'merger', priceK: mergerPrice(rival) })
    const profits = rival.history.slice(-4).map((h) => h.profit), average = Math.floor(profits.reduce((a, b) => a + b, 0) / profits.length)
    expect(quote.priceK).toBe(Math.floor(((netWorth(rival) + Math.max(0, average) * MERGER_EARNINGS_QUARTERS) * MERGER_TERMS.premium.premiumBp) / 10000))
    const { state: after, events } = buy(state), me = after.airlines[0]!
    expect(events[0]).toMatchObject({ type: 'rival_acquired', target: 1, price: quote.priceK, merger: true })
    expect(me.cash).toBe(900_000 - quote.priceK + rival.cash)
    expect(me.fleet).toHaveLength(2 + rival.fleet.length)
    expect(me.mergedTurn).toBe(state.turn)
    expect(after.airlines[1]!.bankrupt).toBe(true)
    expect(standingOf(after.airlines[2]!, 0)).toBe(60 - STANDING_MERGER)
    checkInvariants(after)
    checkInvariants(endQuarter(after).state)
  })

  it('says why not', () => {
    expect(reason(table(10))).toContain('not for sale')
    const cold = table(); cold.airlines[1]!.standing = [MERGER_TERMS.premium.needs - 1]
    expect(reason(cold)).toBe(`standing must reach ${MERGER_TERMS.premium.needs}`)
    const rich = table(); rich.airlines[1]!.cash = 2_000_000
    expect(reason(rich)).toContain('worth more than you')
    const big = table(); big.airlines[0]!.history.at(-1)!.pax = 9_000_000
    expect(reason(big)).toContain('competition authorities')
    const poor = table(); poor.airlines[1]!.cash = 700_000
    expect(reason(poor)).toBe('insufficient cash')
    const late = table(); late.turn = 77
    expect(reason(late)).toContain('before the career ends')
    const young = table(); young.airlines[1]!.enteredTurn = young.turn - 1
    expect(reason(young)).toContain('only just started')
  })

  it('needs time between mergers, while a rescue does not', () => {
    const once = buy(table()).state
    once.airlines[0]!.cash = 900_000
    expect(reason(once, 2)).toContain(`${MERGER_GAP_QUARTERS} more quarters`)
    once.airlines[2]!.insolventQuarters = 1
    const rescue = takeoverQuote(once, 0, 2)
    expect(rescue).toMatchObject({ ok: true, kind: 'rescue', priceK: Math.max(2000, Math.floor((netWorth(once.airlines[2]!) * TAKEOVER_PREMIUM_BP) / 10000)) })
  })

  it('ends the agreements it had, and keeps its home open when three routes still use it', () => {
    const state = table()
    state.world.pacts = [{ kind: 'codeshare', seat: 0, rival: 1, fromTurn: 1, untilTurn: 20 }, { kind: 'truce', seat: 0, rival: 2, fromTurn: 1, untilTurn: 20 }]
    const rival = state.airlines[1]!, home = rival.routes.filter((r) => r.from === rival.hq || r.to === rival.hq).length
    const { state: after, events } = buy(state)
    expect(after.world.pacts).toHaveLength(1)
    const kept = home >= 3
    expect(events.some((e) => e.type === 'base_opened' && e.city === rival.hq)).toBe(kept)
    expect((after.airlines[0]!.bases ?? []).length).toBe(kept ? 1 : 0)
  })
})

it('earlier careers never draw the new world news', () => {
  const fresh = new Set(WORLD_EVENTS_V5.filter((e) => e.fromRules === 11).map((e) => e.id))
  expect(fresh.size).toBe(5)
  const seen = (rules: number) => {
    const out = new Set<string>()
    for (const seed of ['a', 'b', 'c', 'd']) {
      let s = newGame('lcc_wars', seed, undefined, undefined, rules)
      for (let q = 0; q < 40 && s.phase === 'planning'; q++) { s.airlines[0]!.cash = 90_000; const r = endQuarter(s); s = r.state; for (const e of r.events) if (e.type === 'world_event_announced' && fresh.has(e.eventId)) out.add(e.eventId) }
    }
    return out.size
  }
  expect(seen(10)).toBe(0)
  expect(seen(11)).toBeGreaterThanOrEqual(3)
})
