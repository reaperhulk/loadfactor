import { describe, expect, it } from 'vitest'
import { TITLE_FARES_BP, TITLES } from '../../data/titles'
import { botCommands } from '../../harness/bots'
import { recurringFinancials } from '../accounting'
import { applyCommand, endQuarter, newGame } from '../index'
import { checkInvariants } from '../invariants'
import { judgeTitles, titleBar, titleIncome, titlesHeld, titleScore } from '../titles'
import type { GameEvent, GameState } from '../types'

function play(quarters: number, rules?: number, seed = 'titles'): { state: GameState; events: GameEvent[] } {
  let state = newGame('jet_age', seed, undefined, undefined, rules)
  const events: GameEvent[] = []
  for (let q = 0; q < quarters; q++) {
    for (const c of botCommands(state, 'greedy')) state = applyCommand(state, c).state
    const r = endQuarter(state)
    state = r.state
    events.push(...r.events)
    checkInvariants(state)
  }
  return { state, events }
}

describe('rules 15 titles', () => {
  it('names holders as the first year closes, from what each airline flew', () => {
    expect(play(3).state.titles).toBeUndefined()
    const { state, events } = play(4)
    expect(events.filter((e) => e.type === 'title_won').length).toBe(Object.keys(state.titles!).length)
    for (const { id } of TITLES) {
      const held = state.titles![id]
      if (!held) continue
      expect(held.sinceTurn).toBe(4)
      expect(held.score).toBe(titleScore(state.airlines[held.airline]!, id))
      for (const a of state.airlines) {
        const score = titleScore(a, id)
        if (score !== null) expect(id === 'young' ? held.score <= score : held.score >= score).toBe(true)
      }
    }
  })

  it('leaves a title with its holder until it is clearly beaten', () => {
    const { state } = play(12)
    const holder = state.airlines[0]!, rival = state.airlines[1]!
    state.titles = { crowd: { airline: 0, score: 0, sinceTurn: 4 } }
    const carry = (a: typeof holder, pax: number) => a.routes.forEach((r, i) => { r.lastPax = i === 0 ? pax : 0 })
    for (const a of state.airlines) carry(a, 0)
    const judge = () => { const events: GameEvent[] = []; judgeTitles(state, events); return events.filter((e) => e.type === 'title_won' && e.title === 'crowd') }
    carry(holder, 100_000)
    carry(rival, titleBar('crowd', 100_000) - 1)
    expect(judge()).toEqual([])
    expect(state.titles.crowd).toEqual({ airline: 0, score: 100_000, sinceTurn: 4 })
    carry(rival, titleBar('crowd', 100_000))
    expect(judge()).toEqual([{ type: 'title_won', airline: 1, title: 'crowd', score: 102_001, from: 0 }])
    // A holder that stops flying loses it to whoever is left, or to nobody.
    carry(rival, 0)
    carry(holder, 0)
    judge()
    expect(state.titles.crowd).toBeUndefined()
  })

  it('gives the youngest fleet to the lowest age, four aircraft or more', () => {
    const { state } = play(16)
    const [a, b] = [state.airlines[0]!, state.airlines[1]!]
    const fleet = (n: number, age: number) => Array.from({ length: n }, (_, i) => ({ ...a.fleet[0]!, id: 900 + i, ageQuarters: age, routeId: null }))
    a.fleet = fleet(3, 0)
    expect(titleScore(a, 'young')).toBeNull()
    a.fleet = fleet(4, 10)
    b.fleet = fleet(4, 12)
    for (const other of state.airlines.slice(2)) other.fleet = []
    state.titles = {}
    judgeTitles(state, [])
    expect(state.titles!.young).toMatchObject({ airline: 0, score: 1000 })
  })

  it('pays each holder a little more on tickets, and says so in the books', () => {
    const { state } = play(20)
    const rich = state.airlines.find((a) => titlesHeld(state, a.id).length > 0)!
    const n = titlesHeld(state, rich.id).length
    expect(titleIncome(state, rich, 1_000_000)).toBe((1_000_000 * n * TITLE_FARES_BP) / 10000)
    const totals = { revenue: 500_000, cost: 100_000, fuel: 40_000, fees: 20_000, flightPay: 20_000, service: 20_000, pax: 1, transferPax: 0, capacity: 1 }
    const bare = { ...state, titles: {} }
    expect(recurringFinancials(state, rich, totals as never).revenue - recurringFinancials(bare, rich, totals as never).revenue).toBeGreaterThanOrEqual((500_000 * n * TITLE_FARES_BP) / 10000 - 1)
    const before = titlesHeld(state, 0).length
    const next = endQuarter(state).state.airlines[0]!.history.at(-1)!
    expect(next.titleIncome ?? 0).toBeGreaterThanOrEqual(before ? 1 : 0)
  })

  it('leaves careers begun under earlier rules alone', () => {
    const { state, events } = play(8, 14)
    expect(state.titles).toBeUndefined()
    expect(events.some((e) => e.type === 'title_won')).toBe(false)
  })
})
