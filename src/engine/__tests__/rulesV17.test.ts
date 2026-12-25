import { expect, it } from 'vitest'
import { POACH_FEE_QUARTERS, POACH_REST_QUARTERS } from '../../data/executives'
import { applyCommand, endQuarter, newGame, type GameEvent, type GameState } from '..'
import { poachTeams, releaseFee } from '../executives'

// A mid-career airline with three good people, flown until somebody asks.
function wanted(rules = 17, seed = 'poach', tweak?: (s: GameState) => void): { state: GameState; events: GameEvent[] } {
  const state = newGame('jet_age', seed, undefined, undefined, rules), me = state.airlines[0]!
  me.cash = 500_000
  me.team = (['fuel', 'crews', 'office'] as const).map((role, i) => ({ id: `0-${i}`, role, skill: 2, payK: 100, sinceTurn: 0 }))
  for (const a of state.airlines.slice(1)) a.cash = 500_000
  tweak?.(state)
  const events: GameEvent[] = []
  for (let turn = 4; turn < 60 && !events.length; turn++) { state.turn = turn; poachTeams(state, turn, events, false) }
  return { state, events }
}

it('brings a rival to the door, and matching keeps the person at the new pay', () => {
  const { state, events } = wanted(), me = state.airlines[0]!, exec = me.team!.find((e) => e.bid)!
  expect(events).toMatchObject([{ type: 'exec_bid', airline: 0 }])
  expect(exec.bid!.payK).toBeGreaterThan(exec.payK)
  expect(exec.bid!.payK).toBeLessThanOrEqual(exec.payK * 2)
  const kept = applyCommand(state, { type: 'answer_bid', exec: exec.id, answer: 'match' })
  expect(kept.events).toMatchObject([{ type: 'exec_kept' }])
  expect(kept.state.airlines[0]!.team!.find((e) => e.id === exec.id)).toEqual({ id: exec.id, role: exec.role, skill: 2, payK: exec.bid!.payK, sinceTurn: 0 })
  // Answered once, and nobody asks again for a while.
  expect(applyCommand(kept.state, { type: 'answer_bid', exec: exec.id, answer: 'match' }).events[0]).toMatchObject({ type: 'command_rejected' })
  const later: GameEvent[] = []
  for (let t = state.turn + 1; t < state.turn + POACH_REST_QUARTERS; t++) poachTeams(kept.state, t, later, false)
  expect(later).toEqual([])
})

it('pays a fee and earns goodwill for a release, and the rival has the person', () => {
  const { state } = wanted(), me = state.airlines[0]!, exec = me.team!.find((e) => e.bid)!, rival = state.airlines[exec.bid!.rival]!
  const { state: after, events } = applyCommand(state, { type: 'answer_bid', exec: exec.id, answer: 'release' })
  const fee = releaseFee(exec)
  expect(fee).toBe(exec.payK * POACH_FEE_QUARTERS)
  expect(events).toMatchObject([{ type: 'exec_left', reason: 'poached', to: rival.id, cost: -fee }])
  expect(after.airlines[0]!.cash).toBe(me.cash + fee)
  expect(after.airlines[0]!.team).toHaveLength(2)
  expect(after.airlines[rival.id]!.cash).toBe(rival.cash - fee)
  expect(after.airlines[rival.id]!.team).toEqual([{ id: exec.id, role: exec.role, skill: 2, payK: exec.bid!.payK, sinceTurn: state.turn }])
  expect(after.airlines[rival.id]!.standing?.[0] ?? 0).toBeGreaterThan(rival.standing?.[0] ?? 0)
})

it('lets them go for nothing when nobody answers', () => {
  const { state } = wanted(), exec = state.airlines[0]!.team!.find((e) => e.bid)!, to = exec.bid!.rival
  const { state: after, events } = endQuarter(state)
  expect(events.filter((e) => e.type === 'exec_left')).toMatchObject([{ reason: 'poached', to, cost: 0 }])
  expect(after.airlines[0]!.team!.some((e) => e.id === exec.id)).toBe(false)
  expect(after.airlines[to]!.team!.some((e) => e.id === exec.id && !e.bid)).toBe(true)
})

it('leaves friends, beginners and careers under earlier rules alone', () => {
  expect(wanted(16).events).toEqual([])
  expect(wanted(17, 'poach', (s) => { for (const e of s.airlines[0]!.team!) e.skill = 1 }).events).toEqual([])
  const pacts = (s: GameState) => { s.world.pacts = s.airlines.slice(1).map((a) => ({ seat: 0, rival: a.id, kind: 'truce' as const, sinceTurn: 0, untilTurn: 99 })) as never }
  expect(wanted(17, 'poach', pacts).events).toEqual([])
  expect(wanted(17, 'poach', (s) => { for (const a of s.airlines.slice(1)) a.cash = 10 }).events).toEqual([])
})
