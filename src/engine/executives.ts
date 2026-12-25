// The management team (rules 12, data/executives.ts): who is on the market,
// what they ask, what they change, and what time does to them. Candidates are
// a stateless hash of seed and year, so a career always meets the same people.
import {
  EXEC_CANDIDATES, EXEC_PAY_FLOOR_K, EXEC_PAY_REVENUE_BP, EXEC_REVIEW_QUARTERS, EXEC_ROLES, EXEC_SEATS,
  EXEC_SEVERANCE_QUARTERS, EXEC_TERM_QUARTERS, getExecRole, type ExecRole, type ExecSkill,
} from '../data/executives'
import { inflationBp } from './market'
import { fnv1a } from './rng'
import type { Airline, Executive, GameEvent, GameState } from './types'

export interface Candidate { id: string; role: ExecRole; skill: ExecSkill }

const QUARTERS_PER_YEAR = 4

export function candidatesFor(state: Pick<GameState, 'seed' | 'turn'>): Candidate[] {
  const year = Math.floor(state.turn / QUARTERS_PER_YEAR)
  const roll = (key: string) => {
    // FNV's low bits track each other between similar keys: stir them.
    const x = fnv1a(`${state.seed}|exec|${year}|${key}`)
    return Math.imul(x ^ (x >>> 15), 2246822519) >>> 8
  }
  const open = EXEC_ROLES.map((r) => r.id)
  return Array.from({ length: EXEC_CANDIDATES }, (_, i) => {
    const role = open.splice(roll(`role${i}`) % open.length, 1)[0]!
    const luck = roll(`skill${i}`) % 100
    return { id: `${year}-${i}`, role, skill: luck < 50 ? 1 : luck < 87 ? 2 : 3 }
  })
}

export function execPay(state: Pick<GameState, 'turn'>, airline: Airline, skill: ExecSkill): number {
  const floor = Math.floor((EXEC_PAY_FLOOR_K[skill - 1]! * inflationBp(state.turn)) / 10000)
  return floor + Math.floor(((airline.history.at(-1)?.revenue ?? 0) * EXEC_PAY_REVENUE_BP[skill - 1]!) / 10000)
}
export const severance = (exec: Executive): number => exec.payK * EXEC_SEVERANCE_QUARTERS

// Why this candidate cannot start, or null when they can.
export function hireBlocked(state: GameState, airline: Airline, id: string): string | null {
  const candidate = candidatesFor(state).find((c) => c.id === id), team = airline.team ?? []
  if (!candidate) return 'that person is no longer looking for work'
  if (team.some((e) => e.id === id)) return 'already on your team'
  if (state.airlines.some((a) => a.team?.some((e) => e.id === id))) return 'already working for somebody else'
  if (team.some((e) => e.role === candidate.role)) return `you already have a ${getExecRole(candidate.role).title.toLowerCase()}`
  if (team.length >= EXEC_SEATS) return `all ${EXEC_SEATS} seats are taken`
  if (airline.cash < execPay(state, airline, candidate.skill)) return 'insufficient cash'
  return null
}

export function hireExec(state: GameState, airline: Airline, id: string): GameEvent {
  const { role, skill } = candidatesFor(state).find((c) => c.id === id)!
  const exec: Executive = { id, role, skill, payK: execPay(state, airline, skill), sinceTurn: state.turn }
  airline.team = [...(airline.team ?? []), exec]
  return { type: 'exec_hired', airline: airline.id, exec }
}

// Anyone hired this quarter has not started yet and leaves without a cheque.
export const dismissalCost = (state: Pick<GameState, 'turn'>, exec: Executive): number => exec.sinceTurn === state.turn ? 0 : severance(exec)

export function dismissExec(state: GameState, airline: Airline, exec: Executive): GameEvent {
  const cost = dismissalCost(state, exec)
  airline.cash -= cost
  airline.team = airline.team!.filter((e) => e !== exec)
  return { type: 'exec_left', airline: airline.id, exec, cost, reason: 'dismissed' }
}

export function execValue(airline: Airline, role: ExecRole): number {
  const exec = airline.team?.find((e) => e.role === role)
  return exec ? getExecRole(role).values[exec.skill - 1]! : 0
}
export const execSaving = (airline: Airline, role: ExecRole, amount: number): number => Math.floor((amount * execValue(airline, role)) / 10000)
// Standing a head of partnerships saves you with every rival, once they have
// started: hiring one for an afternoon persuades nobody.
export function partnerEase(state: Pick<GameState, 'turn'>, airline: Airline): number {
  const exec = airline.team?.find((e) => e.role === 'relations')
  return exec && exec.sinceTurn < state.turn ? execValue(airline, 'relations') : 0
}
export const teamPay = (airline: Airline): number => (airline.team ?? []).reduce((sum, e) => sum + e.payK, 0)

// The start of `turn`: reviews make people better and dearer, and long careers end.
export function reviewTeams(state: GameState, turn: number, events: GameEvent[]): void {
  for (const airline of state.airlines) {
    if (airline.bankrupt || !airline.team?.length) continue
    const staying: Executive[] = []
    for (const exec of airline.team) {
      const served = turn - exec.sinceTurn
      if (served >= EXEC_TERM_QUARTERS) {
        events.push({ type: 'exec_left', airline: airline.id, exec, cost: 0, reason: 'retired' })
        continue
      }
      if (served > 0 && served % EXEC_REVIEW_QUARTERS === 0) {
        const skill = Math.min(3, exec.skill + 1) as ExecSkill
        const next = { ...exec, skill, payK: Math.max(exec.payK, execPay({ turn }, airline, skill)) }
        staying.push(next)
        events.push({ type: 'exec_review', airline: airline.id, exec: next, before: exec.payK, improved: skill > exec.skill })
      } else staying.push(exec)
    }
    airline.team = staying
  }
}
