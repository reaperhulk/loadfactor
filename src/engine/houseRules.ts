import { distanceKm, isCity } from '../data/cities'
import { DOZEN_TAILS, FAR_MIN_KM, NEAR_MAX_KM, type HouseRuleId } from '../data/houseRules'
import type { Airline, Command, GameState } from './types'

// Aircraft the airline has or has coming. A replacement takes a place that
// is already counted.
export function tailsHeld(airline: Airline): number {
  return airline.fleet.length + airline.orders.filter((o) => o.replacesAircraftId === undefined).length
}

function tooManyTails(state: GameState, airline: Airline, command: Command): boolean {
  const room = DOZEN_TAILS - tailsHeld(airline)
  if (command.type === 'order_aircraft' || command.type === 'lease_aircraft' || command.type === 'buy_used') return room < 1
  if (command.type === 'acquire_rival') return room < (state.airlines[command.target] ? tailsHeld(state.airlines[command.target]!) : 0)
  if (command.type !== 'accept_offer') return false
  const offer = state.world.offers.find((o) => o.id === command.offerId)
  return !!offer?.aircraftType && room < (offer.count ?? 1)
}

export function routeBreaksHouse(rule: HouseRuleId | undefined, home: string, from: string, to: string): string | null {
  if (rule === 'home' && from !== home && to !== home) return `house rule: every route touches ${home}`
  if (rule !== 'far' && rule !== 'near') return null
  const km = distanceKm(from, to)
  if (rule === 'far' && km < FAR_MIN_KM) return 'house rule: no route under 2,000 km'
  if (rule === 'near' && km > NEAR_MAX_KM) return 'house rule: no route over 2,500 km'
  return null
}

// Why the player's own promise forbids a command, or null. Rivals made none.
export function houseBlocks(state: GameState, airline: Airline, command: Command): string | null {
  if (!state.house || airline.id !== 0) return null
  if (state.house === 'cash') {
    if (command.type === 'take_loan') return 'house rule: no loans'
    if (command.type === 'lease_aircraft' || (command.type === 'order_replacement' && command.leased)) return 'house rule: no leases'
  }
  if (state.house === 'dozen' && tooManyTails(state, airline, command)) return 'house rule: twelve aircraft at most'
  if (command.type === 'open_route' && isCity(command.from) && isCity(command.to) && command.from !== command.to) return routeBreaksHouse(state.house, airline.hq, command.from, command.to)
  return null
}
