import { describe, expect, it } from 'vitest'
import { applyCommand, endQuarter, newGame } from '..'
import { pairKey } from '../../data/cities'
import { CODESHARE_DEMAND_BP, FARES_YIELD_BP, STANDING_BREAK, STANDING_INVADE, SWEETENER_MAX, getPact, type PactKind } from '../../data/pacts'
import { checkInvariants } from '../invariants'
import { forecastPact, forecastQuarter } from '../forecast'
import { raidTarget } from '../campaigns'
import { activePact, barredBy, cartelFine, codeshareDemandBp, contestedPairs, pactQuote, pactYieldBp, resolvePacts, rivalProposals, shiftStanding, slotSale, standingOf } from '../pacts'
import type { GameEvent, GameState } from '../types'

// A field where the first rival flies the player's own first route, plus
// enough of the same cities to share.
function field(rules = 9): GameState {
  const state = newGame('jet_age', 'pacts', undefined, undefined, rules)
  const me = state.airlines[0]!, rival = state.airlines[1]!
  me.cash = rival.cash = 900_000
  const routes = (pairs: [string, string][], from = 100) => pairs.map(([a, b], i) => ({
    id: from + i, from: a < b ? a : b, to: a < b ? b : a, fareLevel: 0, serviceLevel: 2, frequency: 7, lastPax: 0, lastCapacity: 0, lastLoadFactorBp: 0, lastRevenue: 0, lastCost: 0, lastTransferPax: 0, history: [],
  }))
  me.routes = routes([['JFK', 'ORD'], ['JFK', 'MIA'], ['ATL', 'JFK']])
  rival.routes = routes([['JFK', 'ORD'], ['MIA', 'ORD']])
  for (const a of [me, rival]) {
    a.slots = { ...a.slots, JFK: 8, ORD: 8, MIA: 8, ATL: 4, BOS: 4 }
    a.fleet = a.routes.map((r, i) => ({ ...a.fleet[0]!, id: 200 + i, routeId: r.id }))
    a.fleet.push({ ...a.fleet[0]!, id: 300, routeId: null })
    a.nextId = 400
  }
  return state
}
const propose = (state: GameState, pact: PactKind, rival = 1) => applyCommand(state, { type: 'propose_pact', rival, pact })
const warm = (state: GameState, to: number): GameState => { shiftStanding(state.airlines[1]!, 0, to - standingOf(state.airlines[1]!, 0)); return state }

describe('agreements with rivals (rules 9)', () => {
  it('says what it wants, and money covers only a small shortfall', () => {
    const needs = pactQuote(field(), 0, 1, 'codeshare').needs
    expect(pactQuote(warm(field(), needs), 0, 1, 'codeshare')).toMatchObject({ ok: true, priceK: 0 })
    const near = pactQuote(warm(field(), needs - 5), 0, 1, 'codeshare')
    expect(near.ok).toBe(true)
    expect(near.priceK).toBeGreaterThan(0)
    const far = warm(field(), needs - SWEETENER_MAX - 1)
    expect(pactQuote(far, 0, 1, 'codeshare').ok).toBe(false)
    expect(propose(far, 'codeshare').events[0]).toMatchObject({ type: 'command_rejected', reason: expect.stringContaining('before money can help') as string })
    // What it asked for is what it takes, and the money goes to the rival.
    const before = warm(field(), needs - 5), after = propose(before, 'codeshare')
    expect(after.events).toEqual([{ type: 'pact_signed', airline: 0, rival: 1, pact: 'codeshare', untilTurn: getPact('codeshare').quarters, priceK: near.priceK }])
    expect(after.state.airlines[0]!.cash).toBe(before.airlines[0]!.cash - near.priceK)
    expect(after.state.airlines[1]!.cash).toBe(before.airlines[1]!.cash + near.priceK)
  })

  it('refuses what makes no sense', () => {
    const state = warm(field(), 80)
    expect(propose(state, 'truce', 0).events[0]).toMatchObject({ reason: 'no such partner' })
    expect(propose(state, 'truce', 42).events[0]).toMatchObject({ reason: 'no such partner' })
    expect(propose(state, 'marriage' as PactKind).events[0]).toMatchObject({ reason: 'unknown agreement' })
    expect(propose(state, 'fares', 2).events[0]).toMatchObject({ type: 'command_rejected' })
    expect(applyCommand(state, { type: 'end_pact', rival: 1, pact: 'truce' }).events[0]).toMatchObject({ reason: 'no such agreement' })
    const signed = propose(state, 'codeshare').state
    expect(propose(signed, 'codeshare').events[0]).toMatchObject({ reason: 'already agreed' })
    expect(propose(signed, 'truce').events[0]).toMatchObject({ reason: 'your codeshare already keeps the peace' })
    expect(propose(warm(field(8), 80), 'truce').events[0]).toMatchObject({ reason: 'agreements require rules 9' })
  })

  it('a truce keeps both sides off new ground, calls off raids, and gives way to a codeshare', () => {
    const state = warm(field(), 80)
    state.airlines[1]!.campaign = { kind: 'raid', city: 'JFK', fromTurn: 0, untilTurn: 9, pair: 'ATL-JFK', target: 0 }
    const { state: at } = propose(state, 'truce')
    expect(at.airlines[1]!.campaign).toBeUndefined()
    const open = (seat: number, a: string, b: string) => ({ type: 'open_route' as const, from: a, to: b, aircraftId: at.airlines[seat]!.fleet.find((f) => f.routeId === null)!.id, frequency: 3 })
    expect(applyCommand(at, open(0, 'MIA', 'ORD')).events[0]).toMatchObject({ type: 'command_rejected', reason: expect.stringContaining('keeps you off') as string })
    expect(barredBy(at, 1, 'ATL', 'JFK')?.id).toBe(0)
    expect(barredBy(at, 1, 'BOS', 'JFK')).toBeNull()
    expect(raidTarget(at, 1)?.target).not.toBe(0)
    expect(applyCommand(at, open(0, 'BOS', 'JFK')).events[0]).toMatchObject({ type: 'route_opened' })
    const both = propose(at, 'codeshare').state
    expect(both.world.pacts!.map((p) => p.kind)).toEqual(['codeshare'])
    const broken = applyCommand(both, { type: 'end_pact', rival: 1, pact: 'codeshare' })
    expect(broken.events[0]).toMatchObject({ type: 'pact_ended', how: 'broken' })
    expect(standingOf(broken.state.airlines[1]!, 0)).toBe(80 - STANDING_BREAK)
    expect(barredBy(broken.state, 0, 'MIA', 'ORD')).toBeNull()
  })

  it('a codeshare draws travellers through the cities both serve, for both', () => {
    const state = warm(field(), 80)
    for (const r of state.airlines[0]!.routes) r.fareLevel = 2 // seats to spare
    const at = propose(state, 'codeshare').state
    expect(codeshareDemandBp(at, [0], 'ATL', 'JFK')).toBe(10000 + CODESHARE_DEMAND_BP)
    expect(codeshareDemandBp(at, [1], 'MIA', 'ORD')).toBe(10000 + CODESHARE_DEMAND_BP)
    expect(codeshareDemandBp(at, [2], 'ATL', 'JFK')).toBe(10000)
    expect(codeshareDemandBp(at, [0], 'ATL', 'BOS')).toBe(10000)
    expect(forecastPact(state, 0, 1, 'codeshare')).toBe(forecastQuarter(at, 0).profit)
    expect(forecastQuarter(at, 0).routes.reduce((n, r) => n + r.lastPax, 0)).toBeGreaterThan(forecastQuarter(state, 0).routes.reduce((n, r) => n + r.lastPax, 0))
  })

  it('an understanding on fares pays on the shared pairs until somebody notices', () => {
    const state = warm(field(), 80)
    const at = propose(state, 'fares').state
    expect(pactYieldBp(at, 0, 'JFK', 'ORD')).toBe(10000 + FARES_YIELD_BP)
    expect(pactYieldBp(at, 1, 'JFK', 'ORD')).toBe(10000 + FARES_YIELD_BP)
    expect(pactYieldBp(at, 0, 'JFK', 'MIA')).toBe(10000)
    const route = (s: GameState, pair: string) => forecastQuarter(s, 0).routes.find((r) => pairKey(r.from, r.to) === pair)!.lastRevenue
    expect(route(at, 'JFK-ORD')).toBeGreaterThan(route(state, 'JFK-ORD'))
    expect(route(at, 'JFK-MIA')).toBe(route(state, 'JFK-MIA'))
    // Walk the seeds until investigators read the fares; the fine is the quoted one.
    let caught = 0
    for (let i = 0; i < 200; i++) {
      const s = structuredClone(at), events: GameEvent[] = []
      s.seed = `cartel-${i}`
      for (const a of [s.airlines[0]!, s.airlines[1]!]) for (const r of a.routes) r.lastRevenue = 10_000
      const quoted = cartelFine(s, 0, 1), cash = s.airlines[0]!.cash
      resolvePacts(s, events, false)
      const fined = events.find((e) => e.type === 'cartel_fined')
      if (!fined) { expect(s.airlines[0]!.cash).toBe(cash); continue }
      caught++
      expect(quoted).toBe(4500)
      expect(s.airlines[0]!.cash).toBe(cash - quoted)
      expect(events).toContainEqual({ type: 'pact_ended', airline: 0, rival: 1, pact: 'fares', how: 'caught' })
      expect(s.world.pacts).toEqual([])
    }
    expect(caught).toBeGreaterThan(10)
    expect(caught).toBeLessThan(45)
  })

  it('standing falls with every shared market, settles, and mends in peace', () => {
    const drift = (state: GameState, quarters: number) => { for (let i = 0; i < quarters; i++) { resolvePacts(state, [], false); checkInvariants(state) } return standingOf(state.airlines[1]!, 0) }
    const rivals = field()
    expect(contestedPairs(rivals.airlines[0]!, rivals.airlines[1]!)).toEqual(['JFK-ORD'])
    expect(drift(rivals, 3)).toBe(-6)
    expect(drift(rivals, 40)).toBe(-12)
    expect(drift(applyCommand(rivals, { type: 'close_route', routeId: 100 }).state, 40)).toBe(20)
    // Arriving on their pair costs at once.
    const state = warm(field(), 10)
    const open = applyCommand(state, { type: 'open_route', from: 'MIA', to: 'ORD', aircraftId: 300, frequency: 3 }).state
    expect(standingOf(open.airlines[1]!, 0)).toBe(10 - STANDING_INVADE)
  })

  it('an agreement runs exactly as long as it says', () => {
    let state = newGame('jet_age', 'term')
    const events: GameEvent[] = []
    const me = state.airlines[0]!, rival = state.airlines[1]!
    state = applyCommand(state, { type: 'open_route', from: me.hq, to: 'ORD', aircraftId: me.fleet[0]!.id, frequency: 5 }).state
    state = endQuarter(state).state
    state.airlines[0]!.cash = 500_000
    shiftStanding(state.airlines[rival.id]!, 0, 60)
    const signed = applyCommand(state, { type: 'propose_pact', rival: rival.id, pact: 'truce' })
    expect(signed.events[0]).toMatchObject({ type: 'pact_signed', untilTurn: 1 + getPact('truce').quarters })
    state = signed.state
    let covered = 0
    while (activePact(state, 0, rival.id)) { const r = endQuarter(state); state = r.state; events.push(...r.events); covered++ }
    expect(covered).toBe(getPact('truce').quarters)
    expect(events).toContainEqual({ type: 'pact_ended', airline: 0, rival: rival.id, pact: 'truce', how: 'expired' })
  })

  it('sells spare slots it holds, never its home, and not to an enemy', () => {
    const state = warm(field(), 5), seller = state.airlines[1]!
    expect(slotSale(state, 0, 1, seller.hq).ok).toBe(false)
    const sale = slotSale(state, 0, 1, 'BOS')
    expect(sale).toMatchObject({ ok: true, slots: 2 })
    const after = applyCommand(state, { type: 'buy_slots', rival: 1, city: 'BOS' })
    expect(after.events[0]).toEqual({ type: 'slots_bought', airline: 0, rival: 1, city: 'BOS', slots: 2, priceK: sale.priceK })
    expect([after.state.airlines[0]!.slots.BOS, after.state.airlines[1]!.slots.BOS]).toEqual([6, 2])
    expect(standingOf(after.state.airlines[1]!, 0)).toBeGreaterThan(5)
    expect(slotSale(warm(field(), -1), 0, 1, 'BOS').ok).toBe(false)
  })

  it('a rival that wants something asks, and remembers the answer', () => {
    const state = warm(field(), 60), events: GameEvent[] = []
    state.turn = 6
    state.world.offers = []
    state.airlines = state.airlines.slice(0, 2)
    rivalProposals(state, events)
    const offer = state.world.offers[0]!
    expect(offer).toMatchObject({ kind: 'pact', rival: 1, pact: 'fares', costK: 0, airline: 0 })
    expect(events).toHaveLength(1)
    const yes = applyCommand(state, { type: 'accept_offer', offerId: offer.id })
    expect(yes.events.map((e) => e.type)).toEqual(['offer_accepted', 'pact_signed'])
    expect(yes.state.airlines[0]!.deals ?? []).toEqual([])
    expect(standingOf(yes.state.airlines[1]!, 0)).toBeGreaterThan(60)
    const no = applyCommand(state, { type: 'decline_offer', offerId: offer.id })
    expect(standingOf(no.state.airlines[1]!, 0)).toBeLessThan(60)
  })
})
