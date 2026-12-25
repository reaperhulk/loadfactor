import { describe, expect, it } from 'vitest'
import { applyCommand, endQuarter, newGame } from '..'
import { AIRPORT_LOTS, AIRPORT_MAX_CITIES, STANDING_AIRPORT_LOT } from '../../data/airports'
import { botCommands } from '../../harness/bots'
import { airportBooks, airportIncome, lotPrice, lotResale, lotsHeld } from '../airports'
import { forecastQuarter } from '../forecast'
import { checkInvariants } from '../invariants'
import { standingOf } from '../pacts'
import { netWorth, stakeValue } from '../queries'
import { slotQueue } from '../slots'
import type { Command, GameState } from '../types'

function career(quarters: number, rules = 13): GameState {
  let state = newGame('jet_age', 'shares', undefined, undefined, rules)
  for (let q = 0; q < quarters; q++) {
    for (const command of botCommands(state, 'greedy')) state = applyCommand(state, command).state
    state = endQuarter(state).state
  }
  state.airlines[0]!.cash += 500_000
  return state
}
const run = (state: GameState, command: Command) => applyCommand(state, command)
const reason = (state: GameState, city: string) => { const e = run(state, { type: 'buy_airport', city }).events[0]!; return e.type === 'command_rejected' ? e.reason : null }
const buy = (state: GameState, city: string, times = 1) => { for (let i = 0; i < times; i++) state = run(state, { type: 'buy_airport', city }).state; return state }
const flown = (state: GameState) => [...new Set(state.airlines[0]!.routes.flatMap((r) => [r.from, r.to]))].sort()

describe('airport shares (rules 13)', () => {
  it('sells half of an airport, each tenth dearer, to airlines that fly there', () => {
    let state = career(8)
    const home = state.airlines[0]!.hq, before = netWorth(state.airlines[0]!), first = lotPrice(state, home)
    state = buy(state, home)
    expect(lotPrice(state, home)).toBeGreaterThan(first)
    expect(before - netWorth(state.airlines[0]!)).toBe(first - lotResale(state, home))
    state = buy(state, home, AIRPORT_LOTS - 1)
    expect(lotsHeld(state.airlines[0]!, home)).toBe(AIRPORT_LOTS)
    expect(reason(state, home)).toBe('the city keeps the other half')
    expect(reason(state, 'SYD')).toContain('flying there')
    expect(reason(career(8, 12), home)).toContain('rules 13')
    for (const city of flown(state).filter((c) => c !== home).slice(0, AIRPORT_MAX_CITIES - 1)) state = buy(state, city)
    const next = flown(state).find((c) => !lotsHeld(state.airlines[0]!, c))!
    expect(reason(state, next)).toContain(`${AIRPORT_MAX_CITIES} airports`)
    checkInvariants(state)
    checkInvariants(endQuarter(state).state)
  })

  it('pays its part of last quarter’s takings, exactly as forecast', () => {
    const state = buy(career(12), 'JFK', 3), me = state.airlines[0]!
    expect(airportIncome(state, me)).toBe(Math.floor((airportBooks(state, 'JFK').last * 3) / 10))
    const without = structuredClone(state)
    delete without.airlines[0]!.stakes
    expect(forecastQuarter(state, 0).profit - forecastQuarter(without, 0).profit).toBe(airportIncome(state, me))
    const after = endQuarter(state).state.airlines[0]!.history.at(-1)!
    expect(after.airportIncome).toBe(airportIncome(state, me))
    expect(Object.values(after.breakdown).reduce((a, b) => a + b, 0)).toBe(after.costs)
  })

  it('marks shares to the traffic, up and down', () => {
    let state = buy(career(12), 'JFK', 2)
    state = endQuarter(state).state
    const me = state.airlines[0]!
    expect(stakeValue(me)).toBe(2 * lotResale(state, 'JFK'))
    expect(me.history.at(-1)!.netWorth).toBe(netWorth(me))
    const busy = airportBooks(state, 'JFK').average
    // Everybody leaves: fewer passengers, smaller takings, cheaper shares.
    for (const airline of state.airlines) airline.routes = airline.routes.filter((r) => r.from !== 'JFK' && r.to !== 'JFK')
    for (const airline of state.airlines) for (const a of airline.fleet) if (!airline.routes.some((r) => r.id === a.routeId)) { a.routeId = null; delete a.secondaryRouteId }
    const quiet = endQuarter(state).state
    expect(airportBooks(quiet, 'JFK').average).toBeLessThan(busy)
    expect(stakeValue(quiet.airlines[0]!)).toBeLessThan(stakeValue(me))
  })

  it('never makes money by buying and selling on the spot', () => {
    let state = buy(career(8), 'JFK', 5)
    const start = 500_000
    state.airlines[0]!.cash = start
    const paid = state.airlines[0]!.stakes![0]!.paidK
    for (let i = 0; i < 5; i++) state = run(state, { type: 'sell_airport', city: 'JFK' }).state
    expect(state.airlines[0]!.stakes).toEqual([])
    expect(state.airlines[0]!.cash - start).toBeLessThan(paid)
    expect(run(state, { type: 'sell_airport', city: 'JFK' }).events[0]!.type).toBe('command_rejected')
  })

  it('puts whoever owns half the airport at the front of its line', () => {
    const state = career(8)
    const city = flown(state)[0]!
    state.airlines[1]!.slotRequests = [{ city, fee: 1, queuedTurn: 0 }]
    state.airlines[0]!.slotRequests = [{ city, fee: 1, queuedTurn: 5 }]
    expect(slotQueue(state, city)[0]!.airline).toBe(1)
    expect(slotQueue(buy(state, city, AIRPORT_LOTS - 1), city)[0]!.airline).toBe(1)
    expect(slotQueue(buy(state, city, AIRPORT_LOTS), city)[0]!.airline).toBe(0)
  })

  it('annoys a rival whose home it is', () => {
    const state = career(8), rival = state.airlines[1]!
    rival.hq = flown(state)[0]!
    const before = standingOf(rival, 0)
    expect(standingOf(buy(state, rival.hq, 2).airlines[1]!, 0)).toBe(before - 2 * STANDING_AIRPORT_LOT)
  })

  it('leaves careers that buy none flying exactly as under rules 12', () => {
    const [now, before] = [career(20), career(20, 12)].map((s) => { const next = { ...s, rulesVersion: 0, world: { ...s.world } }; delete next.world.airports; return next })
    expect(now).toEqual(before)
  })
})
