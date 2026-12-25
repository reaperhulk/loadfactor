// Scenario smoke: every scenario must be playable end to end by the bots and
// respect its era. The tight difficulty envelope lives in balance.test.ts and
// covers jet_age; new scenarios graduate there once tuned.

import { describe, expect, it } from 'vitest'
import { typesOnSale } from '../../data/aircraft'
import { RULES_VERSION } from '../version'
import { HEDGE_PREMIUM_PER_AIRCRAFT } from '../../data/constants'
import { distanceKm } from '../../data/cities'
import { SCENARIOS } from '../../data/scenarios'
import { runCareer } from '../../harness/simulate'
import { applyCommand, endQuarter, newGame } from '../index'
import { netWorth, objectiveScore } from '../queries'

describe('scenario smoke', () => {
  for (const scenario of SCENARIOS) {
    it(`${scenario.id}: starter fleets are on sale and rivals have personalities`, () => {
      const onSale = typesOnSale(scenario.startYear, RULES_VERSION).map((t) => t.id)
      for (const setup of [scenario.player, ...scenario.rivals]) {
        for (const type of setup.starterFleet) {
          expect(onSale, `${setup.name} starter ${type} on sale in ${scenario.startYear}`).toContain(type)
        }
      }
      const state = newGame(scenario.id, 'smoke')
      expect(state.airlines[0]!.personality).toBe('player')
      for (const rival of state.airlines.slice(1)) {
        expect(rival.personality).not.toBe('player')
      }
    })

    it(`${scenario.id}: the greedy bot plays the full window without bankruptcy`, () => {
      const result = runCareer(scenario.id, 'smoke-alpha', 'greedy', scenario.quarters)
      // Reaching the deadline means solvency held; the race verdict may be
      // either way on untuned scenarios.
      expect(result.summary.turn, `${scenario.id}: survived to the deadline`).toBe(scenario.quarters)
      expect(result.summary.routes).toBeGreaterThanOrEqual(2)
    })
  }
})

describe('era objectives (F3)', () => {
  it('every era exposes a distinct operational rule', () => {
    const ruleKeys = SCENARIOS.map((scenario) =>
      Object.keys(scenario.rules)
        .filter((key) => key !== 'blurb')
        .join(','),
    )
    expect(new Set(ruleKeys).size).toBe(SCENARIOS.length)
    for (const scenario of SCENARIOS) {
      expect(scenario.rules.blurb.length, `${scenario.id}: explains its rules twist`).toBeGreaterThan(20)
      expect(ruleKeys[SCENARIOS.indexOf(scenario)], `${scenario.id}: changes a mechanic`).not.toBe('')
    }
  })

  it('the Oil Crisis applies its authored hedge discount', () => {
    const state = newGame('oil_crisis', 'rules-hedge')
    const fleet = state.airlines[0]!.fleet.length
    const result = applyCommand(state, { type: 'hedge_fuel', quarters: 4 })
    const event = result.events.find((candidate) => candidate.type === 'fuel_hedged')
    expect(event?.type).toBe('fuel_hedged')
    if (event?.type === 'fuel_hedged') {
      expect(event.premium).toBe(
        Math.floor((HEDGE_PREMIUM_PER_AIRCRAFT * fleet * 4 * 6000) / 10000),
      )
    }
  })

  it('every scenario names a distinct, scoreable objective', () => {
    const kinds = SCENARIOS.map((s) => s.objective.kind)
    expect(new Set(kinds).size, 'six eras, six different questions').toBe(SCENARIOS.length)
    for (const s of SCENARIOS) {
      expect(s.objective.target, `${s.id}: has a bar`).toBeGreaterThan(0)
      expect(s.objective.blurb.length, `${s.id}: tells the player how to win`).toBeGreaterThan(20)
      // Scoring a fresh airline must never throw and must start neutral.
      const fresh = newGame(s.id, 'objective-seed').airlines[0]!
      expect(objectiveScore(fresh, s.objective.kind)).toBeGreaterThanOrEqual(0)
    }
  })

  it('objectiveScore reads the metric each era actually cares about', () => {
    const state = newGame('jet_age', 'score-seed')
    const a = state.airlines[0]!
    const zero = {
      fuel: 0, fees: 0, flightPay: 0, service: 0, salaries: 0, ownership: 0,
      maintenance: 0, admin: 0, slots: 0, overhead: 0, marketing: 0, interest: 0,
    }
    a.history.push(
      { turn: 0, cash: 0, revenue: 300, costs: 100, profit: 200, pax: 1000, transferPax: 400, capacity: 2000, netWorth: 50, breakdown: zero },
      { turn: 1, cash: 0, revenue: 300, costs: 100, profit: 150, pax: 500, transferPax: 100, capacity: 2000, netWorth: 90, breakdown: zero },
    )
    expect(objectiveScore(a, 'profit'), 'profit accumulates across the era').toBe(350)
    expect(objectiveScore(a, 'pax')).toBe(1500)
    expect(objectiveScore(a, 'transfer')).toBe(500)
    // 1500 pax over 4000 seats = 37.5% lifetime load factor.
    expect(objectiveScore(a, 'loadFactor')).toBe(3750)
    // Net worth is a balance-sheet reading, not a sum over history.
    expect(objectiveScore(a, 'netWorth')).toBe(netWorth(a))
  })

  it('counts passenger-kilometres, only where they are the objective', () => {
    const open = (s: ReturnType<typeof newGame>, to: string) => applyCommand(s, { type: 'open_route', from: s.airlines[0]!.hq, to, aircraftId: s.airlines[0]!.fleet[1]!.id, frequency: 1 }).state
    const flown = endQuarter(open(newGame('long_way_back', 'pkm'), 'SIN')).state, me = flown.airlines[0]!
    expect(me.routes[0]!.lastPax).toBeGreaterThan(0)
    expect(objectiveScore(me, 'distance')).toBe(Math.floor((me.routes[0]!.lastPax * distanceKm('SYD', 'SIN')) / 1_000_000))
    expect(endQuarter(newGame('jet_age', 'pkm')).state.airlines[0]!.history[0]).not.toHaveProperty('pkmM')
  })

  it('the Long Way Back opens with the world still grounded', () => {
    expect(newGame('long_way_back', 'slump').world.events).toEqual([{ id: 'travel_slump', quartersLeft: 4, city: null, region: null }])
    expect(newGame('lcc_wars', 'slump').world.events).toEqual([])
  })

  it('an airline that never flew a seat scores zero load factor rather than dividing by nothing', () => {
    const a = newGame('lcc_wars', 'empty-seed').airlines[0]!
    expect(objectiveScore(a, 'loadFactor')).toBe(0)
  })
})
