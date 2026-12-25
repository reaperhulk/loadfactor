// Property-based chaos (PLAN.md §5.4): random command sequences — valid or
// garbage — must never throw, and every invariant must hold after every step.

import { LANDMARKS } from '../../data/landmarks'
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { hashState } from '../../harness/hash'
import { CITY_IDS } from '../../data/cities'
import { AIRCRAFT } from '../../data/aircraft'
import { botCommands } from '../../harness/bots'
import { charterBoard } from '../charters'
import { candidatesFor } from '../executives'
import { applyCommand, newGame, type Command, type GameState } from '../index'
import { checkInvariants } from '../invariants'

const cityArb = fc.oneof(
  fc.constantFrom(...CITY_IDS),
  fc.constantFrom('XXX', 'JFK', ''), // sprinkle garbage and duplicates
)
const idArb = fc.integer({ min: -2, max: 30 })
const moneyArb = fc.integer({ min: -5000, max: 40000 })

const commandArb: fc.Arbitrary<Command> = fc.oneof(
  fc.record({
    type: fc.constant('open_route' as const),
    from: cityArb,
    to: cityArb,
    aircraftId: idArb,
    frequency: fc.integer({ min: -3, max: 60 }),
  }),
  fc.record({
    type: fc.constant('open_route' as const),
    from: cityArb,
    to: cityArb,
    aircraftId: idArb,
    frequency: fc.integer({ min: -3, max: 60 }),
    fareLevel: fc.integer({ min: -4, max: 4 }),
    serviceLevel: fc.integer({ min: 0, max: 5 }),
  }),
  fc.record({
    type: fc.constant('set_frequency' as const),
    routeId: idArb,
    frequency: fc.integer({ min: -3, max: 60 }),
  }),
  fc.record({ type: fc.constant('close_route' as const), routeId: idArb }),
  fc.record({ type: fc.constant('set_fare' as const), routeId: idArb, fareLevel: fc.integer({ min: -4, max: 4 }) }),
  fc.record({
    type: fc.constant('set_service' as const),
    routeId: idArb,
    serviceLevel: fc.integer({ min: 0, max: 5 }),
  }),
  fc.record({
    type: fc.constant('assign_aircraft' as const),
    aircraftId: idArb,
    routeId: fc.oneof(idArb, fc.constant(null)),
  }),
  fc.record({
    type: fc.constant('order_aircraft' as const),
    aircraftType: fc.constantFrom(...AIRCRAFT.map((a) => a.id), 'bogus'),
  }),
  fc.record({
    type: fc.constant('lease_aircraft' as const),
    aircraftType: fc.constantFrom(...AIRCRAFT.map((a) => a.id), 'bogus'),
  }),
  fc.record({ type: fc.constant('cancel_order' as const), orderId: idArb }),
  fc.record({ type: fc.constant('withdraw_order' as const), orderId: idArb }),
  fc.record({ type: fc.constant('buy_used' as const), offerId: fc.integer({ min: -5, max: 500 }) }),
  fc.record({ type: fc.constant('hedge_fuel' as const), quarters: fc.integer({ min: -2, max: 12 }) }),
  fc.record({ type: fc.constant('hedge_fuel' as const), quarters: fc.integer({ min: -2, max: 12 }), coverBp: fc.constantFrom(0, 5000, 7300, 10000, 20000) }),
  fc.record({
    type: fc.constant('refit_cabin' as const),
    aircraftId: idArb,
    cabin: fc.integer({ min: -1, max: 5 }),
  }),
  fc.record({ type: fc.constant('sell_aircraft' as const), aircraftId: idArb }),
  fc.record({ type: fc.constant('request_slots' as const), city: cityArb }),
  fc.record({ type: fc.constant('cancel_slot_request' as const), city: cityArb }),
  fc.record({ type: fc.constant('fund_terminal' as const), city: cityArb }),
  fc.record({ type: fc.constant('found_base' as const), city: fc.constantFrom('LHR', 'LAX', 'HND', 'ZZZ') }),
  fc.record({ type: fc.constant('start_project' as const), project: fc.constantFrom('engineering', 'academy', 'terminal', 'cargo', 'reservations', 'club', 'moonbase' as never) }),
  fc.record({ type: fc.constant('propose_pact' as const), rival: fc.integer({ min: -1, max: 5 }), pact: fc.constantFrom('truce', 'codeshare', 'fares', 'marriage' as never) }),
  fc.record({ type: fc.constant('end_pact' as const), rival: fc.integer({ min: -1, max: 5 }), pact: fc.constantFrom('truce', 'codeshare', 'fares') }),
  fc.record({ type: fc.constant('buy_slots' as const), rival: fc.integer({ min: -1, max: 5 }), city: cityArb }),
  fc.record({
    type: fc.constant('release_slots' as const),
    city: cityArb,
    count: fc.integer({ min: -2, max: 4 }),
  }),
  fc.record({ type: fc.constant('take_loan' as const), amount: moneyArb }),
  fc.record({ type: fc.constant('repay_loan' as const), loanId: idArb, amount: moneyArb }),
  // The largest state surgery in the engine: route/fleet/loan/slot transfer
  // with id remapping. It belongs under random fire more than anything else.
  fc.record({ type: fc.constant('acquire_rival' as const), target: fc.integer({ min: -1, max: 6 }) }),
  fc.record({ type: fc.constant('buy_airport' as const), city: cityArb }),
  fc.record({ type: fc.constant('sell_airport' as const), city: cityArb }),
  fc.record({ type: fc.constant('take_charter' as const), job: fc.constantFrom('0-0', '1-1', '', 'x'), aircraftId: idArb }),
  fc.record({ type: fc.constant('answer_dilemma' as const), option: fc.integer({ min: -1, max: 3 }) }),
  fc.record({ type: fc.constant('hire_exec' as const), candidate: fc.constantFrom('0-0', '0-1', '1-2', '', 'x') }),
  fc.record({ type: fc.constant('dismiss_exec' as const), exec: fc.constantFrom('0-0', '0-1', '1-2', 'x') }),
  fc.record({ type: fc.constant('answer_bid' as const), exec: fc.constantFrom('0-0', '0-1', 'x'), answer: fc.constantFrom('match', 'release', 'shrug' as never) }),
  fc.record({ type: fc.constant('give_landmark' as const), landmark: fc.constantFrom('garden', 'opera', 'tower', 'pyramid' as never), city: cityArb }),
  fc.record({ type: fc.constant('place_bid' as const), amountK: moneyArb }),
  fc.record({ type: fc.constantFrom('accept_offer' as const, 'decline_offer' as const), offerId: idArb }),
  fc.record({ type: fc.constant('set_marketing' as const), level: fc.integer({ min: -1, max: 5 }) }),
  fc.constant({ type: 'end_quarter' } as Command),
)

// The same fire aimed at a career in full swing, with ids that exist: a random
// walk from the opening never meets an auction, a job offer or a charter.
type Aim = (state: GameState, n: number) => Command
const at = <T,>(list: readonly T[], n: number): T | undefined => list[n % Math.max(1, list.length)]
const AIMED: readonly Aim[] = [
  (s, n) => ({ type: 'give_landmark', landmark: LANDMARKS[n % LANDMARKS.length]!.id, city: at(s.airlines[0]!.routes, n >> 3)?.to ?? 'JFK' }),
  (s, n) => ({ type: 'place_bid', amountK: s.auction ? [s.auction.reserveK, s.airlines[0]!.cash, s.auction.reserveK * 3, 0, s.airlines[0]!.cash + 1][n % 5]! : n }),
  (s, n) => ({ type: 'answer_bid', exec: at((s.airlines[0]!.team ?? []).filter((e) => e.bid), n)?.id ?? 'x', answer: n % 2 ? 'match' : 'release' }),
  (s, n) => ({ type: 'hire_exec', candidate: at(candidatesFor(s), n)?.id ?? 'x' }),
  (s, n) => ({ type: 'dismiss_exec', exec: at(s.airlines[0]!.team ?? [], n)?.id ?? 'x' }),
  (_s, n) => ({ type: 'answer_dilemma', option: n % 3 }),
  (s, n) => ({ type: 'assign_aircraft', aircraftId: at(s.airlines[0]!.fleet, n)?.id ?? -1, routeId: null }),
  (s, n) => ({ type: 'take_charter', job: at(charterBoard(s, s.airlines[0]!), n)?.id ?? 'x', aircraftId: (at(s.airlines[0]!.fleet.filter((a) => a.routeId === null), n) ?? s.airlines[0]!.fleet[0])?.id ?? -1 }),
  (s, n) => ({ type: 'buy_airport', city: at(s.airlines[0]!.routes, n)?.to ?? 'JFK' }),
  (s, n) => ({ type: 'sell_airport', city: at(s.airlines[0]!.stakes ?? [], n)?.city ?? 'JFK' }),
  (s, n) => ({ type: 'sell_aircraft', aircraftId: at(s.airlines[0]!.fleet, n)?.id ?? -1 }),
  (s, n) => ({ type: 'close_route', routeId: at(s.airlines[0]!.routes, n)?.id ?? -1 }),
  (s, n) => ({ type: 'accept_offer', offerId: at(s.world.offers, n)?.id ?? n }),
  (_s, n) => ({ type: 'acquire_rival', target: 1 + (n % 4) }),
  (_s, n) => ({ type: 'propose_pact', rival: 1 + (n % 4), pact: (['truce', 'codeshare', 'fares'] as const)[n % 3]! }),
  (_s, n) => ({ type: 'take_loan', amount: n * 500 }),
  () => ({ type: 'fly_on' }),
  () => ({ type: 'end_quarter' }),
  () => ({ type: 'end_quarter' }),
]
function midCareer(scenario: string, turns: number): GameState {
  let state = newGame(scenario, 'full-swing')
  while (state.turn < turns && state.phase === 'planning') {
    for (const c of [...botCommands(state, 'greedy'), { type: 'end_quarter' } as const]) state = applyCommand(state, c).state
  }
  return state
}

describe('a career in full swing under fire', () => {
  for (const [scenario, turns] of [['jet_age', 17], ['open_skies', 34], ['lcc_wars', 57]] as const) it(`${scenario}, from turn ${turns}`, () => {
    const start = midCareer(scenario, turns)
    fc.assert(fc.property(fc.array(fc.tuple(fc.nat(AIMED.length - 1), fc.nat(60)), { minLength: 5, maxLength: 60 }), (shots) => {
      let state = start
      for (const [which, n] of shots) {
        const before = state, { state: next, events } = applyCommand(state, AIMED[which]!(state, n))
        if (events.some((e) => e.type === 'command_rejected')) expect(hashState(next)).toBe(hashState(before))
        state = next
        checkInvariants(state)
      }
      expect(hashState(JSON.parse(JSON.stringify(state)))).toBe(hashState(state))
    }), { numRuns: Number(process.env.CHAOS_RUNS ?? 25) })
  })
})

describe('engine under random command fire', () => {
  it('never throws, never breaks invariants, stays JSON-stable', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 8 }),
        // Chaos must not be a jet_age-only guarantee — the modern eras have
        // different starter fleets, rivals, and event decks.
        fc.constantFrom('jet_age', 'lcc_wars'),
        fc.array(commandArb, { minLength: 1, maxLength: 80 }),
        (seed, scenario, commands) => {
          let state = newGame(scenario, seed)
          for (const command of commands) {
            state = applyCommand(state, command).state
            checkInvariants(state)
          }
          // Round-trip stability at wherever we ended up.
          expect(hashState(JSON.parse(JSON.stringify(state)))).toBe(hashState(state))
        },
      ),
      { numRuns: 60 },
    )
  })

  it('rejected commands leave the state untouched', () => {
    fc.assert(
      fc.property(commandArb, (command) => {
        const state = newGame('jet_age', 'reject-seed')
        const before = hashState(state)
        const result = applyCommand(state, command)
        if (result.events.some((e) => e.type === 'command_rejected')) {
          expect(hashState(result.state)).toBe(before)
        }
      }),
      { numRuns: 200 },
    )
  })
})
