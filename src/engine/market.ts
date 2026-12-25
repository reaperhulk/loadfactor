import { modernOperations, resolveOperations, type OperationsResult } from './operations'
import { resolveItineraries, type createItineraryPlanner, type MarketAudit, type MarketTrace, type PassengerSegment } from './itineraries'
// Route economics: the heart of the game (PLAN.md §2.2). Pure arithmetic plus
// stateless hash noise — no stream draws, so resolution order can never
// reshuffle another subsystem's randomness. Resolution has two phases:
// direct traffic on every contested pair, then connecting itineraries that
// fill spare seats across each airline's own network.

import { getAircraftType } from '../data/aircraft'
import { distanceKm, getCity, pairKey } from '../data/cities'
import { getScenario } from '../data/scenarios'
import {
  AIRCRAFT_ADMIN_PER_QUARTER,
  CABIN_WEIGHT,
  CREW_SALARY_BP_PER_QUARTER,
  CABIN_YIELD_BP,
  CABIN_YIELD_BP_V5,
  CONNECT_DETOUR_MAX_BP,
  CONNECT_FARE_DISCOUNT_BP,
  CONNECT_WILLING_BP,
  COST_INFLATION_BP_PER_QUARTER,
  CREW_COST_PER_BLOCK_HOUR,
  DEMAND_DIST_BANDS,
  DEMAND_GROWTH_BP_PER_QUARTER,
  DEMAND_GROWTH_LATE_BP_PER_QUARTER,
  DEMAND_GROWTH_TAPER_TURN,
  DEMAND_MASS_FLOOR,
  DEMAND_NOISE_SPREAD_BP,
  FARE_BASE,
  FARE_DEMAND_BP,
  FARE_LEVEL_PRICE_BP,
  FARE_LEVEL_WEIGHT,
  FARE_PER_100KM_FAR,
  FARE_PER_100KM_NEAR,
  FARE_TAPER_KM,
  FUEL_INFLATION_BP_PER_QUARTER,
  LANDING_FEE_BASE,
  LANDING_FEE_PER_SEAT,
  MARKETING_WEIGHT_BP_PER_LEVEL,
  OWNERSHIP_BP_PER_QUARTER,
  ROUTE_HISTORY_QUARTERS,
  ROUTE_MEMORY_QUARTERS,
  ROUTE_SPOOL_BP,
  SEASON_TOUR_BP_PER_POINT,
  SERVICE_COST_PER_PAX,
  TRANSFER_HANDLING_PER_PAX,
  SERVICE_LEVEL_WEIGHT,
  CABIN_SEGMENT_APPEAL_BP,
  DEBUT_APPEAL_BP,
  WEEKS_PER_QUARTER,
  SERVICE_YIELD_BP_V6,
  SERVICE_YIELD_BP_V7,
  SERVICE_YIELD_BY_SEGMENT_V7,
  CABIN_YIELD_BY_SEGMENT_V7,
} from '../data/constants'
import { execValue } from './executives'
import { capacityDealKind, dealAppealBp, strikeCapacityBp } from './offers'
import { SEGMENTS } from './itineraries'
import { hashNoiseBp } from './rng'
import { allocateTrips, reputationAppealBp, roundTripsPerWeek } from './queries'
import { cityDemandModBp, debutAppealBp, effEconomyBp, effFuelBp } from './worldEvents'
import type { Airline, GameEvent, GameState, Route, OperationsSummary, RouteCostResult, RouteMarketResult } from './types'

function cityMass(cityId: string): number {
  const c = getCity(cityId)
  return c.pop * 4 + c.biz * 3 + c.tour * 2
}

function distBandFactor(km: number): number {
  for (const [maxKm, factor] of DEMAND_DIST_BANDS) {
    if (km <= maxKm) return factor
  }
  return DEMAND_DIST_BANDS[DEMAND_DIST_BANDS.length - 1]![1]
}

// Era cost inflation multiplier (bp) at a given turn.
export function inflationBp(turn: number): number {
  return 10000 + COST_INFLATION_BP_PER_QUARTER * turn
}

export function fuelInflationBp(turn: number): number {
  return 10000 + FUEL_INFLATION_BP_PER_QUARTER * turn
}

// What one airframe of this type costs per quarter on a route of this length,
// $k, at today's fuel index and inflation — the shop's honest sticker. Mirrors
// resolveMarket's per-flight costs plus the fixed ownership stack from turn.ts.
export function estimateAircraftQuarterCost(state: GameState, typeId: string, km: number): number {
  const t = getAircraftType(typeId)
  if (km > t.rangeKm) return -1
  const rt = roundTripsPerWeek(typeId, km)
  const fuelBp = Math.floor(
    (effFuelBp(state.world) *
      fuelInflationBp(state.turn) *
      (getScenario(state.scenario).rules.playerFuelBp ?? 10000)) /
      100_000_000,
  )
  const weeklyFuel = Math.floor((rt * 2 * km * t.fuelPerKm * fuelBp) / 10000)
  const weeklyFees = rt * 2 * (LANDING_FEE_BASE + t.seats * LANDING_FEE_PER_SEAT)
  const weeklyCrewMin = rt * 2 * Math.floor((km * 60) / t.speedKmh)
  const weeklyCrew = Math.floor((weeklyCrewMin / 60) * CREW_COST_PER_BLOCK_HOUR)
  const inflated = Math.floor(((weeklyFees + weeklyCrew) * inflationBp(state.turn)) / 10000)
  const routeCost = Math.floor(((weeklyFuel + inflated) * WEEKS_PER_QUARTER) / 1000)
  const fixed =
    Math.floor((t.maintBase * inflationBp(state.turn)) / 10000) +
    Math.floor((t.price * OWNERSHIP_BP_PER_QUARTER) / 10000) +
    Math.floor((Math.floor((t.price * CREW_SALARY_BP_PER_QUARTER) / 10000) * inflationBp(state.turn)) / 10000) +
    Math.floor((AIRCRAFT_ADMIN_PER_QUARTER * inflationBp(state.turn)) / 10000)
  return routeCost + fixed
}

// Seats one airframe adds per week on the route (both directions).
export function estimateWeeklySeats(typeId: string, km: number): number {
  const t = getAircraftType(typeId)
  if (km > t.rangeKm) return 0
  return t.seats * roundTripsPerWeek(typeId, km) * 2
}

// One-way base fare in $, concave with distance.
export function baseFare(km: number): number {
  const near = Math.min(km, FARE_TAPER_KM)
  const far = Math.max(0, km - FARE_TAPER_KM)
  return FARE_BASE + Math.floor((near * FARE_PER_100KM_NEAR) / 100) + Math.floor((far * FARE_PER_100KM_FAR) / 100)
}

export function fareFor(km: number, fareLevel: number): number {
  return Math.floor((baseFare(km) * FARE_LEVEL_PRICE_BP[fareLevel + 2]!) / 10000)
}

// Rules 7: the service premium by passenger segment (bp).
export function segmentServiceYieldBp(state: Pick<GameState, 'rulesVersion'>, segment: PassengerSegment, serviceLevel: number): number {
  return (state.rulesVersion ?? 1) >= 7 ? SERVICE_YIELD_BY_SEGMENT_V7[segment][serviceLevel - 1]! : serviceYieldBp(state, serviceLevel)
}

// Rules 6: the product premium a service level earns per passenger (bp).
export function serviceYieldBp(state: Pick<GameState, 'rulesVersion'>, serviceLevel: number): number {
  const rules = state.rulesVersion ?? 1
  return rules >= 7 ? SERVICE_YIELD_BP_V7[serviceLevel - 1]! : rules >= 6 ? SERVICE_YIELD_BP_V6[serviceLevel - 1]! : 10000
}

// Seasonal demand multiplier for a city at a turn: tourism peaks in the
// city's summer quarter (Q3 north, Q1 south) and dips in its winter.
// Exported so the UI can annotate city dossiers honestly.
export function seasonalBp(cityId: string, turn: number): number {
  const c = getCity(cityId)
  const amp = c.tour * SEASON_TOUR_BP_PER_POINT
  const q = (turn % 4) + 1
  const peak = c.lat >= 0 ? 3 : 1
  const trough = c.lat >= 0 ? 1 : 3
  if (q === peak) return 10000 + amp
  if (q === trough) return 10000 - amp
  return 10000
}

// Total weekly pax demand on a city pair (both directions summed).
export function pairWeeklyDemand(state: GameState, a: string, b: string): number {
  const raw = cityMass(a) * cityMass(b) - DEMAND_MASS_FLOOR
  if (raw <= 0) return 0
  const km = distanceKm(a, b)
  let demand = Math.floor((raw * 100) / distBandFactor(km))
  demand = Math.floor((demand * effEconomyBp(state.world)) / 10000)
  const earlyTurns = Math.min(state.turn, DEMAND_GROWTH_TAPER_TURN)
  const lateTurns = Math.max(0, state.turn - DEMAND_GROWTH_TAPER_TURN)
  const growthBp =
    10000 + DEMAND_GROWTH_BP_PER_QUARTER * earlyTurns + DEMAND_GROWTH_LATE_BP_PER_QUARTER * lateTurns
  demand = Math.floor((demand * growthBp) / 10000)
  demand = Math.floor((demand * cityDemandModBp(state.world, a, getCity(a).region)) / 10000)
  demand = Math.floor((demand * cityDemandModBp(state.world, b, getCity(b).region)) / 10000)
  demand = Math.floor((demand * seasonalBp(a, state.turn)) / 10000)
  demand = Math.floor((demand * seasonalBp(b, state.turn)) / 10000)
  demand = Math.floor((demand * hashNoiseBp(state.seed, state.turn, pairKey(a, b), DEMAND_NOISE_SPREAD_BP)) / 10000)
  if (km >= 4000) {
    demand = Math.floor((demand * (getScenario(state.scenario).rules.longHaulDemandBp ?? 10000)) / 10000)
  }
  return demand
}

interface Entrant {
  airlineIdx: number
  route: Route
  weeklyRoundTrips: number
  weeklyCapacity: number // sellable seats, both directions, after cabin fits
  yieldBp: number // capacity-weighted cabin yield on revenue per pax
  debutBp: number // capacity-weighted new-type fanfare (rules 5)
  cabinAppeal?: Record<PassengerSegment, number> // capacity-weighted fit appeal per segment (rules 5)
  cabinYield?: Record<PassengerSegment, number> // capacity-weighted fit yield per segment (rules 7)
  weight: number // attractiveness for market-share split
}

// The attractiveness weight a route brings to a contested pair: schedule ×
// cabin appeal × fare posture × service. Zero when nothing flies. This is
// the exact number resolution splits share by — exported so the UI can show
// a pair battle honestly.
export function routeShareWeight(airline: Airline, route: Route): number {
  let cabinTripWeight = 0
  let capacity = 0
  for (const alloc of allocateTrips(airline, route)) {
    capacity += alloc.seats * alloc.trips * 2
    cabinTripWeight += alloc.trips * CABIN_WEIGHT[alloc.cabin - 1]!
  }
  if (capacity === 0) return 0
  return shareWeightFor(airline, cabinTripWeight, route.fareLevel, route.serviceLevel)
}

// The same weight from raw ingredients — lets a preview price a route that
// does not exist yet (the launch dialog's prospective schedule) without
// duplicating the formula it would drift from.
export function shareWeightFor(
  airline: Airline,
  cabinTripWeight: number,
  fareLevel: number,
  serviceLevel: number,
): number {
  const base = Math.floor(
    (cabinTripWeight * FARE_LEVEL_WEIGHT[fareLevel + 2]! * SERVICE_LEVEL_WEIGHT[serviceLevel - 1]!) / 100,
  )
  // Brand: marketing spend buys pair appeal on every route the airline flies.
  return Math.floor((base * (10000 + airline.marketing * MARKETING_WEIGHT_BP_PER_LEVEL)) / 10000)
}

// How much of its demand share a route actually attaches, by quarters flown.
// Re-entering a recently served pair skips the ramp entirely — the market
// remembers. Exported so the UI can show "ramping" honestly.
export function routeSpoolBp(airline: Airline, route: Route, turn: number): number {
  const flown = route.history.length
  if (flown >= ROUTE_SPOOL_BP.length) return 10000
  const last = airline.servedUntil[pairKey(route.from, route.to)]
  if (last !== undefined && turn - last <= ROUTE_MEMORY_QUARTERS) return 10000
  // Rules 12: a network planner fills new routes sooner.
  return Math.min(10000, (ROUTE_SPOOL_BP[flown] ?? 10000) + execValue(airline, 'launches'))
}

// Per-route weekly accumulator, finalized to quarterly numbers at the end.
// Cost components are tracked separately (inflation already applied) so the
// quarterly report can attribute every dollar; weeklyCost is their sum.
export interface RouteAcc {
  weeklyTrips: number
  segments?: Record<PassengerSegment, number>
  transferRevenue?: number
  airlineIdx: number
  route: Route
  km: number
  weeklyPax: number
  weeklyTransfer: number
  weeklyCapacity: number
  yieldBp: number // capacity-weighted cabin yield on revenue per pax
  debutBp?: number // capacity-weighted new-type fanfare (rules 5)
  cabinAppeal?: Record<PassengerSegment, number> // per-segment fit appeal, bp (rules 5)
  cabinYield?: Record<PassengerSegment, number> // per-segment fit yield, bp (rules 7)
  weeklyRevenue: number // $
  weeklyFuel: number // $
  weeklyFees: number // $
  weeklyFlightPay: number // $
  weeklyService: number // $
}

interface AirlineTotals {
  operations?: OperationsSummary
  revenue: number // $k per quarter
  cost: number // $k per quarter (route-level costs only)
  pax: number // per quarter
  transferPax: number // of which connected over a hub
  capacity: number // seats flown per quarter (the load-factor denominator)
  fuel: number // $k — route-cost components, summing to cost
  fees: number
  flightPay: number
  service: number
}

// Resolves every contested city pair, then routes connecting traffic over
// each airline's own network, writes each route's last* results, emits
// route_result events, and returns per-airline totals. Mutates state
// (callers clone at the entry point).
export function resolveMarket(state: GameState, events: GameEvent[], prepared?: Map<number, OperationsResult>, mode: 'forecast' | 'adverse' = 'forecast', trace?: MarketTrace[], itineraryPlanner?:ReturnType<typeof createItineraryPlanner>): AirlineTotals[] {
  const modern = modernOperations(state)
  const operations = prepared ?? new Map(modern ? state.airlines.filter(a => !a.bankrupt).map(a => [a.id, resolveOperations(state, a, mode)]) : [])
  const periodWeeks = modern ? WEEKS_PER_QUARTER : 1
  const multiplier = modern ? 1 : WEEKS_PER_QUARTER
  const tripsFor = (airline: Airline, route: Route) => modern ? operations.get(airline.id)?.allocations.get(route.id) ?? [] : allocateTrips(airline, route, state.turn)
  const totals: AirlineTotals[] = state.airlines.map(() => ({
    revenue: 0,
    cost: 0,
    pax: 0,
    transferPax: 0,
    capacity: 0,
    fuel: 0,
    fees: 0,
    flightPay: 0,
    service: 0,
  }))
  const marketFuelBp = effFuelBp(state.world)
  const rules = getScenario(state.scenario).rules
  const fuelBpFor = (idx: number): number => {
    const airline = state.airlines[idx]!
    const hedge = airline.fuelHedge
    const hedged = hedge !== null && hedge.quartersLeft > 0
    // A partial hedge (rules 6) blends the locked price with the market's.
    const base = !hedged ? marketFuelBp : hedge.coverBp === undefined ? hedge.bp
      : Math.floor((hedge.bp * hedge.coverBp + marketFuelBp * (10000 - hedge.coverBp)) / 10000)
    const playerFuelBp = airline.controller === 'player' ? (rules.playerFuelBp ?? 10000) : 10000
    return Math.floor((base * fuelInflationBp(state.turn) * playerFuelBp) / 100_000_000)
  }
  const inflBp = inflationBp(state.turn)

  // ---- Phase 1: direct traffic per contested pair ----
  const pairs = new Map<string, Entrant[]>()
  for (const airline of state.airlines) {
    if (airline.bankrupt) continue
    for (const route of airline.routes) {
      let weeklyRoundTrips = 0
      let weeklyCapacity = 0
      let yieldNum = 0 // Σ seats × cabin yield — capacity-weighted revenue/pax
      let debutNum = 0 // Σ seats × debut fanfare (rules 5)
      const modernCabin = (state.rulesVersion ?? 1) >= 5
      const cabinNum = { business: 0, leisure: 0, budget: 0 } // Σ seats × fit appeal per segment (rules 5)
      const cabinYieldNum = { business: 0, leisure: 0, budget: 0 } // Σ seats × fit yield per segment (rules 7)
      const segmentYield = (state.rulesVersion ?? 1) >= 7
      // Rules 5: an unsettled hub strike cancels a share of the trips at the
      // struck city. The operations pass already resolved the schedule, so
      // the cut lands on trips and seats here, in whole round trips.
      const strikeBp = (state.rulesVersion ?? 1) >= 5 ? strikeCapacityBp(state, airline.id, route.from, route.to) : 10000
      let struck = 0
      for (const alloc of tripsFor(airline, route)) {
        const trips = strikeBp === 10000 ? alloc.trips : Math.floor((alloc.trips * strikeBp) / 10000)
        struck += alloc.trips - trips
        weeklyRoundTrips += trips
        weeklyCapacity += alloc.seats * trips * 2
        yieldNum += alloc.seats * trips * 2 * (modernCabin ? CABIN_YIELD_BP_V5 : CABIN_YIELD_BP)[alloc.cabin - 1]!
        debutNum += alloc.seats * trips * 2 * debutAppealBp(state, alloc.type, DEBUT_APPEAL_BP)
        if (modernCabin) for (const segment of SEGMENTS) cabinNum[segment] += alloc.seats * trips * 2 * CABIN_SEGMENT_APPEAL_BP[segment][alloc.cabin - 1]!
        if (segmentYield) for (const segment of SEGMENTS) cabinYieldNum[segment] += alloc.seats * trips * 2 * CABIN_YIELD_BY_SEGMENT_V7[segment][alloc.cabin - 1]!
      }
      // Accepted world offers can lift a route's appeal (a capacity
      // commitment paying off once the Games actually land).
      const weight = (state.rulesVersion ?? 1) >= 2 ? 0 : Math.floor(
        (Math.floor(
          (routeShareWeight(airline, route) * dealAppealBp(state, airline.id, route.from, route.to)) / 10000,
        ) *
          reputationAppealBp(airline)) /
          10000,
      )
      if (struck > 0) {
        const city = strikeCapacityBp(state, airline.id, route.from, route.from) < 10000 ? route.from : route.to
        const airlift = capacityDealKind(state, airline.id, route.from, route.to) === 'airlift_contract'
        events.push({ type: airlift ? 'airlift_flown' : 'strike_hit', airline: airline.id, city, trips: struck * periodWeeks })
      }
      const yieldBp = weeklyCapacity === 0 ? 10000 : Math.floor(yieldNum / weeklyCapacity)
      const debutBp = weeklyCapacity === 0 ? 0 : Math.floor(debutNum / weeklyCapacity)
      const cabinAppeal = modernCabin && weeklyCapacity > 0
        ? { business: Math.floor(cabinNum.business / weeklyCapacity), leisure: Math.floor(cabinNum.leisure / weeklyCapacity), budget: Math.floor(cabinNum.budget / weeklyCapacity) }
        : undefined
      const cabinYield = segmentYield && weeklyCapacity > 0
        ? { business: Math.floor(cabinYieldNum.business / weeklyCapacity), leisure: Math.floor(cabinYieldNum.leisure / weeklyCapacity), budget: Math.floor(cabinYieldNum.budget / weeklyCapacity) }
        : undefined
      const key = pairKey(route.from, route.to)
      const list = pairs.get(key) ?? []
      list.push({ airlineIdx: airline.id, route, weeklyRoundTrips, weeklyCapacity, yieldBp, debutBp, ...(cabinAppeal ? { cabinAppeal } : {}), ...(cabinYield ? { cabinYield } : {}), weight })
      pairs.set(key, list)
    }
  }

  const accs = new Map<number, RouteAcc>() // route id → accumulator (ids are per-airline but unique enough with airlineIdx check; key on composite)
  const accKey = (airlineIdx: number, routeId: number): number => airlineIdx * 1_000_000 + routeId

  for (const key of [...pairs.keys()].sort()) {
    const entrants = pairs.get(key)!
    const first = entrants[0]!
    const { from, to } = first.route
    const km = distanceKm(from, to)
    let pax:number[]=[]
    if ((state.rulesVersion ?? 1) < 2) {
    const demand = pairWeeklyDemand(state, from, to) * periodWeeks

    // Split demand by attractiveness, shaped by fare elasticity (gouging
    // sheds pax even in a monopoly). Cap at capacity, then one spill pass.
    let totalWeight = 0
    for (const e of entrants) totalWeight += e.weight
    const attracted = entrants.map((e) => {
      if (totalWeight === 0) return 0
      let a = Math.floor((demand * e.weight) / totalWeight)
      a = Math.floor((a * FARE_DEMAND_BP[e.route.fareLevel + 2]!) / 10000)
      if (e.route.fareLevel < 0) {
        a = Math.floor((a * (rules.discountDemandBp ?? 10000)) / 10000)
      }
      // Spool-up: young routes attach only part of their share until the
      // market learns them (monopoly or contested alike).
      a = Math.floor((a * routeSpoolBp(state.airlines[e.airlineIdx]!, e.route, state.turn)) / 10000)
      return a
    })
    pax = entrants.map((e, i) => Math.min(attracted[i]!, e.weeklyCapacity))
    let unmet = 0
    let spare = 0
    for (let i = 0; i < entrants.length; i++) {
      unmet += attracted[i]! - pax[i]!
      spare += entrants[i]!.weeklyCapacity - pax[i]!
    }
    if (unmet > 0 && spare > 0) {
      const spill = Math.min(unmet, spare)
      for (let i = 0; i < entrants.length; i++) {
        pax[i] = pax[i]! + Math.floor((spill * (entrants[i]!.weeklyCapacity - pax[i]!)) / spare)
      }
    }

    }

    for (let i = 0; i < entrants.length; i++) {
      const e = entrants[i]!
      const weeklyPax = (state.rulesVersion ?? 1) >= 2 ? 0 : pax[i]!
      const fare = fareFor(km, e.route.fareLevel)
      const airline = state.airlines[e.airlineIdx]!
      const fuelBp = fuelBpFor(e.airlineIdx)
      let weeklyFuel = 0
      let weeklyFees = 0
      let weeklyCrewMin = 0
      const strikeBp = (state.rulesVersion ?? 1) >= 5 ? strikeCapacityBp(state, e.airlineIdx, e.route.from, e.route.to) : 10000
      for (const alloc of tripsFor(airline, e.route)) {
        const t = getAircraftType(alloc.type)
        const trips = strikeBp === 10000 ? alloc.trips : Math.floor((alloc.trips * strikeBp) / 10000)
        weeklyFuel += Math.floor((trips * 2 * km * t.fuelPerKm * fuelBp) / 10000)
        // Fees bill the physical airframe, not the cabin fit.
        weeklyFees += trips * 2 * (LANDING_FEE_BASE + t.seats * LANDING_FEE_PER_SEAT)
        weeklyCrewMin += trips * 2 * Math.floor((km * 60) / t.speedKmh)
      }
      const weeklyCrew = Math.floor((weeklyCrewMin / 60) * CREW_COST_PER_BLOCK_HOUR)
      const weeklyService = weeklyPax * SERVICE_COST_PER_PAX[e.route.serviceLevel - 1]!
      // Each component inflates and floors separately so attribution sums
      // exactly — the breakdown IS the cost, not an approximation of it.
      accs.set(accKey(e.airlineIdx, e.route.id), {
        weeklyTrips: e.weeklyRoundTrips,
        airlineIdx: e.airlineIdx,
        route: e.route,
        km,
        weeklyPax,
        weeklyTransfer: 0,
        weeklyCapacity: e.weeklyCapacity,
        yieldBp: e.yieldBp,
        ...(e.debutBp > 0 ? { debutBp: e.debutBp } : {}),
        ...(e.cabinAppeal ? { cabinAppeal: e.cabinAppeal } : {}),
        ...(e.cabinYield ? { cabinYield: e.cabinYield } : {}),
        weeklyRevenue: Math.floor((weeklyPax * fare * e.yieldBp) / 10000),
        weeklyFuel,
        weeklyFees: Math.floor((weeklyFees * inflBp) / 10000),
        weeklyFlightPay: Math.floor((weeklyCrew * inflBp) / 10000),
        weeklyService: Math.floor((weeklyService * inflBp) / 10000),
      })
    }
  }

  let audits: Map<string, MarketAudit> | undefined
  if ((state.rulesVersion ?? 1) >= 2) {
    const audit = resolveItineraries(state, [...accs.values()], periodWeeks, trace, itineraryPlanner)
    if ((state.rulesVersion ?? 1) >= 6) audits = new Map(audit.map((a) => [a.pair, a]))
  } else {
  // ---- Phase 2: connecting itineraries over each airline's own network ----
  // A share of unserved O/D demand will take a one-stop over a hub if both
  // legs exist, the detour is tolerable, and spare seats remain. Connecting
  // pax pay each leg's fare at a through discount and ride standby priority:
  // strictly after direct demand.
  for (const airline of state.airlines) {
    // Adjacency over legs that actually flew this quarter.
    const legsAt = new Map<string, RouteAcc[]>()
    const legByPair = new Map<string, RouteAcc>()
    for (const route of airline.routes) {
      const acc = accs.get(accKey(airline.id, route.id))
      if (!acc || acc.weeklyCapacity === 0) continue
      for (const city of [route.from, route.to]) {
        const list = legsAt.get(city) ?? []
        list.push(acc)
        legsAt.set(city, list)
      }
      legByPair.set(pairKey(route.from, route.to), acc)
    }
    const served = [...legsAt.keys()].sort()
    for (let i = 0; i < served.length; i++) {
      for (let j = i + 1; j < served.length; j++) {
        const a = served[i]!
        const c = served[j]!
        if (legByPair.has(pairKey(a, c))) continue // direct service wins
        const direct = distanceKm(a, c)
        // Best hub: both legs exist, minimal total detour within tolerance.
        let best: { leg1: RouteAcc; leg2: RouteAcc; total: number } | null = null
        for (const leg1 of legsAt.get(a)!) {
          const b = leg1.route.from === a ? leg1.route.to : leg1.route.from
          if (b === c) continue
          const leg2 = legByPair.get(pairKey(b, c))
          if (!leg2) continue
          const total = leg1.km + leg2.km
          if (total * 10000 > direct * CONNECT_DETOUR_MAX_BP) continue
          if (best === null || total < best.total) best = { leg1, leg2, total }
        }
        if (best === null) continue
        const spare1 = best.leg1.weeklyCapacity - best.leg1.weeklyPax
        const spare2 = best.leg2.weeklyCapacity - best.leg2.weeklyPax
        if (spare1 <= 0 || spare2 <= 0) continue
        const connectionBp = airline.controller === 'player' ? (rules.connectionDemandBp ?? 10000) : 10000
        const willing = Math.floor(
          (pairWeeklyDemand(state, a, c) * CONNECT_WILLING_BP * connectionBp) / 100_000_000,
        )
        const take = Math.min(willing, spare1, spare2)
        if (take <= 0) continue
        for (const leg of [best.leg1, best.leg2]) {
          const legFare = Math.floor((fareFor(leg.km, leg.route.fareLevel) * CONNECT_FARE_DISCOUNT_BP) / 10000)
          const legService = Math.floor(
            (take * SERVICE_COST_PER_PAX[leg.route.serviceLevel - 1]! * inflBp) / 10000,
          )
          leg.weeklyPax += take
          leg.weeklyTransfer += take
          leg.weeklyRevenue += Math.floor((take * legFare * leg.yieldBp) / 10000)
          leg.weeklyService += legService
          // Transfer handling: the marginal cost of being a hub.
          leg.weeklyFees += Math.floor((take * TRANSFER_HANDLING_PER_PAX * inflBp) / 10000)
        }
      }
    }
  }

  }

  // ---- Finalize: quarterly numbers, state, events — stable order ----
  for (const airline of state.airlines) {
    for (const route of airline.routes) {
      const acc = accs.get(accKey(airline.id, route.id))
      if (!acc) continue
      const revenue = Math.floor((acc.weeklyRevenue * multiplier) / 1000)
      const q = (weekly: number) => Math.floor((weekly * multiplier) / 1000)
      const fuel = q(acc.weeklyFuel)
      const fees = q(acc.weeklyFees)
      const flightPay = q(acc.weeklyFlightPay)
      const service = q(acc.weeklyService)
      const cost = fuel + fees + flightPay + service
      const quarterPax = acc.weeklyPax * multiplier
      const transferPax = acc.weeklyTransfer * multiplier
      route.lastPax = quarterPax
      route.lastCapacity = acc.weeklyCapacity * multiplier
      route.lastLoadFactorBp =
        acc.weeklyCapacity === 0 ? 0 : Math.floor((acc.weeklyPax * 10000) / acc.weeklyCapacity)
      route.lastRevenue = revenue
      route.lastCost = cost
      route.lastTransferPax = transferPax
      if (acc.segments) {
        route.lastSegments = { business: acc.segments.business * multiplier, leisure: acc.segments.leisure * multiplier, budget: acc.segments.budget * multiplier }
        route.lastTransferRevenue = q(acc.transferRevenue ?? 0)
      }
      route.history.push({
        turn: state.turn,
        pax: quarterPax,
        transferPax,
        capacity: route.lastCapacity,
        loadFactorBp: route.lastLoadFactorBp,
        revenue,
        cost,
      })
      if (route.history.length > ROUTE_HISTORY_QUARTERS) route.history.shift()
      // Rules 6: keep the explanation beside the result.
      let market: RouteMarketResult | undefined
      let costParts: RouteCostResult | undefined
      if (audits) {
        const a = audits.get(pairKey(route.from, route.to))
        const demand = (a?.demand ?? 0) * multiplier, carried = (a?.carried ?? 0) * multiplier
        market = { demand, carried, own: quarterPax - transferPax, unserved: Math.max(0, demand - carried), full: route.lastLoadFactorBp >= 9500 }
        costParts = { fuel, fees, flightPay, service }
        route.lastMarket = market
        route.lastCostParts = costParts
      }
      totals[airline.id]!.revenue += revenue
      totals[airline.id]!.cost += cost
      totals[airline.id]!.pax += quarterPax
      totals[airline.id]!.transferPax += transferPax
      totals[airline.id]!.capacity += route.lastCapacity
      totals[airline.id]!.fuel += fuel
      totals[airline.id]!.fees += fees
      totals[airline.id]!.flightPay += flightPay
      totals[airline.id]!.service += service
      events.push({
        type: 'route_result',
        airline: airline.id,
        routeId: route.id,
        pax: quarterPax,
        capacity: route.lastCapacity,
        loadFactorBp: route.lastLoadFactorBp,
        transferPax,
        revenue,
        cost,
        ...(market ? { market } : {}),
        ...(costParts ? { costParts } : {}),
      })
    }
  }

  for (const airline of state.airlines) {
    const ops = operations.get(airline.id)?.summary
    if (!ops) continue
    // Estimate passengers whose scheduled seats were cancelled. These are
    // reported separately from the market's actually carried passengers.
    for (const r of ops.routes) {
      const route = airline.routes.find(route => route.id === r.routeId)!
      const seats = allocateTrips(airline, route).reduce((n, a) => n + a.seats * a.trips * 2, 0)
      const demand = Math.min(seats, pairWeeklyDemand(state, route.from, route.to)) * WEEKS_PER_QUARTER
      ops.affectedPassengers += seats ? Math.floor(r.unservedSeats * demand / (seats * WEEKS_PER_QUARTER)) : 0
    }
    totals[airline.id]!.operations = ops
  }
  return totals
}
