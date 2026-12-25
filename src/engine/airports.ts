// Airport shares (rules 13, data/airports.ts). An airport takes money from
// every passenger through its doors and rent from every airline with slots; a
// share pays its part of last quarter's takings and is worth a multiple of the
// recent average. So the shares to own are at airports that are about to grow.
import {
  AIRPORT_AVERAGE_OVER, AIRPORT_LOCAL_K_PER_POINT, AIRPORT_LOT_BP, AIRPORT_LOTS, AIRPORT_MAX_CITIES, AIRPORT_PRICE_QUARTERS,
  AIRPORT_RESALE_BP, AIRPORT_SCARCITY_BP, AIRPORT_TAKINGS_PER_PAX, STANDING_AIRPORT_LOT,
} from '../data/airports'
import { CITIES, getCity } from '../data/cities'
import { inflationBp } from './market'
import { shiftStanding } from './pacts'
import { slotRent } from './slots'
import type { Airline, AirportBooks, GameEvent, GameState } from './types'

const localTakings = (turn: number, city: string): number => {
  const { pop, biz } = getCity(city)
  return Math.floor(((pop + biz) * AIRPORT_LOCAL_K_PER_POINT * inflationBp(turn)) / 10000)
}

// What an airport took last quarter, and its recent average.
export function airportBooks(state: GameState, city: string): AirportBooks {
  const known = state.world.airports?.[city]
  if (known) return known
  const local = localTakings(state.turn, city)
  return { last: local, average: local }
}

export const lotsHeld = (airline: Airline, city: string): number => airline.stakes?.find((s) => s.city === city)?.lots ?? 0
export const lotsSold = (state: GameState, city: string): number => state.airlines.reduce((n, a) => n + (a.bankrupt ? 0 : lotsHeld(a, city)), 0)

const lotWorth = (average: number): number => Math.floor((average * AIRPORT_PRICE_QUARTERS * AIRPORT_LOT_BP) / 10000)
export function lotPrice(state: GameState, city: string): number {
  return Math.floor((lotWorth(airportBooks(state, city).average) * (10000 + lotsSold(state, city) * AIRPORT_SCARCITY_BP)) / 10000)
}
export const lotResale = (state: GameState, city: string): number => Math.floor((lotWorth(airportBooks(state, city).average) * AIRPORT_RESALE_BP) / 10000)

// Paid from what the airport took last quarter, so it is known in advance.
export const stakeIncome = (state: GameState, city: string, lots: number): number => Math.floor((airportBooks(state, city).last * AIRPORT_LOT_BP * lots) / 10000)
export const airportIncome = (state: GameState, airline: Airline): number => (airline.stakes ?? []).reduce((n, s) => n + stakeIncome(state, s.city, s.lots), 0)

// Half an airport decides who gets served first there.
export const runsAirport = (airline: Airline, city: string): boolean => lotsHeld(airline, city) >= AIRPORT_LOTS

export function buyLotBlocked(state: GameState, airline: Airline, city: string): string | null {
  if (lotsSold(state, city) >= AIRPORT_LOTS) return 'the city keeps the other half'
  if (!lotsHeld(airline, city)) {
    if ((airline.stakes?.length ?? 0) >= AIRPORT_MAX_CITIES) return `you already own part of ${AIRPORT_MAX_CITIES} airports`
    if (!airline.routes.some((r) => r.from === city || r.to === city)) return 'only airlines flying there may buy in'
  }
  if (airline.cash < lotPrice(state, city)) return 'insufficient cash'
  return null
}

const setLots = (state: GameState, airline: Airline, city: string, lots: number, paidK: number): void => {
  const others = (airline.stakes ?? []).filter((s) => s.city !== city)
  airline.stakes = lots > 0 ? [...others, { city, lots, paidK, valueK: lots * lotResale(state, city) }].sort((a, b) => (a.city < b.city ? -1 : 1)) : others
}

export function buyLot(state: GameState, airline: Airline, city: string): GameEvent {
  const price = lotPrice(state, city), stake = airline.stakes?.find((s) => s.city === city)
  airline.cash -= price
  setLots(state, airline, city, (stake?.lots ?? 0) + 1, (stake?.paidK ?? 0) + price)
  if (airline.controller === 'player') for (const rival of state.airlines) {
    if (rival.controller === 'rival' && !rival.bankrupt && rival.hq === city) shiftStanding(rival, airline.id, -STANDING_AIRPORT_LOT)
  }
  return { type: 'airport_bought', airline: airline.id, city, lots: lotsHeld(airline, city), price }
}

export function sellLot(state: GameState, airline: Airline, city: string): GameEvent {
  const price = lotResale(state, city), stake = airline.stakes!.find((s) => s.city === city)!
  airline.cash += price
  setLots(state, airline, city, stake.lots - 1, stake.paidK - Math.floor(stake.paidK / stake.lots))
  return { type: 'airport_sold', airline: airline.id, city, lots: lotsHeld(airline, city), price }
}

// Once the quarter has flown: count what every airport took, and mark what
// people own to the new average.
export function closeAirportBooks(state: GameState): void {
  if ((state.rulesVersion ?? 1) < 13) return
  const pax = new Map<string, number>(), rent = new Map<string, number>()
  for (const airline of state.airlines) {
    if (airline.bankrupt) continue
    for (const route of airline.routes) for (const city of [route.from, route.to]) pax.set(city, (pax.get(city) ?? 0) + route.lastPax)
    for (const { id } of CITIES) {
      const held = id === airline.hq ? 0 : airline.slots[id] ?? 0
      if (held > 0) rent.set(id, (rent.get(id) ?? 0) + held * slotRent(id))
    }
  }
  const books: Record<string, AirportBooks> = {}
  for (const { id } of CITIES) {
    const before = state.world.airports?.[id]
    if (!before && !pax.has(id) && !rent.has(id)) continue
    const perPax = Math.floor((AIRPORT_TAKINGS_PER_PAX * inflationBp(state.turn)) / 100)
    const last = localTakings(state.turn, id) + (rent.get(id) ?? 0) + Math.floor(((pax.get(id) ?? 0) * perPax) / 100000)
    const average = before ? Math.floor((before.average * (AIRPORT_AVERAGE_OVER - 1) + last) / AIRPORT_AVERAGE_OVER) : last
    books[id] = { last, average }
  }
  state.world.airports = books
  for (const airline of state.airlines) if (airline.stakes?.length) {
    airline.stakes = airline.stakes.map((s) => ({ ...s, valueK: s.lots * lotResale(state, s.city) }))
  }
}
