import { expect, it } from 'vitest'
import { ENCORE_MAX_QUARTERS, ENCORE_QUARTERS } from '../../data/constants'
import { ALL_SCENARIOS } from '../../data/scenarios'
import { botCommands } from '../../harness/bots'
import { applyCommand, applyCommandFor, endQuarter, newGame, runReplay, type Command, type GameEvent, type GameState } from '..'
import { careerQuarters, flyOnBlocked } from '../encore'

// A real career on a short mandate, with the log that made it.
function career(quarters: number) {
  let state = newGame('fuel_crunch', 'encore')
  const log: Command[] = [], last: { events: GameEvent[] } = { events: [] }
  const run = (command: Command) => { const r = applyCommand(state, command); state = r.state; last.events = r.events; log.push(command) }
  const fly = (n: number) => { for (let q = 0; q < n && state.phase === 'planning'; q++) { for (const c of botCommands(state, 'greedy')) run(c); run({ type: 'end_quarter' }) } }
  fly(quarters)
  return { get state() { return state }, log, last, run, fly }
}

it('flies on after the score, keeps the first verdict, and replays exactly', () => {
  const c = career(200), end = c.state.turn, verdict = c.state.phase
  expect(end).toBe(careerQuarters(c.state))
  expect(flyOnBlocked(c.state)).toBeNull()
  c.run({ type: 'fly_on' })
  expect(c.last.events).toEqual([{ type: 'flew_on', airline: 0, quarters: ENCORE_QUARTERS }])
  expect(c.state.phase).toBe('planning')
  expect(careerQuarters(c.state)).toBe(end + ENCORE_QUARTERS)
  c.fly(200)
  expect(c.state.turn).toBe(end + ENCORE_QUARTERS)
  expect(c.state.phase).toBe(verdict)
  // The era is scored once. The years after it only end.
  expect(c.last.events.some((e) => e.type === 'game_over')).toBe(false)
  expect(c.last.events.some((e) => e.type === 'encore_ended')).toBe(true)
  const replayed = runReplay({ scenario: 'fuel_crunch', seed: 'encore', commands: c.log, rulesVersion: c.state.rulesVersion })
  expect(replayed.state).toEqual(c.state)
}, 60_000)

it('refuses to fly on mid-career, broke, with company, or for ever', () => {
  const planning = newGame('fuel_crunch', 'encore')
  expect(applyCommand(planning, { type: 'fly_on' }).events[0]).toMatchObject({ type: 'command_rejected' })
  expect(endQuarter(planning).state.encore).toBeUndefined()
  const over: GameState = { ...planning, phase: 'lost', turn: careerQuarters(planning) }
  expect(flyOnBlocked(over)).toBeNull()
  expect(flyOnBlocked({ ...over, turn: over.turn - 3 })).toContain('money')
  expect(flyOnBlocked({ ...over, airlines: over.airlines.map((a, i) => (i ? a : { ...a, insolventQuarters: 2 })) })).toContain('money')
  expect(flyOnBlocked({ ...over, airlines: over.airlines.map((a) => ({ ...a, controller: 'player' as const })) })).toContain('solo')
  expect(applyCommandFor(over, 1, { type: 'fly_on' }).events[0]).toMatchObject({ type: 'command_rejected' })
  const long = { ...over, encore: { quarters: ENCORE_MAX_QUARTERS, result: 'lost' as const } }
  expect(flyOnBlocked({ ...long, turn: careerQuarters(long) })).toContain('lifetime')
})

it('offers at least five more years after every era', () => {
  for (const s of ALL_SCENARIOS) {
    const state = newGame(s.id, 'encore')
    expect(flyOnBlocked({ ...state, phase: 'won', turn: s.quarters }), s.id).toBeNull()
  }
})
