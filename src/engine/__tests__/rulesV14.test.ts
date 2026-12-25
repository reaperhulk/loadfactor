import { describe, expect, it } from 'vitest'
import { applyCommand, endQuarter, newGame } from '..'
import { typesOnSale } from '../../data/aircraft'
import { CHARTER_BOARD_QUARTERS, CHARTER_FROM_TURN, CHARTER_KINDS, CHARTER_MAX, CHARTER_POSTED } from '../../data/charters'
import { SCENARIOS } from '../../data/scenarios'
import { botCommands } from '../../harness/bots'
import { charterBoard, charterMisfit, chartersRunning, type CharterJob } from '../charters'
import { forecastQuarter } from '../forecast'
import { checkInvariants } from '../invariants'
import { operatingFleet, yearOf } from '../queries'
import type { Command, GameState, OwnedAircraft } from '../types'

function career(quarters: number, rules = 14): GameState {
  let state = newGame('jet_age', 'charter', undefined, undefined, rules)
  for (let q = 0; q < quarters; q++) {
    for (const command of botCommands(state, 'greedy')) state = applyCommand(state, command).state
    state = endQuarter(state).state
  }
  return state
}
// Park an aircraft made to measure for a job.
function withPlane(state: GameState, job: CharterJob): OwnedAircraft {
  const me = state.airlines[0]!, cabin = job.kind.cabin ?? 2
  const type = typesOnSale(yearOf(state), 14).find((t) => !charterMisfit(job, { id: 0, type: t.id, ageQuarters: 0, routeId: null, leased: false, cabin }))!
  const plane: OwnedAircraft = { ...structuredClone(me.fleet[0]!), id: me.nextId++, type: type.id, ageQuarters: 0, routeId: null, leased: false, cabin }
  delete plane.reserve
  delete plane.secondaryRouteId
  me.fleet.push(plane)
  return plane
}
const why = (state: GameState, command: Command) => { const e = applyCommand(state, command).events[0]!; return e.type === 'command_rejected' ? e.reason : null }

describe('charters (rules 14)', () => {
  it('posts three jobs somebody could fly, for half a year at a time, in every era', () => {
    for (const scenario of SCENARIOS) {
      const state = newGame(scenario.id, 'board', undefined, undefined, 14)
      const boards = new Set<string>()
      for (let turn = 0; turn < scenario.quarters; turn++) {
        const jobs = charterBoard({ ...state, turn }, state.airlines[0]!)
        if (turn < CHARTER_FROM_TURN) { expect(jobs).toEqual([]); continue }
        expect(jobs.length).toBeGreaterThan(0)
        expect(jobs.length).toBeLessThanOrEqual(CHARTER_POSTED)
        if (turn % CHARTER_BOARD_QUARTERS) expect(jobs).toEqual(charterBoard({ ...state, turn: turn - 1 }, state.airlines[0]!))
        const year = scenario.startYear + Math.floor((turn - (turn % CHARTER_BOARD_QUARTERS)) / 4)
        for (const job of jobs) {
          expect(job.from).not.toBe(job.to)
          expect(job.payK).toBeGreaterThan(0)
          expect(typesOnSale(year, 14).some((t) => !charterMisfit(job, { id: 0, type: t.id, ageQuarters: 0, routeId: null, leased: false, cabin: job.kind.cabin ?? 2 }))).toBe(true)
        }
        boards.add(jobs.map((j) => j.kind.id + j.to).join())
      }
      expect(boards.size).toBeGreaterThan(scenario.quarters / 4)
    }
    expect(charterBoard(career(4, 13), career(4, 13).airlines[0]!)).toEqual([])
  })

  it('pays by the quarter, exactly as forecast, and gives the aircraft back', () => {
    let state = career(6)
    const job = charterBoard(state, state.airlines[0]!).reduce((a, b) => (b.quarters > a.quarters ? b : a)), plane = withPlane(state, job)
    const command: Command = { type: 'take_charter', job: job.id, aircraftId: plane.id }
    const gain = forecastQuarter(state, 0, [command]).profit - forecastQuarter(state, 0).profit
    expect(gain).toBe(job.payK)
    state = applyCommand(state, command).state
    checkInvariants(state)
    expect(why(state, command)).toBe('that aircraft is out on charter')
    for (let q = 0; q < job.quarters; q++) {
      expect(state.airlines[0]!.fleet.find((a) => a.id === plane.id)!.charter).toBeDefined()
      const resolved = endQuarter(state)
      state = resolved.state
      checkInvariants(state)
      expect(state.airlines[0]!.history.at(-1)!.charterIncome).toBe(job.payK)
      expect(resolved.events.some((e) => e.type === 'charter_done')).toBe(q === job.quarters - 1)
    }
    const home = state.airlines[0]!.fleet.find((a) => a.id === plane.id)!
    expect([home.charter, home.reserve, home.routeId]).toEqual([undefined, undefined, null])
    expect(state.airlines[0]!.chartersFlown).toBe(1)
    expect(endQuarter(state).state.airlines[0]!.history.at(-1)!.charterIncome).toBeUndefined()
  })

  it('takes no other orders and covers for nobody while it is away', () => {
    let state = career(6)
    const job = charterBoard(state, state.airlines[0]!)[0]!, plane = withPlane(state, job)
    state = applyCommand(state, { type: 'take_charter', job: job.id, aircraftId: plane.id }).state
    const id = plane.id, route = state.airlines[0]!.routes[0]!.id
    for (const command of [
      { type: 'assign_aircraft', aircraftId: id, routeId: route }, { type: 'set_reserve', aircraftId: id, reserve: false }, { type: 'sell_aircraft', aircraftId: id },
      { type: 'refit_cabin', aircraftId: id, cabin: 1 }, { type: 'plan_maintenance', aircraftId: id }, { type: 'order_replacement', aircraftId: id, aircraftType: plane.type, leased: false },
    ] satisfies Command[]) expect(why(state, command)).toBe('that aircraft is out on charter')
    expect(operatingFleet(state.airlines[0]!, state.turn).some((a) => a.id === id)).toBe(false)
  })

  it('says no to the wrong aircraft, a job twice, and too many at once', () => {
    let state = career(6)
    const jobs = charterBoard(state, state.airlines[0]!), job = jobs[0]!, busy = state.airlines[0]!.fleet.find((a) => a.routeId !== null)!
    expect(why(state, { type: 'take_charter', job: job.id, aircraftId: busy.id })).toMatch(/route first/)
    expect(why(state, { type: 'take_charter', job: '99-0', aircraftId: busy.id })).toMatch(/no longer/)
    expect(why(state, { type: 'take_charter', job: job.id, aircraftId: 99999 })).toBe('no such aircraft')
    const small = withPlane(state, job)
    small.cabin = job.kind.cabin === 1 ? 3 : 1
    if (job.kind.cabin) expect(why(state, { type: 'take_charter', job: job.id, aircraftId: small.id })).toMatch(/cabin|seats/)
    for (const [i, j] of jobs.entries()) {
      const plane = withPlane(state, j), command: Command = { type: 'take_charter', job: j.id, aircraftId: plane.id }
      if (i >= CHARTER_MAX) { expect(why(state, command)).toMatch(/already/); continue }
      state = applyCommand(state, command).state
      expect(why(state, { type: 'take_charter', job: j.id, aircraftId: withPlane(state, j).id })).toBe('you already took that job')
    }
    expect(chartersRunning(state.airlines[0]!)).toHaveLength(CHARTER_MAX)
    expect(why(career(6, 13), { type: 'take_charter', job: job.id, aircraftId: 1 })).toContain('rules 14')
  })

  it('writes a brief for every kind, and sizes them inside the aircraft they imagine', () => {
    for (const kind of CHARTER_KINDS) {
      expect(kind.brief).toContain('{to}')
      expect(kind.sizeBp).toBeLessThanOrEqual(10000)
    }
    expect(new Set(CHARTER_KINDS.map((k) => k.id)).size).toBe(CHARTER_KINDS.length)
  })
})
