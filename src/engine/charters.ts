// Charter jobs (rules 14, data/charters.ts). Each airline has a board of three,
// a stateless hash of the seed, the half-year and its home, written around an
// aircraft of the day so that somebody could always fly them. An aircraft on a
// job is on standby in name only: it covers nobody and takes no other orders.
import { getAircraftType, typesOnSale } from '../data/aircraft'
import { CHARTER_BOARD_QUARTERS, CHARTER_FROM_TURN, CHARTER_KINDS, CHARTER_MAX, CHARTER_POSTED, type CharterKind } from '../data/charters'
import { CITIES, distanceKm, getCity } from '../data/cities'
import { getScenario } from '../data/scenarios'
import { fareFor } from './market'
import { cabinSeats, roundTripsPerWeek } from './queries'
import { fnv1a } from './rng'
import type { Airline, GameEvent, GameState, OwnedAircraft } from './types'

export interface CharterJob { id: string; kind: CharterKind; from: string; to: string; km: number; seats: number; quarters: number; payK: number; lastTurn: number }

type Clock = Pick<GameState, 'seed' | 'turn' | 'scenario' | 'rulesVersion'>
const MIN_KM = 500
const MIN_REACH_BP = 3000 // of the aircraft's range

// Everything on the board this quarter, taken or not.
export function charterBoard(state: Clock, airline: Pick<Airline, 'id' | 'hq'>): CharterJob[] {
  if ((state.rulesVersion ?? 1) < 14 || state.turn < CHARTER_FROM_TURN) return []
  const board = Math.floor(state.turn / CHARTER_BOARD_QUARTERS), posted = board * CHARTER_BOARD_QUARTERS
  const year = getScenario(state.scenario).startYear + Math.floor(posted / 4)
  const roll = (key: string) => {
    const x = fnv1a(`${state.seed}|charter|${airline.id}|${board}|${key}`)
    return Math.imul(x ^ (x >>> 15), 2246822519) >>> 8
  }
  const kinds = CHARTER_KINDS.filter((k) => (k.fromYear ?? 0) <= year), types = typesOnSale(year, state.rulesVersion)
  if (types.length === 0) return []
  const home = getCity(airline.hq), near = CITIES.filter((c) => c.region === home.region)
  const jobs: CharterJob[] = []
  for (let i = 0; i < CHARTER_POSTED; i++) {
    const type = types[roll(`type${i}`) % types.length]!, from = roll(`home${i}`) % 2 ? home.id : near[roll(`from${i}`) % near.length]!.id
    // Nobody charters an aircraft to go next door.
    const least = Math.max(MIN_KM, Math.floor((type.rangeKm * MIN_REACH_BP) / 10000))
    const reach = CITIES.filter((c) => c.id !== from && distanceKm(from, c.id) >= least && distanceKm(from, c.id) <= type.rangeKm)
    const able = kinds.filter((k) => reach.some((c) => !k.region || c.region === k.region))
    if (able.length === 0) continue
    const kind = able[roll(`kind${i}`) % able.length]!, choice = reach.filter((c) => !kind.region || c.region === kind.region)
    kinds.splice(kinds.indexOf(kind), 1)
    const to = choice[roll(`to${i}`) % choice.length]!.id, km = distanceKm(from, to)
    const seats = Math.max(20, Math.floor((cabinSeats(type.id, kind.cabin ?? 2) * kind.sizeBp) / 50000) * 5)
    const full = 26 * roundTripsPerWeek(type.id, km) * seats * fareFor(km, 0) // $ a quarter
    jobs.push({ id: `${board}-${i}`, kind, from, to, km, seats, quarters: kind.quarters, payK: Math.max(50, Math.floor((full * kind.payBp) / 10_000_000)), lastTurn: posted + CHARTER_BOARD_QUARTERS - 1 })
  }
  return jobs
}

export const chartersRunning = (airline: Airline): OwnedAircraft[] => airline.fleet.filter((a) => a.charter)
export const charterIncome = (airline: Airline): number => airline.fleet.reduce((n, a) => n + (a.charter?.payK ?? 0), 0)

// Why this aircraft cannot fly this job, or null when it can.
export function charterMisfit(job: CharterJob, ac: OwnedAircraft): string | null {
  const { kind } = job
  if (getAircraftType(ac.type).rangeKm < job.km) return 'not enough range'
  if (cabinSeats(ac.type, ac.cabin) < job.seats) return `needs ${job.seats} seats`
  if (kind.cabin && ac.cabin !== kind.cabin) return `needs a ${kind.cabin === 3 ? 'premium' : 'high-density'} cabin`
  if (kind.maxAge && ac.ageQuarters > kind.maxAge) return `must be under ${kind.maxAge / 4 + 1} years old`
  return null
}

export function charterBlocked(state: GameState, airline: Airline, id: string, aircraftId?: number): string | null {
  const job = charterBoard(state, airline).find((j) => j.id === id)
  if (!job) return 'that job is no longer on the board'
  if (airline.chartersTaken?.includes(id)) return 'you already took that job'
  if (chartersRunning(airline).length >= CHARTER_MAX) return `${CHARTER_MAX} aircraft are out on charter already`
  if (aircraftId === undefined) return null
  const ac = airline.fleet.find((a) => a.id === aircraftId)
  if (!ac) return 'no such aircraft'
  if (ac.charter) return 'that aircraft is out on charter'
  if (ac.routeId !== null) return 'take the aircraft off its route first'
  return charterMisfit(job, ac)
}

export function takeCharter(state: GameState, airline: Airline, id: string, aircraftId: number): GameEvent {
  const job = charterBoard(state, airline).find((j) => j.id === id)!, ac = airline.fleet.find((a) => a.id === aircraftId)!
  ac.reserve = true
  ac.charter = { kind: job.kind.id, from: job.from, to: job.to, payK: job.payK, untilTurn: state.turn + job.quarters }
  // Only this board's jobs can still be asked for.
  const board = `${id.split('-')[0]}-`
  airline.chartersTaken = [...(airline.chartersTaken ?? []).filter((t) => t.startsWith(board)), id]
  return { type: 'charter_taken', airline: airline.id, aircraftId, charter: ac.charter }
}

// The start of `turn`: aircraft whose job is done come home and wait for work.
export function endCharters(state: GameState, turn: number, events: GameEvent[]): void {
  for (const airline of state.airlines) for (const ac of airline.fleet) {
    if (!ac.charter || ac.charter.untilTurn > turn) continue
    airline.chartersFlown = (airline.chartersFlown ?? 0) + 1
    events.push({ type: 'charter_done', airline: airline.id, aircraftId: ac.id, charter: ac.charter })
    delete ac.charter
    delete ac.reserve
  }
}
