// Second bases (rules 10): a network that outgrows one head office opens
// another. Management cost grows with the square of the routes one office runs
// (ROUTE_OVERHEAD_QUAD), so splitting them between offices is the way a large
// airline keeps growing, and where it splits them is the decision.
import { distanceKm, getCity, isCity } from '../data/cities'
import { BASE_COST_K, BASE_MIN_KM, BASE_MIN_ROUTES, BASE_QUARTERS } from '../data/constants'
import { getScenario } from '../data/scenarios'
import { inflationBp } from './market'
import type { Airline, GameEvent, GameState } from './types'

// The offices running routes at `turn`: home first, then bases as they opened.
export function officesAt(airline: Airline, turn: number): string[] {
  return [airline.hq, ...(airline.bases ?? []).filter((b) => b.opensTurn <= turn).map((b) => b.city)]
}

// Routes each office manages. A route belongs to an office it touches; one
// that touches several goes to the least busy of them, and one that touches
// none is run from home.
export function officeLoads(airline: Pick<Airline, 'routes'>, offices: readonly string[]): number[] {
  const loads = offices.map(() => 0)
  const shared: number[][] = []
  for (const r of airline.routes) {
    const near: number[] = []
    for (let i = 0; i < offices.length; i++) if (r.from === offices[i] || r.to === offices[i]) near.push(i)
    if (near.length > 1) shared.push(near)
    else loads[near[0] ?? 0]!++
  }
  for (const near of shared) {
    let pick = near[0]!
    for (const i of near) if (loads[i]! < loads[pick]!) pick = i
    loads[pick]!++
  }
  return loads
}

// The quadratic part of management cost, in squared routes.
export function managementUnits(airline: Airline, turn: number): number {
  if (!airline.bases?.length) return airline.routes.length * airline.routes.length
  return officeLoads(airline, officesAt(airline, turn)).reduce((sum, n) => sum + n * n, 0)
}

export const routesTouching = (airline: Pick<Airline, 'routes'>, city: string): number =>
  airline.routes.filter((r) => r.from === city || r.to === city).length

export function baseCost(state: GameState, airline: Airline): number {
  const each = BASE_COST_K[Math.min(airline.bases?.length ?? 0, BASE_COST_K.length - 1)]!
  return Math.floor((each * inflationBp(state.turn)) / 10000)
}

// Why this city cannot become a base now, or null when it can. Cash comes
// last, so a page can tell "not here" from "not yet".
export function baseBlocked(state: GameState, airline: Airline, city: string): string | null {
  if (!isCity(city)) return 'unknown city'
  const bases = airline.bases ?? []
  if (city === airline.hq || bases.some((b) => b.city === city)) return 'you are already based there'
  if (bases.length >= BASE_COST_K.length) return `an airline runs at most ${BASE_COST_K.length} bases beyond its home`
  if (bases.some((b) => b.opensTurn > state.turn)) return 'another base is still opening'
  if (routesTouching(airline, city) < BASE_MIN_ROUTES) return `a base needs ${BASE_MIN_ROUTES} of your routes to run`
  const near = [airline.hq, ...bases.map((b) => b.city)].find((c) => distanceKm(c, city) < BASE_MIN_KM)
  if (near) return `too close to your office at ${getCity(near).name}`
  if (state.turn + BASE_QUARTERS >= getScenario(state.scenario).quarters) return 'would not open before the career ends'
  if (airline.cash < baseCost(state, airline)) return 'insufficient cash'
  return null
}

export function foundBase(state: GameState, airline: Airline, city: string): GameEvent {
  const cost = baseCost(state, airline), opensTurn = state.turn + BASE_QUARTERS
  airline.cash -= cost
  airline.bases = [...(airline.bases ?? []), { city, opensTurn }]
  return { type: 'base_founded', airline: airline.id, city, cost, opensTurn }
}

export function openBases(state: GameState, turn: number, events: GameEvent[]): void {
  for (const airline of state.airlines) {
    if (airline.bankrupt) continue
    for (const b of airline.bases ?? []) if (b.opensTurn === turn) events.push({ type: 'base_opened', airline: airline.id, city: b.city })
  }
}

// Every city that qualifies on the map today, the best split first.
export function baseCandidates(state: GameState, airline: Airline): { city: string; loads: number[]; saved: number }[] {
  const seen = new Set<string>()
  for (const r of airline.routes) { seen.add(r.from); seen.add(r.to) }
  const offices = [airline.hq, ...(airline.bases ?? []).map((b) => b.city)]
  const units = (loads: number[]) => loads.reduce((sum, n) => sum + n * n, 0)
  const now = units(officeLoads(airline, offices))
  return [...seen]
    .filter((city) => { const why = baseBlocked(state, airline, city); return why === null || why === 'insufficient cash' })
    .map((city) => { const loads = officeLoads(airline, [...offices, city]); return { city, loads, saved: now - units(loads) } })
    .sort((a, b) => b.saved - a.saved || (a.city < b.city ? -1 : 1))
}
