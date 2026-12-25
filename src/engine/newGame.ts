import { maxRouteFrequency } from './queries'
import { enableOperations } from './operations'
import { applyPlanningCommand } from './commands'
import { runRivalTurn } from './rivals'
import { pairKey } from '../data/cities'
import { RULES_VERSION, rulesOf } from './version'
import { getAircraftType } from '../data/aircraft'
import { CITIES, distanceKm, getCity } from '../data/cities'
import { AI_MIN_ROUTE_KM } from '../data/constants'
import { getEventDef } from '../data/events'
import { getScenario, type AirlineSetup } from '../data/scenarios'
import { houseRuleFits, isHouseRule, type HouseRuleId } from '../data/houseRules'
import { isRivalry, RIVALRY, type Rivalry } from '../data/rivalry'
import { deriveStream } from './rng'
import type { Airline, GameState } from './types'

// Player customization at game start. Part of the replay: the same
// (scenario, seed, customization, commands) always reproduces the same game.
export interface PlayerSetup {
  name?: string
  hq?: string // city id; foothold slots are derived from it
  rivals?: Rivalry // rules 13: how hard the others push
  house?: HouseRuleId // what this airline has promised not to do
}

// A custom HQ replaces the scenario's authored footholds with a derived set:
// the three best nearby cities (close enough to reach with a starter fleet,
// far enough to clear the ground-competition demand band), strongest first.
// Deterministic — pure data, no RNG.
export function deriveFootholds(hq: string): Record<string, number> {
  const candidates = CITIES.filter((c) => {
    if (c.id === hq) return false
    const km = distanceKm(hq, c.id)
    return km >= AI_MIN_ROUTE_KM && km <= 3000
  })
    .map((c) => ({ id: c.id, mass: c.pop * 4 + c.biz * 3 + c.tour * 2, km: distanceKm(hq, c.id) }))
    .sort((a, b) => b.mass - a.mass || a.km - b.km || a.id.localeCompare(b.id))
    .slice(0, 3)
  const out: Record<string, number> = {}
  candidates.forEach((c, i) => {
    out[c.id] = i === 0 ? 4 : 2
  })
  return out
}

function makeAirline(id: number, setup: AirlineSetup, controller: 'player' | 'rival'): Airline {
  getCity(setup.hq) // validate data
  const airline: Airline = {
    id,
    name: setup.name,
    controller,
    personality: controller === 'player' ? 'player' : (setup.personality ?? 'balanced'),
    hq: setup.hq,
    cash: setup.cash,
    loans: [],
    fleet: [],
    orders: [],
    routes: [],
    slots: { [setup.hq]: setup.hqSlots, ...setup.extraSlots },
    slotRequests: [],
    servedUntil: {},
    fuelHedge: null,
    marketing: 0,
    insolventQuarters: 0,
    bankrupt: false,
    history: [],
    nextId: 1,
  }
  for (const type of setup.starterFleet) {
    getAircraftType(type) // validate data
    airline.fleet.push({ id: airline.nextId++, type, ageQuarters: 0, routeId: null, leased: false, cabin: 2 })
  }
  return airline
}

export function newGame(
  scenarioId: string,
  seed: string,
  player?: PlayerSetup,
  // Airline indices beyond 0 that are humans, for multiplayer. Part of game
  // identity: a replay must recreate the same controllers or the rival AI
  // would move airlines the humans owned.
  humanSeats?: readonly number[],
  rulesVersion = RULES_VERSION,
): GameState {
  rulesOf({ rulesVersion })
  const scenario = getScenario(scenarioId)
  // Customization overlays the scenario's authored player seat. A custom HQ
  // swaps the authored footholds for ones derived around the new home.
  let playerSetup: AirlineSetup = scenario.player
  if (player?.name !== undefined && player.name.trim() !== '') {
    playerSetup = { ...playerSetup, name: player.name.trim().slice(0, 40) }
  }
  if (player?.hq !== undefined && player.hq !== scenario.player.hq) {
    getCity(player.hq) // throws on unknown city
    playerSetup = { ...playerSetup, hq: player.hq, extraSlots: deriveFootholds(player.hq) }
  }
  const airlines = [makeAirline(0, playerSetup, 'player')]
  if (rulesVersion >= 2) {
    if (scenario.startingAgeQuarters) for (const ac of airlines[0]!.fleet) ac.ageQuarters = scenario.startingAgeQuarters
    if (scenario.startingDebtK) airlines[0]!.loans.push({ id: airlines[0]!.nextId++, principal: scenario.startingDebtK, annualRateBp: 600 })
  }
  // Multiplayer: extra HUMAN seats take over rival slots. A human-controlled
  // airline keeps its scenario identity (name, HQ, footholds) but the rival
  // AI never moves it — turn resolution only drives controller === 'rival'.
  const humans = new Set(humanSeats ?? [])
  scenario.rivals.forEach((r, i) =>
    airlines.push(makeAirline(i + 1, r, humans.has(i + 1) ? 'player' : 'rival')),
  )
  const rivalry = rulesVersion >= 13 && isRivalry(player?.rivals) ? player.rivals : undefined
  if (rivalry) for (const a of airlines) if (a.controller === 'rival') a.cash = Math.floor((a.cash * RIVALRY[rivalry].rivalCashBp) / 10000)
  const state: GameState = {
    ...(rivalry ? { rivalry } : {}),
    ...(isHouseRule(player?.house) && houseRuleFits(player.house, scenario) && humans.size === 0 ? { house: player.house } : {}),
    ...(rulesVersion > 1 ? { rulesVersion, contentVersion: 1 } : {}),
    scenario: scenarioId,
    seed,
    turn: 0,
    phase: 'planning',
    rng: {
      economy: deriveStream(seed, 'economy'),
      events: deriveStream(seed, 'events'),
      rivals: deriveStream(seed, 'rivals'),
      // Offers get their own stream so adding them cannot perturb the
      // world-event or rival draws the balance envelope is pinned to.
      offers: deriveStream(seed, 'offers'),
    },
    world: {
      economyBp: 10000,
      fuelBp: rulesVersion >= 2 ? (scenario.startingFuelBp ?? 10000) : 10000,
      events: (scenario.startingEvents ?? []).map((id) => ({ id, quartersLeft: getEventDef(id).durationQuarters, city: null, region: null })),
      usedMarket: [],
      indexHistory: [],
      offers: [],
      nextOfferId: 1,
    },
    airlines,
  }
  if (rulesVersion >= 2 && (!player?.hq || player.hq === scenario.player.hq)) {
    for (const route of scenario.startingRoutes ?? []) {
      const ac = airlines[0]!.fleet[route.aircraftIndex]!
      const result = applyPlanningCommand(state, 0, { type: 'open_route', from: route.from, to: route.to, aircraftId: ac.id, frequency: route.frequency })
      if (result.events.some((e) => e.type === 'command_rejected')) throw new Error(`Invalid starter route in ${scenario.id}`)
      airlines[0]!.servedUntil[pairKey(route.from, route.to)] = 0
    }
  }
  if (rulesVersion >= 3) {
    enableOperations(state)
    for (const a of state.airlines) for (const r of a.routes) r.frequency = Math.max(1, Math.min(r.frequency, maxRouteFrequency(a, r)))
  }
  // Rules 5: the world is already flying when the player arrives. Every
  // rival takes its opening planning turn now, so quarter one shows three
  // networks on the map, announced campaigns, and slot queues to beat —
  // instead of an empty world that fills in only after the first resolve.
  if (rulesVersion >= 5) {
    for (const a of state.airlines) if (a.controller === 'rival') runRivalTurn(state, a.id, [])
  }
  return state

}
