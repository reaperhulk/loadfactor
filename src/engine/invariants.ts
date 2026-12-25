// Structural invariants that must hold after every engine call. Property tests
// hurl random command sequences at the engine and assert these; they are cheap
// enough to run after every step in the harness too.

import { isLandmark } from '../data/landmarks'
import { isAircraftType } from '../data/aircraft'
import { BASE_COST_K } from '../data/constants'
import { AIRPORT_LOTS, AIRPORT_MAX_CITIES } from '../data/airports'
import { EXEC_SEATS, isExecRole } from '../data/executives'
import { getProject, isProject } from '../data/projects'
import { isCity } from '../data/cities'
import { lotsSold } from './airports'
import { slotsHeld, slotsUsed } from './queries'
import type { GameState } from './types'

function assertInv(cond: boolean, message: string): asserts cond {
  if (!cond) throw new Error(`invariant violated: ${message}`)
}

export function checkInvariants(state: GameState): void {
  assertInv(Number.isSafeInteger(state.turn) && state.turn >= 0, 'turn is a non-negative integer')
  assertInv(['planning', 'won', 'lost'].includes(state.phase), 'phase is valid')
  assertInv(state.world.economyBp > 0 && state.world.fuelBp > 0, 'world indexes positive')

  const gifts = state.world.landmarks ?? []
  assertInv(new Set(gifts.map((l) => l.id)).size === gifts.length && new Set(gifts.map((l) => l.city)).size === gifts.length && gifts.every((l) => isLandmark(l.id) && isCity(l.city) && Number.isInteger(l.costK) && state.airlines[l.giver] !== undefined), 'one of each landmark, one to a city')
  for (const airline of state.airlines) {
    assertInv(Number.isSafeInteger(airline.cash), `airline ${airline.id} cash is an integer`)
    if (airline.operationsPolicy) {
      assertInv([0,500,1000,1500].includes(airline.operationsPolicy.reserveBp) && typeof airline.operationsPolicy.recovery === 'boolean', 'valid operations policy')
    }
    if (airline.standing) assertInv(airline.controller === 'rival' && airline.standing.every((n) => Number.isInteger(n) && n >= -100 && n <= 100), 'standing in range')
    if (airline.stakes) assertInv(airline.stakes.length <= AIRPORT_MAX_CITIES && new Set(airline.stakes.map((s) => s.city)).size === airline.stakes.length && airline.stakes.every((s) => isCity(s.city) && Number.isInteger(s.lots) && s.lots >= 1 && lotsSold(state, s.city) <= AIRPORT_LOTS && Number.isInteger(s.valueK) && s.valueK >= 0), 'airport shares within what is on sale')
    if (airline.lots) assertInv(airline.lots.length > 0 && airline.lots.every((l) => l.untilTurn > state.turn && l.fromTurn <= state.turn && Number.isInteger(l.paidK) && l.paidK > 0 && Number.isInteger(l.payK ?? 0)), 'lots won at auction are running')
    assertInv(airline.sealedBidK === undefined || (state.auction !== undefined && Number.isInteger(airline.sealedBidK) && airline.sealedBidK >= state.auction.reserveK), 'a sealed bid is for the open auction')
    if (airline.team) assertInv(airline.team.length <= EXEC_SEATS && new Set(airline.team.map((e) => e.role)).size === airline.team.length && airline.team.every((e) => isExecRole(e.role) && e.skill >= 1 && e.skill <= 3 && Number.isInteger(e.payK) && e.payK >= 0 && e.sinceTurn <= state.turn), 'team fills its seats once each')
    if (airline.bases) assertInv(airline.bases.length <= BASE_COST_K.length && new Set([airline.hq, ...airline.bases.map((b) => b.city)]).size === airline.bases.length + 1 && airline.bases.every((b) => isCity(b.city) && Number.isInteger(b.opensTurn)), 'bases are distinct cities within the limit')
    if (airline.projects) {
      for (const [id, stage] of Object.entries(airline.projects.built)) assertInv(isProject(id) && Number.isInteger(stage) && stage >= 1 && stage <= getProject(id).stages.length, 'project stage in range')
      const b = airline.projects.building
      assertInv(!b || (isProject(b.id) && b.stage === (airline.projects.built[b.id] ?? 0) + 1 && b.opensTurn > state.turn), 'project under construction is the next stage')
    }
    const routeIds = new Set(airline.routes.map((r) => r.id))
    assertInv(routeIds.size === airline.routes.length, `airline ${airline.id} route ids unique`)

    for (const route of airline.routes) {
      assertInv(isCity(route.from) && isCity(route.to), `route ${route.id} cities exist`)
      assertInv(route.from < route.to, `route ${route.id} pair is canonical`)
      assertInv(route.fareLevel >= -2 && route.fareLevel <= 2, `route ${route.id} fare level in range`)
      assertInv(
        Number.isInteger(route.frequency) && route.frequency >= 1,
        `route ${route.id} frequency is a positive integer`,
      )
      assertInv(route.serviceLevel >= 1 && route.serviceLevel <= 3, `route ${route.id} service level in range`)
      assertInv(
        route.lastLoadFactorBp >= 0 && route.lastLoadFactorBp <= 10000,
        `route ${route.id} load factor in [0, 10000]`,
      )
      assertInv(route.lastPax >= 0 && route.lastCapacity >= 0, `route ${route.id} pax/capacity non-negative`)
    }

    for (const ac of airline.fleet) {
      if (ac.operations) {
        const o = ac.operations
        assertInv(isCity(o.base), 'aircraft base exists')
        for (const n of [o.flightMinutes, o.cycles, o.sinceCheckMinutes, o.sinceCheckCycles, o.storedQuarters]) assertInv(Number.isSafeInteger(n) && n >= 0, 'aircraft wear uses non-negative integers')
        assertInv(Number.isSafeInteger(o.checkedTurn), 'check history uses integer turns')
        assertInv(o.checkStart === undefined ? o.checkEnd === undefined : Number.isSafeInteger(o.checkStart) && Number.isSafeInteger(o.checkEnd) && o.checkEnd! > o.checkStart, 'check interval valid')
        assertInv(o.repairUntil === undefined || Number.isSafeInteger(o.repairUntil), 'repair interval valid')
      }
      assertInv(isAircraftType(ac.type), `aircraft ${ac.id} type exists`)
      assertInv(ac.secondaryRouteId === undefined || (routeIds.has(ac.secondaryRouteId) && ac.routeId !== ac.secondaryRouteId), `aircraft ${ac.id} rotation valid`)
      assertInv(!ac.charter || (ac.reserve === true && ac.charter.untilTurn > state.turn), `aircraft ${ac.id} charter is running`)
      assertInv(!ac.reserve || ac.routeId === null, `aircraft ${ac.id} reserve is idle`)
      assertInv(ac.ageQuarters >= 0, `aircraft ${ac.id} age non-negative`)
      assertInv(ac.routeId === null || routeIds.has(ac.routeId), `aircraft ${ac.id} assigned to a real route`)
    }

    for (const loan of airline.loans) {
      assertInv(loan.principal > 0, `loan ${loan.id} principal positive`)
    }

    // A route consumes one slot at each endpoint; usage never exceeds holdings.
    const cities = new Set<string>()
    for (const r of airline.routes) {
      cities.add(r.from)
      cities.add(r.to)
    }
    for (const city of [...cities].sort()) {
      assertInv(
        slotsUsed(airline, city) <= slotsHeld(airline, city),
        `airline ${airline.id} slot usage at ${city} within holdings`,
      )
    }
  }
}
