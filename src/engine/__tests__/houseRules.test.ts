import { expect, it } from 'vitest'
import { DOZEN_TAILS, HOUSE_RULE_IDS } from '../../data/houseRules'
import { distanceKm } from '../../data/cities'
import { botCommands } from '../../harness/bots'
import { applyCommand, endQuarter, newGame, runReplay, type Command, type GameState } from '..'
import { expansionOptions } from '../expansion'
import { tailsHeld } from '../houseRules'

const reason = (state: GameState, command: Command) => {
  const e = applyCommand(state, command).events[0]
  return e?.type === 'command_rejected' ? e.reason : null
}

it('keeps the promise: no loans and no leases on cash on the table', () => {
  const plain = newGame('jet_age', 'house'), cash = newGame('jet_age', 'house', { house: 'cash' })
  expect(reason(plain, { type: 'take_loan', amount: 1000 })).toBeNull()
  expect(reason(cash, { type: 'take_loan', amount: 1000 })).toContain('house rule')
  expect(reason(cash, { type: 'lease_aircraft', aircraftType: cash.airlines[0]!.fleet[0]!.type })).toContain('house rule')
  expect(reason(cash, { type: 'order_replacement', aircraftId: cash.airlines[0]!.fleet[0]!.id, aircraftType: cash.airlines[0]!.fleet[0]!.type, leased: true })).toContain('house rule')
})

it('counts orders towards a dozen tails, and still lets an old one be replaced', () => {
  let state = newGame('jet_age', 'house', { house: 'dozen' })
  const me = state.airlines[0]!, first = me.fleet[0]!
  me.cash = 10_000_000
  while (me.fleet.length < DOZEN_TAILS - 1) me.fleet.push({ ...first, id: me.nextId++, routeId: null })
  state = applyCommand(state, { type: 'order_aircraft', aircraftType: first.type }).state
  expect(tailsHeld(state.airlines[0]!)).toBe(DOZEN_TAILS)
  expect(reason(state, { type: 'order_aircraft', aircraftType: first.type })).toContain('twelve')
  const swapped = applyCommand(state, { type: 'order_replacement', aircraftId: first.id, aircraftType: first.type, leased: false })
  expect(swapped.events[0]!.type).not.toBe('command_rejected')
  expect(tailsHeld(swapped.state.airlines[0]!)).toBe(DOZEN_TAILS)
})

it('never offers or opens a route that breaks the promise', () => {
  for (const house of ['home', 'far', 'near'] as const) {
    let state = newGame('oil_crisis', 'house', { house })
    const log: Command[] = []
    const run = (c: Command) => { state = applyCommand(state, c).state; log.push(c) }
    for (let q = 0; q < 6; q++) {
      const me = state.airlines[0]!
      for (const o of expansionOptions(state, 0).options.slice(0, 1)) run(o.command)
      for (const c of botCommands(state, 'greedy')) run(c)
      for (const r of me.routes) {
        const km = distanceKm(r.from, r.to)
        expect(house === 'home' ? r.from === me.hq || r.to === me.hq : house === 'far' ? km >= 2000 : km <= 2500, `${house} ${r.from}-${r.to}`).toBe(true)
      }
      run({ type: 'end_quarter' })
    }
    expect(state.airlines[0]!.routes.length, house).toBeGreaterThan(0)
    expect(runReplay({ scenario: 'oil_crisis', seed: 'house', player: { house }, commands: log, rulesVersion: state.rulesVersion }).state).toEqual(state)
  }
})

it('binds only a solo player on a full career, and only where it can be kept', () => {
  for (const house of HOUSE_RULE_IDS) {
    expect(newGame('fuel_crunch', 'house', { house }).house).toBeUndefined()
    expect(newGame('oil_crisis', 'house', { house }, [1]).house).toBeUndefined()
    expect(newGame('oil_crisis', 'house', { house }).house).toBe(house)
  }
  expect(newGame('long_way_back', 'house', { house: 'near' }).house).toBeUndefined()
  expect(newGame('jet_age', 'house', { house: 'nonsense' as never }).house).toBeUndefined()
  // The rivals promised nothing: their first turns are the ordinary ones.
  const plain = endQuarter(newGame('oil_crisis', 'house')).state, kept = endQuarter(newGame('oil_crisis', 'house', { house: 'cash' })).state
  expect(kept.airlines.slice(1)).toEqual(plain.airlines.slice(1))
})
