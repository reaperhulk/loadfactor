// Rules 8: company projects. Every mechanic is gated, so careers begun under
// earlier rules replay exactly (goldens.test.ts pins them).
import { describe, expect, it } from 'vitest'
import { PROJECTS, type ProjectId } from '../../data/projects'
import { getScenario } from '../../data/scenarios'
import { applyCommand, endQuarter, newGame } from '../index'
import { forecastProject, forecastQuarter } from '../forecast'
import { projectCost, projectDemandBp } from '../projects'
import type { Command, GameState } from '../types'
import { runCareer } from '../../harness/simulate'

const build = (project: ProjectId): Command => ({ type: 'start_project', project })
const rich = (rules = 8): GameState => {
  const state = structuredClone(newGame('jet_age', 'projects', undefined, undefined, rules))
  state.airlines[0]!.cash = 500_000
  return state
}
const flying = (): GameState => {
  const state = rich(), me = state.airlines[0]!
  return applyCommand(state, { type: 'open_route', from: me.hq, to: 'ORD', aircraftId: me.fleet[0]!.id, frequency: 5 }).state
}

describe('company projects (rules 8)', () => {
  it('takes the money now, builds one at a time, and opens on the day it promised', () => {
    const start = rich()
    const cost = projectCost(start, 'academy', 1)
    const begun = applyCommand(start, build('academy'))
    let state = begun.state
    expect(begun.events).toEqual([{ type: 'project_started', airline: 0, project: 'academy', stage: 1, cost, opensTurn: 2 }])
    expect(state.airlines[0]!.cash).toBe(500_000 - cost)
    expect(applyCommand(state, build('cargo')).events[0]).toMatchObject({ type: 'command_rejected', reason: 'another project is under construction' })
    state = endQuarter(state).state
    expect(state.airlines[0]!.projects!.built.academy).toBeUndefined()
    const second = endQuarter(state)
    expect(second.events).toContainEqual({ type: 'project_opened', airline: 0, project: 'academy', stage: 1 })
    expect(second.state.airlines[0]!.projects).toEqual({ built: { academy: 1 } })
  })

  it('refuses what cannot be built', () => {
    const state = rich()
    expect(applyCommand(state, build('reservations')).events[0]).toMatchObject({ reason: 'not possible before 1964' })
    expect(applyCommand(state, build('moonbase' as ProjectId)).events[0]).toMatchObject({ reason: 'unknown project' })
    state.airlines[0]!.cash = 100
    expect(applyCommand(state, build('academy')).events[0]).toMatchObject({ reason: 'insufficient cash' })
    const late = rich()
    late.turn = getScenario('jet_age').quarters - 2
    expect(applyCommand(late, build('academy')).events[0]).toMatchObject({ reason: 'would not open before the career ends' })
    expect(applyCommand(rich(7), build('academy')).events[0]).toMatchObject({ reason: 'company projects require rules 8' })
    const done = rich()
    done.airlines[0]!.projects = { built: { academy: 3 } }
    expect(applyCommand(done, build('academy')).events[0]).toMatchObject({ reason: 'already complete' })
  })

  it('every stage of every project moves the quarter it says it moves, and the forecast agrees', () => {
    const state = flying()
    const before = forecastQuarter(state, 0)
    const withStage = (id: ProjectId, stage: number) => {
      const next = structuredClone(state)
      next.airlines[0]!.projects = { built: { [id]: stage } }
      return next
    }
    for (const def of PROJECTS) for (let stage = 1; stage <= 3; stage++) {
      const variant = withStage(def.id, stage)
      const after = forecastQuarter(variant, 0)
      expect(def.stages[stage - 1]!.value).toBeGreaterThan(def.stages[stage - 2]?.value ?? 0)
      if (def.effect === 'salaries') expect(after.breakdown.salaries).toBeLessThan(before.breakdown.salaries)
      else if (def.effect === 'maintenance') expect(after.breakdown.maintenance).toBeLessThan(before.breakdown.maintenance)
      else if (def.effect === 'cargo' || def.effect === 'revenue') expect(after.projectIncome).toBeGreaterThan(0)
      else expect(projectDemandBp(variant, [0], 'JFK', 'ORD')).toBe(10000 + def.stages[stage - 1]!.value)
      expect(Object.values(after.breakdown).reduce((a, b) => a + b, 0)).toBe(after.costs)
      if (stage === 1) expect(forecastProject(state, 0, def.id)).toBe(after.profit)
    }
    expect(state.airlines[0]!.projects, 'forecasts never build anything').toBeUndefined()
  })

  it('a home terminal draws only at home, and lounges do not stack between airlines', () => {
    const state = rich()
    state.airlines[0]!.projects = { built: { terminal: 1 } }
    expect(projectDemandBp(state, [0], 'JFK', 'ORD')).toBe(10500)
    expect(projectDemandBp(state, [0], 'LAX', 'ORD')).toBe(10000)
    state.airlines[1]!.projects = { built: { club: 1 } }
    expect(projectDemandBp(state, [0, 1], 'JFK', 'ORD')).toBe(10500)
    expect(projectDemandBp(state, [1], 'LAX', 'ORD')).toBe(10250)
  })

  it('operators across the field build, and none of them builds everything', () => {
    const career = runCareer('jet_age', 'projects', 'greedy', 60)
    const stages = career.state.airlines.map((a) => Object.values(a.projects?.built ?? {}).reduce((sum, n) => sum + n, 0))
    expect(stages[0]).toBeGreaterThan(2)
    expect(stages.slice(1).some((n) => n > 1), JSON.stringify(stages)).toBe(true)
    expect(Math.max(...stages)).toBeLessThan(18)
  })
})
