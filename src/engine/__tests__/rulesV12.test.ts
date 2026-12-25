import { describe, expect, it } from 'vitest'
import { applyCommand, endQuarter, newGame } from '..'
import { EXEC_CANDIDATES, EXEC_REVIEW_QUARTERS, EXEC_ROLES, EXEC_SEATS, EXEC_SEVERANCE_QUARTERS, EXEC_TERM_QUARTERS, type ExecRole, type ExecSkill } from '../../data/executives'
import { botCommands } from '../../harness/bots'
import { candidatesFor, execPay, hireBlocked, partnerEase } from '../executives'
import { forecastExec, forecastQuarter, forecastWithout } from '../forecast'
import { checkInvariants } from '../invariants'
import { pactQuote } from '../pacts'
import type { Executive, GameState } from '../types'

function career(quarters: number, rules = 12, seed = 'team'): GameState {
  let state = newGame('jet_age', seed, undefined, undefined, rules)
  for (let q = 0; q < quarters; q++) {
    for (const command of botCommands(state, 'greedy')) state = applyCommand(state, command).state
    state = endQuarter(state).state
  }
  return state
}
const staffed = (state: GameState, role: ExecRole, skill: ExecSkill = 3, sinceTurn = state.turn - 1): GameState => {
  const next = structuredClone(state)
  next.airlines[0]!.team = [{ id: 'x', role, skill, payK: 0, sinceTurn }]
  return next
}
const reason = (state: GameState, candidate: string) => { const e = applyCommand(state, { type: 'hire_exec', candidate }).events[0]!; return e.type === 'command_rejected' ? e.reason : null }

describe('the management team (rules 12)', () => {
  it('offers the same four people all year, for four different jobs, then new ones', () => {
    const state = newGame('jet_age', 'market')
    const people = candidatesFor(state)
    expect(people).toHaveLength(EXEC_CANDIDATES)
    expect(new Set(people.map((c) => c.role)).size).toBe(EXEC_CANDIDATES)
    expect(candidatesFor({ ...state, turn: 3 })).toEqual(people)
    expect(candidatesFor({ ...state, turn: 4 }).map((c) => c.id)).not.toEqual(people.map((c) => c.id))
    // Over many years every job and every level turns up.
    const all = Array.from({ length: 60 }, (_, y) => candidatesFor({ ...state, turn: y * 4 })).flat()
    expect(new Set(all.map((c) => c.role)).size).toBe(EXEC_ROLES.length)
    expect([1, 2, 3].map((s) => all.filter((c) => c.skill === s).length > 0)).toEqual([true, true, true])
  })

  it('fills three chairs, says why not, and keeps the pay agreed on the day', () => {
    let state = career(4)
    state.airlines[0]!.cash = 100_000
    const people = candidatesFor(state), pay = execPay(state, state.airlines[0]!, people[0]!.skill)
    for (const c of people.slice(0, EXEC_SEATS)) state = applyCommand(state, { type: 'hire_exec', candidate: c.id }).state
    expect(state.airlines[0]!.team!.map((e) => e.role)).toEqual(people.slice(0, 3).map((c) => c.role))
    expect(state.airlines[0]!.team![0]!.payK).toBe(pay)
    expect(reason(state, people[3]!.id)).toContain('seats are taken')
    expect(reason(state, people[0]!.id)).toBe('already on your team')
    expect(reason(state, '99-0')).toContain('no longer looking')
    expect(reason(career(4, 11), people[0]!.id)).toContain('rules 12')
    checkInvariants(state)
    const after = endQuarter(state).state
    expect(after.airlines[0]!.team![0]!.payK).toBe(pay)
    checkInvariants(after)
  })

  it('never seats two people for one job', () => {
    const state = career(4), first = candidatesFor(state)[0]!
    expect(hireBlocked(staffed(state, first.role), staffed(state, first.role).airlines[0]!, first.id)).toContain('you already have')
  })

  it('moves exactly the number each job is about', () => {
    const state = career(24), base = forecastQuarter(state, 0)
    const run = (role: ExecRole) => forecastQuarter(staffed(state, role), 0)
    expect(base.breakdown.fuel - run('fuel').breakdown.fuel).toBe(Math.floor(base.breakdown.fuel * 350 / 10000))
    expect(base.breakdown.salaries - run('crews').breakdown.salaries).toBe(Math.floor(base.breakdown.salaries * 1800 / 10000))
    expect(run('engineering').breakdown.maintenance).toBeLessThan(base.breakdown.maintenance)
    expect(run('airports').breakdown.fees).toBeLessThan(base.breakdown.fees)
    expect(run('office').breakdown.overhead).toBeLessThan(base.breakdown.overhead)
    expect(run('fares').revenue).toBeGreaterThan(base.revenue)
    expect(run('sales').revenue).toBeGreaterThan(base.revenue)
    for (const { id } of EXEC_ROLES) {
      const quarter = run(id)
      expect(Object.values(quarter.breakdown).reduce((a, b) => a + b, 0), id).toBe(quarter.costs)
    }
    const fresh = structuredClone(state)
    fresh.airlines[0]!.routes[0]!.history = []
    fresh.airlines[0]!.servedUntil = {}
    expect(forecastQuarter(staffed(fresh, 'launches'), 0).revenue).toBeGreaterThan(forecastQuarter(fresh, 0).revenue)
  })

  it('opens doors with rivals, but not on the first afternoon', () => {
    const state = career(8), needs = pactQuote(state, 0, 1, 'truce').needs
    expect(pactQuote(staffed(state, 'relations'), 0, 1, 'truce').needs).toBe(needs - 12)
    const today = staffed(state, 'relations', 3, state.turn)
    expect(partnerEase(today, today.airlines[0]!)).toBe(0)
  })

  it('reviews every three years, and says goodbye after ten', () => {
    let state = career(8)
    const hired = state.turn
    state = staffed(state, 'fuel', 1, hired)
    const seen: { turn: number; type: string; exec: Executive }[] = []
    while (state.turn < hired + EXEC_TERM_QUARTERS && state.phase === 'planning') {
      for (const command of botCommands(state, 'greedy')) state = applyCommand(state, command).state
      const result = endQuarter(state)
      state = result.state
      for (const e of result.events) if (e.type === 'exec_review' || e.type === 'exec_left') seen.push({ turn: state.turn, type: e.type, exec: e.exec })
      checkInvariants(state)
    }
    expect(seen.map((s) => [s.turn - hired, s.type, s.exec.skill])).toEqual([
      [EXEC_REVIEW_QUARTERS, 'exec_review', 2], [EXEC_REVIEW_QUARTERS * 2, 'exec_review', 3], [EXEC_REVIEW_QUARTERS * 3, 'exec_review', 3], [EXEC_TERM_QUARTERS, 'exec_left', 3],
    ])
    expect(seen[1]!.exec.payK).toBeGreaterThanOrEqual(seen[0]!.exec.payK)
    expect(state.airlines[0]!.team).toEqual([])
  })

  it('pays severance, except to someone who never started', () => {
    let state = career(4)
    state.airlines[0]!.cash = 50_000
    const c = candidatesFor(state)[0]!
    state = applyCommand(state, { type: 'hire_exec', candidate: c.id }).state
    expect(applyCommand(state, { type: 'dismiss_exec', exec: c.id }).state.airlines[0]!.cash).toBe(50_000)
    const later = endQuarter(state).state, cash = later.airlines[0]!.cash, exec = later.airlines[0]!.team![0]!
    const gone = applyCommand(later, { type: 'dismiss_exec', exec: c.id })
    expect(gone.state.airlines[0]!.cash).toBe(cash - exec.payK * EXEC_SEVERANCE_QUARTERS)
    expect(gone.state.airlines[0]!.team).toEqual([])
    expect(applyCommand(gone.state, { type: 'dismiss_exec', exec: c.id }).events[0]).toMatchObject({ type: 'command_rejected' })
  })

  it('forecasts what the quarter then does', () => {
    const state = career(12), c = candidatesFor(state)[0]!
    state.airlines[0]!.cash += 50_000
    const hired = applyCommand(state, { type: 'hire_exec', candidate: c.id }).state
    expect(forecastExec(state, 0, c)).toBe(forecastQuarter(hired, 0).profit)
    expect(forecastWithout(hired, 0, c.id)).toBe(forecastQuarter(state, 0).profit)
  })

  it('leaves careers that hire nobody exactly as they were under rules 11', () => {
    const [now, before] = [career(20), career(20, 11)].map((s) => ({ ...s, rulesVersion: 0 }))
    expect(now).toEqual(before)
  })
})
