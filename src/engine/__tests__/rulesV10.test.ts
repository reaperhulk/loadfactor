import { describe, expect, it } from 'vitest'
import { applyCommand, endQuarter, newGame } from '..'
import { AIRCRAFT, catalogFor, typesOnSale } from '../../data/aircraft'
import { LAUNCH_DISCOUNT_BP, LAUNCH_SLIP_QUARTERS, LAUNCH_SLIP_REFUND_BP, ORDERS_PER_QUARTER_V6, RESALE_INITIAL_BP } from '../../data/constants'
import { SCENARIOS } from '../../data/scenarios'
import { checkInvariants } from '../invariants'
import { launchSlips } from '../offers'
import { canWithdrawOrder, orderRefund } from '../orders'
import { yearOf } from '../queries'
import type { GameEvent, GameState } from '../types'

// The start of 1961 in the Jet Age: the 707 enters service in 1962.
function eve(slips: boolean, rules = 10): { state: GameState; events: GameEvent[] } {
  let seed = 0
  while (launchSlips({ seed: `launch-${seed}` }, 0, 'b707') !== slips) seed++
  let state = newGame('jet_age', `launch-${seed}`, undefined, undefined, rules)
  let events: GameEvent[] = []
  for (let q = 0; q < 4; q++) {
    state.airlines[0]!.cash = 90_000
    ;({ state, events } = endQuarter(state))
  }
  return { state, events }
}
const ask = (state: GameState) => state.world.offers.find((o) => o.kind === 'launch_customer')
const sign = (state: GameState) => applyCommand(state, { type: 'accept_offer', offerId: ask(state)!.id })
const fly = (state: GameState, quarters: number) => {
  const all: GameEvent[] = []
  for (let q = 0; q < quarters; q++) { const r = endQuarter(state); state = r.state; all.push(...r.events) }
  return { state, events: all }
}
const mine = (state: GameState) => state.airlines[0]!.fleet.filter((a) => a.type === 'b707').length

describe('the catalog keeps up (rules 10)', () => {
  it('leaves earlier careers with the list they started with', () => {
    expect(catalogFor(9)).toHaveLength(15)
    expect(catalogFor(undefined)).toEqual(catalogFor(9))
    expect(catalogFor(9).every((t) => t.since === undefined)).toBe(true)
    expect(typesOnSale(2012, 9).map((t) => t.id)).toContain('b747_200')
    const old = newGame('lcc_wars', 'old', undefined, undefined, 9)
    old.airlines[0]!.cash = 500_000
    const r = applyCommand(old, { type: 'order_aircraft', aircraftType: 'e190' })
    expect(r.events[0]).toMatchObject({ type: 'command_rejected' })
  })

  it('gives every era something new to buy, and retires what it replaces', () => {
    for (const s of SCENARIOS) {
      const arrivals = AIRCRAFT.filter((t) => t.availableFrom > s.startYear && t.availableFrom < s.startYear + s.quarters / 4 - 1)
      expect(arrivals.length, s.id).toBeGreaterThanOrEqual(3)
    }
    const modern = typesOnSale(2012, 10).map((t) => t.id)
    expect(modern).toEqual(expect.arrayContaining(['b787', 'a380', 'e190']))
    expect(modern).not.toContain('b747_200')
    // Something small, something middling and something for the ocean, always.
    for (let year = 1960; year <= 2020; year++) {
      const list = typesOnSale(year, 10)
      expect(Math.min(...list.map((t) => t.seats)), String(year)).toBeLessThanOrEqual(165)
      if (year >= 1962) expect(Math.max(...list.map((t) => t.rangeKm)), String(year)).toBeGreaterThanOrEqual(7000)
    }
  })

  it('introduces one new type a year at most, so each gets its moment', () => {
    const years = AIRCRAFT.map((t) => t.availableFrom)
    expect(new Set(years).size).toBe(years.length)
  })
})

describe('launch customers (rules 10)', () => {
  it('asks a year ahead, once, and only under the new rules', () => {
    const { state, events } = eve(false)
    expect(yearOf(state)).toBe(1961)
    expect(ask(state)).toMatchObject({ aircraftType: 'b707', benefitFromTurn: state.turn + 4 })
    expect(events.filter((e) => e.type === 'offer_made' && e.kind === 'launch_customer')).toHaveLength(1)
    expect(ask(eve(false, 9).state)).toBeUndefined()
  })

  it('does not ask an airline that could not pay, or an era about to end', () => {
    const poor = eve(false).state
    poor.world.offers = []
    for (const [turn, cash] of [[4, 5_000], [76, 900_000]] as const) {
      const s = structuredClone(poor)
      s.turn = turn - 1
      s.airlines[0]!.cash = cash
      expect(endQuarter(s).events.some((e) => e.type === 'offer_made' && e.kind === 'launch_customer')).toBe(false)
    }
  })

  it('delivers on the day the type goes on sale when the programme holds', () => {
    const { state } = eve(false), offer = ask(state)!
    const signed = sign(state).state
    expect(state.airlines[0]!.cash - signed.airlines[0]!.cash).toBe(offer.costK)
    expect(mine(fly(signed, 3).state)).toBe(0)
    const { state: day } = fly(signed, 4)
    expect(mine(day)).toBe(offer.count)
    expect(yearOf(day)).toBe(1962)
    checkInvariants(day)
  })

  it('still arrives on time when signed a quarter later', () => {
    const { state } = eve(false), later = fly(state, 1).state
    expect(mine(fly(sign(later).state, 3).state)).toBe(ask(state)!.count)
  })

  it('slips once, says so, and pays for the wait', () => {
    const { state } = eve(true), offer = ask(state)!, paid = Math.floor(offer.costK / offer.count!)
    const { state: due, events } = fly(sign(state).state, 4)
    expect(mine(due)).toBe(0)
    const slips = events.filter((e) => e.type === 'launch_slipped')
    expect(slips).toHaveLength(offer.count!)
    expect(slips[0]).toMatchObject({ quarters: LAUNCH_SLIP_QUARTERS, refundK: Math.floor((paid * LAUNCH_SLIP_REFUND_BP) / 10000) })
    expect(mine(fly(due, LAUNCH_SLIP_QUARTERS).state)).toBe(offer.count)
  })

  it('cannot be cancelled for more than was paid, or sold on arrival for a profit', () => {
    const order = sign(eve(false).state).state.airlines[0]!.orders.find((o) => o.launch)!
    for (let q = order.quartersLeft; q > 0; q--) {
      expect(canWithdrawOrder({ ...order, quartersLeft: q })).toBe(false)
      expect(orderRefund({ ...order, quartersLeft: q })).toBeLessThan(order.paidK!)
    }
    expect(10000 - LAUNCH_DISCOUNT_BP).toBeGreaterThan(RESALE_INITIAL_BP)
  })

  it('leaves the quarterly order line free', () => {
    let state = sign(eve(false).state).state
    state.airlines[0]!.cash = 500_000
    for (let i = 0; i < ORDERS_PER_QUARTER_V6; i++) {
      const r = applyCommand(state, { type: 'order_aircraft', aircraftType: 'caravelle' })
      expect(r.events[0]!.type).toBe('aircraft_ordered')
      state = r.state
    }
  })
})
