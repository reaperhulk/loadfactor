import { isProject } from '../data/projects'
import { projectBlocked, startProject } from './projects'
import { isPact, STANDING_ACCEPT, STANDING_DECLINE, STANDING_INVADE, STANDING_MERGER, STANDING_SLOTS, STANDING_WITHDRAW } from '../data/pacts'
import { activePact, barredBy, breakPact, pactQuote, shiftStanding, signPact, slotSale } from './pacts'
import { inheritsBase, takeoverQuote } from './takeover'
import { aircraftOperations, enableOperations, maintenanceQuote, modernOperations, QUARTER_MINUTES, WEEK_MINUTES } from './operations'
import { exclusiveHolder, strikeDeal } from './offers'
// Planning-phase command validation and application, used identically by the
// player (via applyCommand) and rival policies (via turn.ts). Invalid commands
// reject with a command_rejected event — engine entry points never throw on
// user input.

import { baseBlocked, foundBase } from './bases'
import { getAircraftType, isAircraftType, typesOnSale } from '../data/aircraft'
import { distanceKm, getCity, isCity, pairKey } from '../data/cities'
import { getScenario } from '../data/scenarios'
import {
  CABIN_REFIT_COST_BP,
  HEDGE_MAX_QUARTERS,
  HEDGE_MIN_QUARTERS,
  HEDGE_PREMIUM_PER_AIRCRAFT,
  LEASE_BP_PER_QUARTER,
  MARKETING_MAX_LEVEL,
  MIN_ROUTE_KM,
  OFFER_FUEL_PREMIUM_BP,
  HEDGE_COVER_OPTIONS_BP,
  HEDGE_PREMIUM_BP_OF_FUEL_V6,
  ORDERS_PER_QUARTER_V6,
  OFFICIAL_CARRIER_DEMAND_BP_V6,
  HEDGE_HALF_COVER_PRICE_BP_V7,
} from '../data/constants'
import { buyLot, buyLotBlocked, lotsHeld, sellLot } from './airports'
import { houseBlocks } from './houseRules'
import { flyOn, flyOnBlocked } from './encore'
import { bidBlocked } from './auctions'
import { isLandmark } from '../data/landmarks'
import { giveLandmark, landmarkBlocked } from './landmarks'
import { answerBlocked, answerDilemma } from './dilemmas'
import { charterBlocked, takeCharter } from './charters'
import { dismissalCost, dismissExec, hireBlocked, answerBid, hireExec } from './executives'
import { fundTerminal, slotFee, slotQueue } from './slots'
import { canWithdrawOrder, ordersPlacedThisQuarter, orderRefund } from './orders'
import { effFuelBp, hedgeLockBpFor } from './worldEvents'
import {
  isGrounded,
  currentLoanRateBp,
  debtCeiling,
  findRoute,
  maxRouteFrequency,
  networkCities,
  resaleValue,
  roundTripsPerWeek,
  slotsFree,
  totalDebt,
  yearOf,
} from './queries'
import type { Airline, Command, GameEvent, GameState, OwnedAircraft } from './types'

interface Applied {
  events: GameEvent[]
}

function reject(airlineIdx: number, command: Command, reason: string): Applied {
  return { events: [{ type: 'command_rejected', airline: airlineIdx, command, reason }] }
}

// Rules 6: new-build delivery lines cap how much metal one quarter can buy.
function orderLineFull(state: GameState, airline: Airline): boolean {
  return (state.rulesVersion ?? 1) >= 6 && ordersPlacedThisQuarter(airline) >= ORDERS_PER_QUARTER_V6
}

// Rules 6 hedge premium ($k): a share of last quarter's fuel bill per quarter
// covered, scaled by the cover. A fleet that has not flown yet prices off the
// per-airframe legacy rate so the first quarter is not free.
export function hedgePremium(state: GameState, airline: Airline, quarters: number, coverBp: number): number {
  const lastFuel = airline.history[airline.history.length - 1]?.breakdown.fuel ?? 0
  let perQuarter = lastFuel > 0 ? Math.floor((lastFuel * HEDGE_PREMIUM_BP_OF_FUEL_V6) / 10000) : HEDGE_PREMIUM_PER_AIRCRAFT * airline.fleet.length
  const scenarioBp = getScenario(state.scenario).rules.hedgePremiumBp ?? 10000
  if ((state.rulesVersion ?? 1) >= 7) {
    // Rules 7: priced at the lock (an announced shock raises the premium
    // with it), and half cover costs more than half of full cover.
    const now = Math.max(1, effFuelBp(state.world))
    perQuarter = Math.floor((perQuarter * hedgeLockBpFor(state)) / now)
    const coverPrice = coverBp >= 10000 ? 10000 : HEDGE_HALF_COVER_PRICE_BP_V7
    return Math.floor((Math.floor((perQuarter * quarters * coverPrice) / 10000) * scenarioBp) / 10000)
  }
  return Math.floor((Math.floor((perQuarter * quarters * coverBp) / 10000) * scenarioBp) / 10000)
}

// Mutates `state` in place (callers clone at the entry point).
export function applyPlanningCommand(state: GameState, airlineIdx: number, command: Command, partOf?: Command): Applied {
  const airline = state.airlines[airlineIdx]
  if (!airline) return reject(airlineIdx, command, 'no such airline')
  if (command.type === 'fly_on') {
    const blocked = airlineIdx === 0 ? flyOnBlocked(state) : 'only a solo career can fly on'
    return blocked ? reject(airlineIdx, command, blocked) : { events: [flyOn(state)] }
  }
  if (state.phase !== 'planning') return reject(airlineIdx, command, 'game is over')
  if (airline.bankrupt) return reject(airlineIdx, command, 'airline is bankrupt')

  const promise = partOf ? null : houseBlocks(state, airline, command)
  if (promise) return reject(airlineIdx, command, promise)

  // Rules 14: an aircraft on charter takes no other orders until it is back.
  if ('aircraftId' in command && airline.fleet.some((a) => a.id === command.aircraftId && a.charter)) return reject(airlineIdx, command, 'that aircraft is out on charter')

  switch (command.type) {
    case 'take_charter': {
      if ((state.rulesVersion ?? 1) < 14) return reject(airlineIdx, command, 'requires rules 14')
      const blocked = charterBlocked(state, airline, command.job, command.aircraftId)
      if (blocked) return reject(airlineIdx, command, blocked)
      return { events: [takeCharter(state, airline, command.job, command.aircraftId)] }
    }
    case 'answer_dilemma': {
      if ((state.rulesVersion ?? 1) < 16) return reject(airlineIdx, command, 'requires rules 16')
      const blocked = answerBlocked(airline, command.option)
      if (blocked) return reject(airlineIdx, command, blocked)
      return { events: [answerDilemma(state, airline, command.option)] }
    }
    case 'order_replacement': {
      if ((state.rulesVersion ?? 1) < 2) return reject(airlineIdx, command, 'requires rules 2')
      const ac = airline.fleet.find((a) => a.id === command.aircraftId)
      if (!ac || !isAircraftType(command.aircraftType) || typeof command.leased !== 'boolean') return reject(airlineIdx, command, 'invalid replacement')
      if (airline.orders.some((o) => o.replacesAircraftId === ac.id)) return reject(airlineIdx, command, 'replacement already ordered')
      const type = getAircraftType(command.aircraftType)
      if (airline.routes.filter((r) => r.id === ac.routeId || r.id === ac.secondaryRouteId).some((r) => distanceKm(r.from, r.to) > type.rangeKm))
        return reject(airlineIdx, command, 'replacement lacks range for the rotation')
      const result = applyPlanningCommand(state, airlineIdx, { type: command.leased ? 'lease_aircraft' : 'order_aircraft', aircraftType: type.id }, command)
      if (!result.events.some((e) => e.type === 'command_rejected')) airline.orders[airline.orders.length - 1]!.replacesAircraftId = ac.id
      return result
    }
    case 'set_hub_mode': {
      if ((state.rulesVersion ?? 1) < 2) return reject(airlineIdx, command, 'requires rules 2')
      if (command.mode !== 'flexible' && command.mode !== 'banked') return reject(airlineIdx, command, 'invalid hub mode')
      airline.hubMode = command.mode
      return { events: [{ type: 'operations_changed', airline: airlineIdx, detail: `Connections: ${command.mode}` }] }
    }
    case 'set_rotation': {
      if ((state.rulesVersion ?? 1) < 2) return reject(airlineIdx, command, 'requires rules 2')
      const ac = airline.fleet.find((a) => a.id === command.aircraftId)
      if (!ac || ac.routeId === null) return reject(airlineIdx, command, 'assign a primary route first')
      if (command.secondaryRouteId === null) delete ac.secondaryRouteId
      else {
        const primary = findRoute(airline, ac.routeId)!
        const second = findRoute(airline, command.secondaryRouteId)
        if (!second || second.id === primary.id || ![primary.from, primary.to].some((c) => c === second.from || c === second.to))
          return reject(airlineIdx, command, 'rotation routes must share an airport')
        if (distanceKm(second.from, second.to) > getAircraftType(ac.type).rangeKm) return reject(airlineIdx, command, 'aircraft lacks range')
        if (Math.floor(roundTripsPerWeek(ac.type, distanceKm(second.from, second.to)) * 0.4) < 1)
          return reject(airlineIdx, command, 'not enough hours for a second route')
        ac.secondaryRouteId = second.id
      }
      return { events: [{ type: 'operations_changed', airline: airlineIdx, detail: 'Aircraft rotation updated: 60% primary, 40% secondary' }] }
    }
    case 'set_reserve': {
      if ((state.rulesVersion ?? 1) < 2) return reject(airlineIdx, command, 'requires rules 2')
      const ac = airline.fleet.find((a) => a.id === command.aircraftId)
      if (!ac || ac.routeId !== null || typeof command.reserve !== 'boolean') return reject(airlineIdx, command, 'reserve aircraft must be idle')
      ac.reserve = command.reserve
      return { events: [{ type: 'operations_changed', airline: airlineIdx, detail: command.reserve ? 'Aircraft placed on standby' : 'Aircraft released from standby' }] }
    }
    case 'upgrade_operations': {
      if ((state.rulesVersion ?? 1) < 2 || state.airlines.filter(a => a.controller === 'player').length !== 1)
        return reject(airlineIdx, command, 'upgrade is available in rules 2 solo careers')
      if (airline.operationsPolicy) return reject(airlineIdx, command, 'operations already upgraded')
      enableOperations(state)
      for (const a of state.airlines) for (const r of a.routes) r.frequency = Math.max(1, Math.min(r.frequency, maxRouteFrequency(a, r)))
      return { events: [{ type: 'operations_changed', airline: airlineIdx, detail: 'Operations upgraded: short repairs, reserve hours and scheduled checks. Earlier quarters retain their original rules.' }] }
    }
    case 'set_operations_policy': {
      if (!airline.operationsPolicy || ![0, 500, 1000, 1500].includes(command.reserveBp) || typeof command.recovery !== 'boolean')
        return reject(airlineIdx, command, 'invalid operations policy')
      airline.operationsPolicy = { reserveBp: command.reserveBp, recovery: command.recovery }
      for (const r of airline.routes) r.frequency = Math.max(1, Math.min(r.frequency, maxRouteFrequency(airline, r)))
      return { events: [{ type: 'operations_changed', airline: airlineIdx, detail: `Reserve hours: ${command.reserveBp / 100}%; paid recovery ${command.recovery ? 'enabled' : 'disabled'}. Schedules capped to available hours.` }] }
    }
    case 'set_aircraft_base': {
      const ac = airline.fleet.find(a => a.id === command.aircraftId)
      if (!airline.operationsPolicy || !ac || !isCity(command.city) || !(airline.slots[command.city] ?? 0))
        return reject(airlineIdx, command, 'choose an airport where you hold slots')
      if (ac.routeId !== null && airline.routes.filter(r => r.id === ac.routeId || r.id === ac.secondaryRouteId).some(r => r.from !== command.city && r.to !== command.city))
        return reject(airlineIdx, command, 'base must serve every assigned rotation')
      ac.operations = { ...aircraftOperations(airline, ac, state.turn), base: command.city }
      return { events: [{ type: 'operations_changed', airline: airlineIdx, detail: `Aircraft #${ac.id} based at ${command.city}` }] }
    }
    case 'cancel_maintenance': {
      const ac = airline.fleet.find(a => a.id === command.aircraftId)
      if (!airline.operationsPolicy || !ac?.operations || ac.operations.checkStart === undefined || ac.operations.checkStart < state.turn * QUARTER_MINUTES)
        return reject(airlineIdx, command, 'no upcoming check to cancel')
      delete ac.operations.checkStart; delete ac.operations.checkEnd
      return { events: [{ type: 'operations_changed', airline: airlineIdx, detail: 'Check booking cancelled; overdue checks are still scheduled automatically' }] }
    }
    case 'plan_maintenance': {
      if ((state.rulesVersion ?? 1) < 2) return reject(airlineIdx, command, 'requires rules 2')
      const ac = airline.fleet.find((a) => a.id === command.aircraftId)
      if (!ac || isGrounded(ac, state.turn)) return reject(airlineIdx, command, 'aircraft unavailable')
      if (airline.operationsPolicy) {
        const week = command.startWeek ?? 0
        const o = aircraftOperations(airline, ac, state.turn)
        if (!Number.isInteger(week) || week < 0 || week > 12) return reject(airlineIdx, command, 'start week must be 0..12')
        if (o.checkStart !== undefined && o.checkStart < state.turn * QUARTER_MINUTES) return reject(airlineIdx, command, 'check already in progress')
        const quote = maintenanceQuote(ac)
        const start = state.turn * QUARTER_MINUTES + week * WEEK_MINUTES
        ac.operations = { ...o, checkStart: start, checkEnd: start + quote.days * 1440 }
        return { events: [{ type: 'operations_changed', airline: airlineIdx, detail: `Check booked for week ${week + 1}: ${quote.days} days; $${quote.cost}k charged when work starts` }] }
      }
      if ((ac.maintainedUntil ?? 0) > state.turn) return reject(airlineIdx, command, 'aircraft is already covered by preventive maintenance')
      const cost = getAircraftType(ac.type).maintBase * 2
      if (airline.cash < cost) return reject(airlineIdx, command, 'insufficient cash')
      airline.cash -= cost
      ac.groundedUntil = state.turn + 1
      ac.maintainedUntil = state.turn + 9
      return { events: [{ type: 'operations_changed', airline: airlineIdx, detail: `Maintenance booked: $${cost}k, one quarter offline, eight quarters of reduced failure risk` }] }
    }
    case 'open_route': {
      const { from, to } = command
      if (!isCity(from) || !isCity(to) || from === to) return reject(airlineIdx, command, 'invalid city pair')
      const [a, b] = from < to ? [from, to] : [to, from]
      if (airline.routes.some((r) => r.from === a && r.to === b))
        return reject(airlineIdx, command, 'route already open')
      const km = distanceKm(a, b)
      if (km < MIN_ROUTE_KM) return reject(airlineIdx, command, 'route too short')
      // Airlines build networks: a new route must touch the HQ or a city
      // already served, never float disconnected.
      const network = networkCities(airline)
      if (!network.has(a) && !network.has(b))
        return reject(airlineIdx, command, 'route must connect to your network (touch your HQ or a served city)')
      if (slotsFree(airline, a) < 1) return reject(airlineIdx, command, `no free slots at ${a}`)
      if (slotsFree(airline, b) < 1) return reject(airlineIdx, command, `no free slots at ${b}`)
      if ((state.rulesVersion ?? 1) >= 5) {
        const holder = exclusiveHolder(state, a, b)
        if (holder && holder.id !== airlineIdx) return reject(airlineIdx, command, `${holder.name} holds exclusive bilateral rights on ${a}–${b}`)
      }
      if ((state.rulesVersion ?? 1) >= 9) {
        const partner = barredBy(state, airlineIdx, a, b)
        if (partner) return reject(airlineIdx, command, `your agreement with ${partner.name} keeps you off ${a}–${b}`)
      }
      // A route launches with a real schedule: one idle aircraft and a weekly
      // frequency that aircraft can actually fly at this distance.
      const aircraft = airline.fleet.find((ac) => ac.id === command.aircraftId)
      if (!aircraft) return reject(airlineIdx, command, 'no such aircraft')
      if (aircraft.routeId !== null) return reject(airlineIdx, command, 'aircraft is already assigned')
      if ((state.rulesVersion ?? 1) >= 2 && (aircraft.reserve || isGrounded(aircraft, state.turn))) return reject(airlineIdx, command, 'release standby or wait for maintenance before launching')
      if (getAircraftType(aircraft.type).rangeKm < km)
        return reject(airlineIdx, command, 'aircraft lacks the range for this route')
      const maxFreq = roundTripsPerWeek(aircraft.type, km)
      if (!Number.isInteger(command.frequency) || command.frequency < 1 || command.frequency > maxFreq)
        return reject(airlineIdx, command, `frequency must be 1..${maxFreq} for this aircraft`)
      const fareLevel = command.fareLevel ?? 0
      const serviceLevel = command.serviceLevel ?? 2
      if (!Number.isInteger(fareLevel) || fareLevel < -2 || fareLevel > 2)
        return reject(airlineIdx, command, 'fare level must be -2..2')
      if (!Number.isInteger(serviceLevel) || serviceLevel < 1 || serviceLevel > 3)
        return reject(airlineIdx, command, 'service level must be 1..3')
      const route = {
        id: airline.nextId++,
        from: a,
        to: b,
        fareLevel,
        serviceLevel,
        frequency: command.frequency,
        lastPax: 0,
        lastCapacity: 0,
        lastLoadFactorBp: 0,
        lastRevenue: 0,
        lastCost: 0,
        lastTransferPax: 0,
        history: [],
      }
      airline.routes.push(route)
      aircraft.routeId = route.id
      if (airline.operationsPolicy) route.frequency = Math.max(1, Math.min(route.frequency, maxRouteFrequency(airline, route)))
      delete aircraft.secondaryRouteId
      delete aircraft.reserve
      regard(state, airline, a, b, -STANDING_INVADE)
      return {
        events: [
          { type: 'route_opened', airline: airlineIdx, routeId: route.id, from: a, to: b },
          { type: 'aircraft_assigned', airline: airlineIdx, aircraftId: aircraft.id, routeId: route.id },
        ],
      }
    }

    case 'set_frequency': {
      const route = findRoute(airline, command.routeId)
      if (!route) return reject(airlineIdx, command, 'no such route')
      const max = maxRouteFrequency(airline, route)
      if (!Number.isInteger(command.frequency) || command.frequency < 1 || command.frequency > max)
        return reject(airlineIdx, command, `frequency must be 1..${max} with the assigned fleet`)
      route.frequency = command.frequency
      return {
        events: [{ type: 'frequency_set', airline: airlineIdx, routeId: route.id, frequency: route.frequency }],
      }
    }

    case 'close_route': {
      const route = findRoute(airline, command.routeId)
      if (!route) return reject(airlineIdx, command, 'no such route')
      for (const ac of airline.fleet) {
        if (ac.routeId === route.id) { ac.routeId = null; delete ac.secondaryRouteId }
        if (ac.secondaryRouteId === route.id) delete ac.secondaryRouteId
      }
      airline.routes = airline.routes.filter((r) => r.id !== route.id)
      if (route.history.length > 0) regard(state, airline, route.from, route.to, STANDING_WITHDRAW)
      // Market memory: a flown pair stays known for a while — re-entry
      // within the window skips the spool-up.
      if (route.history.length > 0) {
        airline.servedUntil[pairKey(route.from, route.to)] = state.turn
      }
      return { events: [{ type: 'route_closed', airline: airlineIdx, routeId: route.id }] }
    }

    case 'set_fare': {
      const route = findRoute(airline, command.routeId)
      if (!route) return reject(airlineIdx, command, 'no such route')
      if (!Number.isInteger(command.fareLevel) || command.fareLevel < -2 || command.fareLevel > 2)
        return reject(airlineIdx, command, 'fare level must be -2..2')
      route.fareLevel = command.fareLevel
      return { events: [{ type: 'fare_set', airline: airlineIdx, routeId: route.id, fareLevel: route.fareLevel }] }
    }

    case 'set_service': {
      const route = findRoute(airline, command.routeId)
      if (!route) return reject(airlineIdx, command, 'no such route')
      if (!Number.isInteger(command.serviceLevel) || command.serviceLevel < 1 || command.serviceLevel > 3)
        return reject(airlineIdx, command, 'service level must be 1..3')
      route.serviceLevel = command.serviceLevel
      return {
        events: [{ type: 'service_set', airline: airlineIdx, routeId: route.id, serviceLevel: route.serviceLevel }],
      }
    }

    case 'set_marketing': {
      if (!Number.isInteger(command.level) || command.level < 0 || command.level > MARKETING_MAX_LEVEL)
        return reject(airlineIdx, command, `marketing level must be 0..${MARKETING_MAX_LEVEL}`)
      airline.marketing = command.level
      return { events: [{ type: 'marketing_set', airline: airlineIdx, level: command.level }] }
    }

    case 'assign_aircraft': {
      const aircraft = airline.fleet.find((a) => a.id === command.aircraftId)
      if (!aircraft) return reject(airlineIdx, command, 'no such aircraft')
      if (command.routeId === null) {
        aircraft.routeId = null
        delete aircraft.secondaryRouteId
        return { events: [{ type: 'aircraft_assigned', airline: airlineIdx, aircraftId: aircraft.id, routeId: null }] }
      }
      const route = findRoute(airline, command.routeId)
      if (!route) return reject(airlineIdx, command, 'no such route')
      const km = distanceKm(route.from, route.to)
      if (getAircraftType(aircraft.type).rangeKm < km)
        return reject(airlineIdx, command, 'aircraft lacks the range for this route')
      aircraft.routeId = route.id
      delete aircraft.secondaryRouteId
      delete aircraft.reserve
      return {
        events: [{ type: 'aircraft_assigned', airline: airlineIdx, aircraftId: aircraft.id, routeId: route.id }],
      }
    }

    case 'order_aircraft': {
      if (!isAircraftType(command.aircraftType)) return reject(airlineIdx, command, 'unknown aircraft type')
      const type = getAircraftType(command.aircraftType)
      const year = yearOf(state)
      if (!typesOnSale(year, state.rulesVersion).some((t) => t.id === type.id))
        return reject(airlineIdx, command, `${type.name} is not on sale in ${year}`)
      if (airline.cash < type.price) return reject(airlineIdx, command, 'insufficient cash')
      if (orderLineFull(state, airline)) return reject(airlineIdx, command, `the manufacturers take at most ${ORDERS_PER_QUARTER_V6} new-build orders a quarter`)
      airline.cash -= type.price
      const order = { id: airline.nextId++, type: type.id, quartersLeft: type.deliveryQuarters, leased: false }
      airline.orders.push(order)
      return {
        events: [
          { type: 'aircraft_ordered', airline: airlineIdx, orderId: order.id, aircraftType: type.id, price: type.price },
        ],
      }
    }

    case 'withdraw_order':
    case 'cancel_order': {
      const order = airline.orders.find((o) => o.id === command.orderId)
      if (!order) return reject(airlineIdx, command, 'no such order')
      const withdraw = command.type === 'withdraw_order'
      if (withdraw && !canWithdrawOrder(order)) return reject(airlineIdx, command, 'full refund is only available for purchases ordered this quarter')
      // A distinct command preserves historical cancel_order outcomes in
      // existing saves/replays while allowing full refunds in those careers.
      const refund = orderRefund(order, withdraw)
      airline.orders = airline.orders.filter((o) => o.id !== order.id)
      airline.cash += refund
      return {
        events: [{ type: 'order_cancelled', airline: airlineIdx, orderId: order.id, refund }],
      }
    }

    case 'lease_aircraft': {
      if (!isAircraftType(command.aircraftType)) return reject(airlineIdx, command, 'unknown aircraft type')
      const type = getAircraftType(command.aircraftType)
      const year = yearOf(state)
      if (!typesOnSale(year, state.rulesVersion).some((t) => t.id === type.id))
        return reject(airlineIdx, command, `${type.name} is not on sale in ${year}`)
      const payment = Math.floor((type.price * LEASE_BP_PER_QUARTER) / 10000)
      if (airline.cash < payment) return reject(airlineIdx, command, 'insufficient cash for the first payment')
      if (orderLineFull(state, airline)) return reject(airlineIdx, command, `the lessors deliver at most ${ORDERS_PER_QUARTER_V6} new airframes a quarter`)
      // Leases deliver fast — the lessor has airframes on the ramp.
      const order = { id: airline.nextId++, type: type.id, quartersLeft: 1, leased: true }
      airline.orders.push(order)
      return {
        events: [
          {
            type: 'aircraft_leased',
            airline: airlineIdx,
            orderId: order.id,
            aircraftType: type.id,
            paymentPerQuarter: payment,
          },
        ],
      }
    }

    case 'buy_used': {
      const offer = state.world.usedMarket.find((o) => o.id === command.offerId)
      if (!offer) return reject(airlineIdx, command, 'that airframe is gone')
      if (airline.cash < offer.price) return reject(airlineIdx, command, 'insufficient cash')
      airline.cash -= offer.price
      state.world.usedMarket = state.world.usedMarket.filter((o) => o.id !== offer.id)
      const aircraft = {
        id: airline.nextId++,
        type: offer.type,
        ageQuarters: offer.ageQuarters,
        routeId: null,
        leased: false,
        cabin: 2,
      }
      airline.fleet.push(aircraft)
      return {
        events: [
          {
            type: 'used_bought',
            airline: airlineIdx,
            aircraftId: aircraft.id,
            aircraftType: aircraft.type,
            price: offer.price,
            ageQuarters: offer.ageQuarters,
          },
        ],
      }
    }

    case 'hedge_fuel': {
      if (
        !Number.isInteger(command.quarters) ||
        command.quarters < HEDGE_MIN_QUARTERS ||
        command.quarters > HEDGE_MAX_QUARTERS
      )
        return reject(airlineIdx, command, `hedge must run ${HEDGE_MIN_QUARTERS}..${HEDGE_MAX_QUARTERS} quarters`)
      // Rules 7: a running hedge can be replaced (its remaining quarters are
      // forfeited) — an expiring contract must not lock you out of the news.
      if (airline.fuelHedge !== null && (state.rulesVersion ?? 1) < 7) return reject(airlineIdx, command, 'a hedge is already running')
      if (airline.fleet.length === 0) return reject(airlineIdx, command, 'no fleet to hedge')
      if ((state.rulesVersion ?? 1) >= 6) {
        // Rules 6: the premium is a share of the fuel bill it covers, and the
        // desk can cover half the burn or all of it. The lock price has half
        // of any announced shock priced in — the market reads the news too.
        const coverBp = command.coverBp ?? 10000
        if (!HEDGE_COVER_OPTIONS_BP.includes(coverBp)) return reject(airlineIdx, command, `hedge cover must be one of ${HEDGE_COVER_OPTIONS_BP.map((c) => `${c / 100}%`).join(', ')}`)
        const premium = hedgePremium(state, airline, command.quarters, coverBp)
        if (airline.cash < premium) return reject(airlineIdx, command, 'insufficient cash')
        airline.cash -= premium
        const bp = hedgeLockBpFor(state)
        airline.fuelHedge = { bp, quartersLeft: command.quarters, coverBp }
        return { events: [{ type: 'fuel_hedged', airline: airlineIdx, bp, quarters: command.quarters, premium, coverBp }] }
      }
      if (command.coverBp !== undefined) return reject(airlineIdx, command, 'partial hedges require rules 6')
      const premium = Math.floor(
        (HEDGE_PREMIUM_PER_AIRCRAFT *
          airline.fleet.length *
          command.quarters *
          (getScenario(state.scenario).rules.hedgePremiumBp ?? 10000)) /
          10000,
      )
      if (airline.cash < premium) return reject(airlineIdx, command, 'insufficient cash')
      airline.cash -= premium
      const bp = effFuelBp(state.world)
      airline.fuelHedge = { bp, quartersLeft: command.quarters }
      return {
        events: [{ type: 'fuel_hedged', airline: airlineIdx, bp, quarters: command.quarters, premium }],
      }
    }

    case 'refit_cabin': {
      const aircraft = airline.fleet.find((a) => a.id === command.aircraftId)
      if (!aircraft) return reject(airlineIdx, command, 'no such aircraft')
      if (!Number.isInteger(command.cabin) || command.cabin < 1 || command.cabin > 3)
        return reject(airlineIdx, command, 'cabin must be 1..3')
      if (aircraft.cabin === command.cabin) return reject(airlineIdx, command, 'already in that cabin fit')
      const cost = Math.floor((getAircraftType(aircraft.type).price * CABIN_REFIT_COST_BP) / 10000)
      if (airline.cash < cost) return reject(airlineIdx, command, 'insufficient cash')
      airline.cash -= cost
      aircraft.cabin = command.cabin
      return {
        events: [
          { type: 'cabin_refit', airline: airlineIdx, aircraftId: aircraft.id, cabin: aircraft.cabin, cost },
        ],
      }
    }

    case 'sell_aircraft': {
      const aircraft = airline.fleet.find((a) => a.id === command.aircraftId)
      if (!aircraft) return reject(airlineIdx, command, 'no such aircraft')
      // Leased airframes go back to the lessor: no proceeds, no more payments.
      const proceeds = aircraft.leased ? 0 : resaleValue(aircraft.type, aircraft.ageQuarters)
      airline.fleet = airline.fleet.filter((a) => a.id !== aircraft.id)
      airline.cash += proceeds
      return { events: [{ type: 'aircraft_sold', airline: airlineIdx, aircraftId: aircraft.id, proceeds }] }
    }

    case 'accept_offer': {
      const offer = state.world.offers.find((o) => o.id === command.offerId)
      if (!offer) return reject(airlineIdx, command, 'that offer is no longer on the table')
      if (airlineIdx !== (offer.airline ?? 0)) return reject(airlineIdx, command, 'this offer belongs to another airline')
      if (airline.cash < offer.costK)
        return reject(airlineIdx, command, `not enough cash — this costs $${offer.costK}k up front`)
      // Rules 7: a production slot is a new-build order like any other.
      if (offer.kind === 'early_delivery' && (state.rulesVersion ?? 1) >= 7 && orderLineFull(state, airline))
        return reject(airlineIdx, command, `the manufacturers take at most ${ORDERS_PER_QUARTER_V6} new-build orders a quarter`)
      airline.cash -= offer.costK
      const events: GameEvent[] = [
        { type: 'offer_accepted', offerId: offer.id, kind: offer.kind, costK: offer.costK },
      ]
      // Immediate transactions leave no running deal behind.
      if (offer.kind === 'pact') {
        const other = state.airlines[offer.rival!]!
        if (other.bankrupt || activePact(state, airlineIdx, other.id, offer.pact)) return reject(airlineIdx, command, 'that offer is no longer on the table')
        events.push(signPact(state, airlineIdx, other.id, offer.pact!, 0))
        shiftStanding(other, airlineIdx, STANDING_ACCEPT)
      } else if (offer.kind === 'early_delivery' && offer.aircraftType) {
        const orderId = airline.nextId++
        airline.orders.push({ id: orderId, type: offer.aircraftType, quartersLeft: 1, leased: false, ...((state.rulesVersion ?? 1) >= 7 ? { early: true as const } : {}) })
        events.push({ type: 'aircraft_ordered', airline: airlineIdx, orderId, aircraftType: offer.aircraftType, price: offer.costK })
      } else if (offer.kind === 'launch_customer' && offer.aircraftType && offer.count) {
        const paidK = Math.floor(offer.costK / offer.count)
        for (let i = 0; i < offer.count; i++) {
          const orderId = airline.nextId++
          airline.orders.push({ id: orderId, type: offer.aircraftType, quartersLeft: offer.benefitFromTurn - state.turn, leased: false, launch: true, paidK })
          events.push({ type: 'aircraft_ordered', airline: airlineIdx, orderId, aircraftType: offer.aircraftType, price: paidK })
        }
      } else if (offer.kind === 'fleet_sale' && offer.aircraftType && offer.count) {
        for (let i = 0; i < offer.count; i++) {
          const ac: OwnedAircraft = { id: airline.nextId++, type: offer.aircraftType, ageQuarters: offer.ageQuarters ?? 0, routeId: null, leased: false, cabin: 2 }
          if (modernOperations(state)) ac.operations = aircraftOperations(airline, ac, state.turn)
          airline.fleet.push(ac)
          events.push({ type: 'used_bought', airline: airlineIdx, aircraftId: ac.id, aircraftType: ac.type, price: Math.floor(offer.costK / offer.count), ageQuarters: ac.ageQuarters })
        }
      } else if (offer.kind !== 'hub_strike') {
        // A settled strike is simply over; everything else runs as a deal.
        airline.deals = [
          ...(airline.deals ?? []),
          {
            offerId: offer.id,
            kind: offer.kind,
            city: offer.city,
            fromTurn: offer.benefitFromTurn,
            untilTurn: offer.untilTurn,
            upkeepK: offer.upkeepK,
            demandBonusBp: offer.demandBonusBp,
            ...(offer.pair ? { pair: offer.pair } : {}),
            // Rules 6 event deals: a region, a fee, a charter, a promotion.
            ...(offer.region ? { region: offer.region } : {}),
            ...(offer.incomeK ? { incomeK: offer.incomeK } : {}),
            ...(offer.capacityBp !== undefined ? { capacityBp: offer.capacityBp } : {}),
            ...(offer.kind === 'official_carrier' ? { demandBp: OFFICIAL_CARRIER_DEMAND_BP_V6 } : {}),
          },
        ]
      }
      // Slots land immediately; a fuel contract becomes the running hedge.
      if (offer.slots > 0 && offer.city !== null) {
        airline.slots[offer.city] = (airline.slots[offer.city] ?? 0) + offer.slots
        events.push({
          type: 'slots_granted',
          airline: airlineIdx,
          city: offer.city,
          slots: offer.slots,
          waited: 0,
        })
      }
      if (offer.kind === 'fuel_contract') {
        airline.fuelHedge = {
          bp: Math.floor((effFuelBp(state.world) * (10000 + OFFER_FUEL_PREMIUM_BP)) / 10000),
          quartersLeft: offer.untilTurn - state.turn,
        }
      }
      state.world.offers = state.world.offers.filter((o) => o.id !== offer.id)
      return { events }
    }

    case 'decline_offer': {
      const offer = state.world.offers.find((o) => o.id === command.offerId)
      if (!offer) return reject(airlineIdx, command, 'that offer is no longer on the table')
      if ((state.rulesVersion ?? 1) >= 2 && airlineIdx !== (offer.airline ?? 0)) return reject(airlineIdx, command, 'this offer belongs to another airline')
      state.world.offers = state.world.offers.filter((o) => o.id !== offer.id)
      // Refusing the ballot IS the strike: it starts with the quarter flown next.
      if (offer.kind === 'pact') shiftStanding(state.airlines[offer.rival!]!, airlineIdx, -STANDING_DECLINE)
      if (offer.kind === 'hub_strike') airline.deals = [...(airline.deals ?? []), strikeDeal(offer, state.turn)]
      return { events: [{ type: 'offer_declined', offerId: offer.id }] }
    }

    case 'acquire_rival': {
      const quote = takeoverQuote(state, airlineIdx, command.target)
      if (!quote.ok) return reject(airlineIdx, command, quote.reason!)
      const target = state.airlines[command.target]!, price = quote.priceK
      airline.cash -= price

      // Transfer the whole operation with fresh ids on the acquirer's
      // counter. Routes first (building the id map), then fleet with
      // routeId remapped; duplicate pairs fold into the acquirer's route
      // (their planes arrive unassigned).
      const routeIdMap = new Map<number, number | null>()
      let routesMoved = 0
      for (const r of target.routes) {
        if (airline.routes.some((mine) => mine.from === r.from && mine.to === r.to)) {
          routeIdMap.set(r.id, null)
          continue
        }
        const moved = { ...r, id: airline.nextId++, history: r.history.map((h) => ({ ...h })) }
        airline.routes.push(moved)
        routeIdMap.set(r.id, moved.id)
        routesMoved++
      }
      for (const ac of target.fleet) {
        const moved = { ...ac, id: airline.nextId++, routeId: ac.routeId === null ? null : (routeIdMap.get(ac.routeId) ?? null) }
        if (ac.secondaryRouteId !== undefined) {
          const secondary = routeIdMap.get(ac.secondaryRouteId)
          if (moved.routeId !== null && secondary != null) moved.secondaryRouteId = secondary
          else delete moved.secondaryRouteId
        }
        airline.fleet.push(moved)
      }
      for (const o of target.orders) {
        airline.orders.push({ ...o, id: airline.nextId++ })
      }
      for (const l of target.loans) {
        airline.loans.push({ ...l, id: airline.nextId++ })
      }
      for (const c of Object.keys(target.slots).sort()) {
        const n = target.slots[c] ?? 0
        if (n > 0) airline.slots[c] = (airline.slots[c] ?? 0) + n
      }
      for (const p of Object.keys(target.servedUntil).sort()) {
        airline.servedUntil[p] = Math.max(airline.servedUntil[p] ?? 0, target.servedUntil[p] ?? 0)
      }
      const boughtAircraft = target.fleet.length
      // The target folds into the acquirer: an empty shell, marked bankrupt
      // so standings, the race, and resolution all skip it. History stays
      // for the charts.
      target.bankrupt = true
      target.routes = []
      target.fleet = []
      target.orders = []
      target.loans = []
      target.slots = {}
      target.slotRequests = []
      delete target.slotInterest
      target.fuelHedge = null
      // Rules 6: the buyer takes the company, treasury included. Before, the
      // target's cash vanished — a takeover destroyed its whole balance.
      // Rules 7: an overdraft comes with the company too (rules 6 dropped it).
      const rules = state.rulesVersion ?? 1
      if (rules >= 7) airline.cash += target.cash
      else if (rules >= 6) airline.cash += Math.max(0, target.cash)
      target.cash = 0
      const more: GameEvent[] = []
      if (rules >= 11) {
        if (quote.kind === 'merger') {
          airline.mergedTurn = state.turn
          for (const other of state.airlines) if (other.controller === 'rival' && !other.bankrupt) shiftStanding(other, airlineIdx, -STANDING_MERGER)
        }
        target.soldTo = { airline: airlineIdx, turn: state.turn, priceK: price, merger: quote.kind === 'merger' }
        // Agreements and offers die with the company that made them.
        if (state.world.pacts) state.world.pacts = state.world.pacts.filter((p) => p.rival !== target.id && p.seat !== target.id)
        state.world.offers = state.world.offers.filter((o) => o.rival !== target.id)
        delete target.campaign
        delete target.bases
        if (inheritsBase(airline, target.hq)) {
          airline.bases = [...(airline.bases ?? []), { city: target.hq, opensTurn: state.turn }]
          more.push({ type: 'base_opened', airline: airlineIdx, city: target.hq })
        }
      }
      return {
        events: [
          {
            type: 'rival_acquired',
            airline: airlineIdx,
            target: command.target,
            price,
            aircraft: boughtAircraft,
            routes: routesMoved,
            ...(quote.kind === 'merger' ? { merger: true as const } : {}),
          },
          ...more,
        ],
      }
    }

    // Join a city's waiting list. The fee is committed now; the place is
    // served no earlier than next quarter, and only when capacity exists —
    // so joining a list that is longer than the pool is a legal, and
    // sometimes correct, bet on the airport's building programme.
    // Rules 6: pay the authority to open the city's next building programme
    // now. The funder takes the first slots; the rest serve the waiting list.
    case 'fund_terminal': {
      if ((state.rulesVersion ?? 1) < 6) return reject(airlineIdx, command, 'terminal funding requires rules 6')
      if (!isCity(command.city)) return reject(airlineIdx, command, 'unknown city')
      const funded = fundTerminal(state, airlineIdx, command.city)
      if (typeof funded === 'string') return reject(airlineIdx, command, funded)
      return { events: [funded] }
    }

    // Rules 9: the airline across the table.
    case 'propose_pact': {
      if (!isPact(command.pact)) return reject(airlineIdx, command, 'unknown agreement')
      const quote = pactQuote(state, airlineIdx, command.rival, command.pact)
      if (!quote.ok) return reject(airlineIdx, command, quote.reason!)
      return { events: [signPact(state, airlineIdx, command.rival, command.pact, quote.priceK)] }
    }
    case 'end_pact': {
      if (!activePact(state, airlineIdx, command.rival, command.pact)) return reject(airlineIdx, command, 'no such agreement')
      return { events: [breakPact(state, airlineIdx, command.rival, command.pact)] }
    }
    case 'buy_slots': {
      if (!isCity(command.city)) return reject(airlineIdx, command, 'unknown city')
      const sale = slotSale(state, airlineIdx, command.rival, command.city)
      if (!sale.ok) return reject(airlineIdx, command, sale.reason!)
      const seller = state.airlines[command.rival]!
      airline.cash -= sale.priceK
      seller.cash += sale.priceK
      seller.slots[command.city] = seller.slots[command.city]! - sale.slots
      if (seller.slots[command.city] === 0) delete seller.slots[command.city]
      airline.slots[command.city] = (airline.slots[command.city] ?? 0) + sale.slots
      shiftStanding(seller, airlineIdx, STANDING_SLOTS)
      return { events: [{ type: 'slots_bought', airline: airlineIdx, rival: seller.id, city: command.city, slots: sale.slots, priceK: sale.priceK }] }
    }

    // Rules 8: build something that is neither an aircraft nor a route.
    case 'start_project': {
      if ((state.rulesVersion ?? 1) < 8) return reject(airlineIdx, command, 'company projects require rules 8')
      if (!isProject(command.project)) return reject(airlineIdx, command, 'unknown project')
      const blocked = projectBlocked(state, airline, command.project)
      if (blocked) return reject(airlineIdx, command, blocked)
      return { events: [startProject(state, airline, command.project)] }
    }

    // Rules 19: leave a city something it will keep.
    case 'give_landmark': {
      if ((state.rulesVersion ?? 1) < 19) return reject(airlineIdx, command, 'landmarks require rules 19')
      if (!isLandmark(command.landmark)) return reject(airlineIdx, command, 'unknown landmark')
      const blocked = landmarkBlocked(state, airline, command.landmark, command.city)
      if (blocked) return reject(airlineIdx, command, blocked)
      return { events: [giveLandmark(state, airline, command.landmark, command.city)] }
    }

    // Rules 10: a second head office for a network one cannot run alone.
    case 'found_base': {
      if ((state.rulesVersion ?? 1) < 10) return reject(airlineIdx, command, 'second bases require rules 10')
      const blocked = baseBlocked(state, airline, command.city)
      if (blocked) return reject(airlineIdx, command, blocked)
      return { events: [foundBase(state, airline, command.city)] }
    }

    // Rules 13: a tenth of an airport company.
    case 'buy_airport': {
      if ((state.rulesVersion ?? 1) < 13) return reject(airlineIdx, command, 'airport shares require rules 13')
      if (!isCity(command.city)) return reject(airlineIdx, command, 'unknown city')
      const blocked = buyLotBlocked(state, airline, command.city)
      if (blocked) return reject(airlineIdx, command, blocked)
      return { events: [buyLot(state, airline, command.city)] }
    }

    case 'sell_airport': {
      if (!lotsHeld(airline, command.city)) return reject(airlineIdx, command, 'no shares there to sell')
      return { events: [sellLot(state, airline, command.city)] }
    }

    // Rules 12: the people who run it.
    case 'hire_exec': {
      if ((state.rulesVersion ?? 1) < 12) return reject(airlineIdx, command, 'a management team requires rules 12')
      const blocked = hireBlocked(state, airline, command.candidate)
      if (blocked) return reject(airlineIdx, command, blocked)
      return { events: [hireExec(state, airline, command.candidate)] }
    }

    case 'dismiss_exec': {
      const exec = airline.team?.find((e) => e.id === command.exec)
      if (!exec) return reject(airlineIdx, command, 'nobody by that name works here')
      if (airline.cash < dismissalCost(state, exec)) return reject(airlineIdx, command, 'insufficient cash')
      return { events: [dismissExec(state, airline, exec)] }
    }

    case 'place_bid': {
      const why = bidBlocked(state, airline, command.amountK)
      if (why) return reject(airlineIdx, command, why)
      if (command.amountK === 0) delete airline.sealedBidK
      else airline.sealedBidK = command.amountK
      return { events: [{ type: 'bid_placed', airline: airlineIdx, lot: state.auction!.lot, amountK: command.amountK }] }
    }

    case 'answer_bid': {
      const exec = airline.team?.find((e) => e.id === command.exec)
      if (!exec?.bid) return reject(airlineIdx, command, 'nobody has made them an offer')
      if (command.answer !== 'match' && command.answer !== 'release') return reject(airlineIdx, command, 'match the offer or release them')
      return { events: [answerBid(state, airline, exec, command.answer)] }
    }

    case 'request_slots': {
      if (!isCity(command.city)) return reject(airlineIdx, command, 'unknown city')
      const city = getCity(command.city)
      const fee = slotFee(city.id)
      if (airline.cash < fee) return reject(airlineIdx, command, 'insufficient cash')
      if (airline.slotRequests.some((r) => r.city === city.id))
        return reject(airlineIdx, command, 'already queued at this city')
      airline.cash -= fee
      airline.slotRequests.push({ city: city.id, fee, queuedTurn: state.turn })
      return {
        events: [
          {
            type: 'slot_requested',
            airline: airlineIdx,
            city: city.id,
            fee,
            queuePosition: slotQueue(state, city.id).findIndex((q) => q.airline === airlineIdx) + 1,
          },
        ],
      }
    }

    // Hand capacity back to the authority. No refund — the fee bought a
    // place in a line, not a deposit — but the quarterly rent stops, which
    // is the whole reason to do it. Slots in use by a route stay put.
    case 'release_slots': {
      if (!isCity(command.city)) return reject(airlineIdx, command, 'unknown city')
      if (!Number.isInteger(command.count) || command.count < 1)
        return reject(airlineIdx, command, 'invalid count')
      if (command.city === airline.hq) return reject(airlineIdx, command, 'the home base is not releasable')
      if (slotsFree(airline, command.city) < command.count)
        return reject(airlineIdx, command, 'those slots are in use')
      airline.slots[command.city] = (airline.slots[command.city] ?? 0) - command.count
      if (airline.slots[command.city] === 0) delete airline.slots[command.city]
      return {
        events: [{ type: 'slots_released', airline: airlineIdx, city: command.city, slots: command.count }],
      }
    }

    // Leave the list and take the fee back. The way out of a queue that is
    // going nowhere — the cost of the detour was the quarters, not the money.
    case 'cancel_slot_request': {
      if (!isCity(command.city)) return reject(airlineIdx, command, 'unknown city')
      const idx = airline.slotRequests.findIndex((r) => r.city === command.city)
      if (idx < 0) return reject(airlineIdx, command, 'not queued at this city')
      const [req] = airline.slotRequests.splice(idx, 1)
      airline.cash += req!.fee
      return {
        events: [
          { type: 'slot_request_cancelled', airline: airlineIdx, city: command.city, refund: req!.fee },
        ],
      }
    }

    case 'take_loan': {
      if (!Number.isInteger(command.amount) || command.amount <= 0)
        return reject(airlineIdx, command, 'invalid amount')
      if (totalDebt(airline) + command.amount > debtCeiling(airline))
        return reject(airlineIdx, command, 'over the debt ceiling')
      const annualRateBp = currentLoanRateBp(state)
      const loan = { id: airline.nextId++, principal: command.amount, annualRateBp }
      airline.loans.push(loan)
      airline.cash += command.amount
      return {
        events: [{ type: 'loan_taken', airline: airlineIdx, loanId: loan.id, amount: command.amount, annualRateBp }],
      }
    }

    case 'repay_loan': {
      const loan = airline.loans.find((l) => l.id === command.loanId)
      if (!loan) return reject(airlineIdx, command, 'no such loan')
      if (!Number.isInteger(command.amount) || command.amount <= 0)
        return reject(airlineIdx, command, 'invalid amount')
      const amount = Math.min(command.amount, loan.principal)
      if (airline.cash < amount) return reject(airlineIdx, command, 'insufficient cash')
      airline.cash -= amount
      loan.principal -= amount
      if (loan.principal === 0) airline.loans = airline.loans.filter((l) => l.id !== loan.id)
      return {
        events: [
          { type: 'loan_repaid', airline: airlineIdx, loanId: loan.id, amount, remaining: loan.principal },
        ],
      }
    }

    case 'end_quarter':
      // Resolved by endQuarter (see index.ts); reaching here is a caller bug.
      return reject(airlineIdx, command, 'end_quarter is not a planning command')
    // The Command union is closed in TypeScript, but multiplayer folds
    // commands that arrived over a LINK — arbitrary JSON. An unknown type
    // must reject like any other invalid command, not fall off the switch
    // and crash the receiver: "engine entry points never throw on user
    // input" includes input a hostile opponent authored.
    default:
      return reject(airlineIdx, command, 'unknown command')
  }
}

export function airlineOf(state: GameState, idx: number): Airline {
  const a = state.airlines[idx]
  if (!a) throw new Error(`no airline ${idx}`)
  return a
}

// Rules 9: every rival flying this pair notices you arrive, or leave.
function regard(state: GameState, airline: Airline, from: string, to: string, by: number): void {
  if ((state.rulesVersion ?? 1) < 9 || airline.controller !== 'player') return
  for (const rival of state.airlines) if (rival.controller === 'rival' && !rival.bankrupt && rival.routes.some((r) => r.from === from && r.to === to)) shiftStanding(rival, airline.id, by)
}
