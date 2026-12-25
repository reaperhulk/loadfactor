// Landmarks (rules 19, data/landmarks.ts): one of each in the world, one in a
// city, one under construction for each giver.
import { getLandmark, type LandmarkId } from '../data/landmarks'
import { getCity } from '../data/cities'
import { careerQuarters } from './encore'
import { inflationBp } from './market'
import type { Airline, GameEvent, GameState, Landmark } from './types'

export const landmarkCost = (state: GameState, id: LandmarkId): number =>
  Math.floor((getLandmark(id).costK * inflationBp(state.turn)) / 10000)

export const landmarksOf = (state: GameState, giver: number): Landmark[] =>
  (state.world.landmarks ?? []).filter((l) => l.giver === giver)

export const landmarkUnderway = (state: GameState, giver: number): Landmark | undefined =>
  landmarksOf(state, giver).find((l) => l.opensTurn > state.turn)

// Why this gift cannot be given to this city now, or null when it can.
export function landmarkBlocked(state: GameState, airline: Airline, id: LandmarkId, city: string): string | null {
  const all = state.world.landmarks ?? []
  if (all.some((l) => l.id === id)) return 'already given'
  if (landmarkUnderway(state, airline.id)) return 'another landmark is under construction'
  if (!airline.routes.some((r) => r.from === city || r.to === city)) return 'you do not fly there'
  if (all.some((l) => l.city === city)) return `${getCity(city).name} already has a landmark`
  if (state.turn + getLandmark(id).quarters >= careerQuarters(state)) return 'would not open before the career ends'
  if (airline.cash < landmarkCost(state, id)) return 'insufficient cash'
  return null
}

export function giveLandmark(state: GameState, airline: Airline, id: LandmarkId, city: string): GameEvent {
  const cost = landmarkCost(state, id), opensTurn = state.turn + getLandmark(id).quarters
  airline.cash -= cost
  state.world.landmarks = [...(state.world.landmarks ?? []), { id, city, giver: airline.id, opensTurn, costK: cost }]
  return { type: 'landmark_given', airline: airline.id, landmark: id, city, cost, opensTurn }
}

export function openLandmarks(state: GameState, turn: number, events: GameEvent[]): void {
  for (const l of state.world.landmarks ?? []) if (l.opensTurn === turn) events.push({ type: 'landmark_opened', airline: l.giver, landmark: l.id, city: l.city })
}

// Visitors: a pair grows by what stands at each of its ends.
export function landmarkBp(state: GameState, from: string, to: string): number {
  let bp = 0
  for (const l of state.world.landmarks ?? []) if (l.opensTurn <= state.turn && (l.city === from || l.city === to)) bp += getLandmark(l.id).drawBp
  return bp
}
