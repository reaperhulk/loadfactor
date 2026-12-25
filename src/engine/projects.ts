// Company projects (rules 8, data/projects.ts): prices, effects, and the
// quarter's construction. Pure reads plus two in-place mutators for the
// command validator and the turn.
import { careerQuarters } from './encore'
import { getProject, PROJECTS, type ProjectDef, type ProjectEffect, type ProjectId } from '../data/projects'
import { BASE_DEMAND_BP } from '../data/constants'
import { RIVALRY } from '../data/rivalry'
import { lotBp } from './auctions'
import { execValue } from './executives'
import { landmarkBp } from './landmarks'
import { inflationBp } from './market'
import { yearOf } from './queries'
import type { Airline, GameEvent, GameState } from './types'

export const projectStage = (airline: Airline, id: ProjectId): number => airline.projects?.built[id] ?? 0

export function projectCost(state: GameState, id: ProjectId, stage: number): number {
  return Math.floor((getProject(id).stages[stage - 1]!.costK * inflationBp(state.turn)) / 10000)
}

// Why the next stage cannot start now, or null when it can.
export function projectBlocked(state: GameState, airline: Airline, id: ProjectId): string | null {
  const def = getProject(id), stage = projectStage(airline, id) + 1
  if (airline.projects?.building) return 'another project is under construction'
  if (stage > def.stages.length) return 'already complete'
  if (yearOf(state) < def.availableFrom) return `not possible before ${def.availableFrom}`
  if (state.turn + def.stages[stage - 1]!.quarters >= careerQuarters(state)) return 'would not open before the career ends'
  if (airline.cash < projectCost(state, id, stage)) return 'insufficient cash'
  return null
}

function valueOf(airline: Airline, effect: ProjectEffect): number {
  if (!airline.projects) return 0
  let total = 0
  for (const def of PROJECTS) if (def.effect === effect) {
    const stage = projectStage(airline, def.id)
    if (stage > 0) total += def.stages[stage - 1]!.value
  }
  return total
}

// A bill after the project that trims it.
export function projectSaving(airline: Airline, effect: 'maintenance' | 'salaries', amount: number): number {
  return Math.floor((amount * valueOf(airline, effect)) / 10000)
}

// Travellers who would not have flown: a pair grows by the best draw among the
// airlines selling it, so nobody else's lounge is worth copying twice over.
// A home terminal draws on pairs that touch home, a club wherever it flies.
export function projectDemandBp(state: GameState, sellers: Iterable<number>, from: string, to: string): number {
  let best = 0
  for (const id of sellers) {
    const airline = state.airlines[id]!
    const helped = state.rivalry && airline.controller === 'player' ? RIVALRY[state.rivalry].playerDemandBp : 0
    if (!airline.projects && !airline.bases && !airline.team && !airline.lots && !helped) continue
    // A second base is a home too: locals who prefer it, and the terminal's trade.
    const based = airline.bases?.some((b) => b.opensTurn <= state.turn && (b.city === from || b.city === to)) ?? false
    best = Math.max(best, helped + valueOf(airline, 'demand') + execValue(airline, 'sales') + lotBp(state, airline, 'everywhere') + (based ? BASE_DEMAND_BP : 0) + (from === airline.hq || to === airline.hq || based ? valueOf(airline, 'homeDemand') : 0))
  }
  // Rules 13: routes no player flies, on a setting other than standard.
  if (state.rivalry && ![...sellers].some((id) => state.airlines[id]!.controller === 'player')) best += RIVALRY[state.rivalry].rivalDemandBp
  return 10000 + best + landmarkBp(state, from, to)
}

// $k a quarter on top of ticket sales: better-sold last seats, and freight in
// every hold that flies, full cabin or empty.
export function projectIncome(state: GameState, airline: Airline, revenue: number, seatsFlown: number): number {
  if (!airline.projects) return 0
  const freight = Math.floor((Math.floor((seatsFlown * valueOf(airline, 'cargo')) / 1000) * inflationBp(state.turn)) / 10000)
  return freight + Math.floor((revenue * valueOf(airline, 'revenue')) / 10000)
}

export function startProject(state: GameState, airline: Airline, id: ProjectId): GameEvent {
  const stage = projectStage(airline, id) + 1
  const cost = projectCost(state, id, stage)
  const opensTurn = state.turn + getProject(id).stages[stage - 1]!.quarters
  airline.cash -= cost
  airline.projects = { built: { ...airline.projects?.built }, building: { id, stage, opensTurn, cost } }
  return { type: 'project_started', airline: airline.id, project: id, stage, cost, opensTurn }
}

// Open whatever is due at the start of `turn`.
export function openProjects(state: GameState, turn: number, events: GameEvent[]): void {
  for (const airline of state.airlines) {
    const work = airline.projects?.building
    if (airline.bankrupt || !work || work.opensTurn > turn) continue
    airline.projects = { built: { ...airline.projects!.built, [work.id]: work.stage } }
    events.push({ type: 'project_opened', airline: airline.id, project: work.id, stage: work.stage })
  }
}

// What one more stage would be worth a quarter at last quarter's size, for
// operators choosing what to build. Demand is priced as the revenue it tends
// to win; the player's screen runs the real forecast instead.
export function projectWorth(airline: Airline, def: ProjectDef, turn: number): number {
  const last = airline.history.at(-1)
  const stage = projectStage(airline, def.id)
  if (!last || stage >= def.stages.length) return 0
  const gain = def.stages[stage]!.value - (stage > 0 ? def.stages[stage - 1]!.value : 0)
  switch (def.effect) {
    case 'maintenance': return Math.floor((last.breakdown.maintenance * gain) / 10000)
    case 'salaries': return Math.floor((last.breakdown.salaries * gain) / 10000)
    case 'revenue': return Math.floor((last.revenue * gain) / 10000)
    case 'cargo': return Math.floor((Math.floor(((last.capacity ?? 0) * gain) / 1000) * inflationBp(turn)) / 10000)
    case 'homeDemand': return Math.floor((last.revenue * gain * PROJECT_HOME_DEMAND_WORTH) / 1000000)
    case 'demand': return Math.floor((last.revenue * gain * PROJECT_DEMAND_WORTH) / 1000000)
  }
}
const PROJECT_HOME_DEMAND_WORTH = 11
const PROJECT_DEMAND_WORTH = 25
