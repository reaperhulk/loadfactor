import { describe, expect, it } from 'vitest'
import { newGame, type GameState } from '../../engine'
import { ACHIEVEMENTS } from '../achievements'
import { awardYears, trophiesOf, yearAwards } from '../awards'

function books(rows: { profit: number; pax: number; capacity: number }[][]): GameState {
  const state = newGame('jet_age', 'awards')
  rows.forEach((quarters, id) => {
    state.airlines[id]!.history = quarters.map((q, turn) => ({ turn, cash: 0, revenue: 1000, costs: 1000 - q.profit, netWorth: 0, breakdown: {} as never, ...q }))
  })
  state.airlines.length = rows.length
  state.turn = Math.max(...rows.map((r) => r.length))
  return state
}
const year = (profit: number, pax: number, capacity: number, n = 4) => Array.from({ length: n }, () => ({ profit, pax, capacity }))

describe('annual awards', () => {
  it('gives each prize to the airline whose books earned it', () => {
    const awards = yearAwards(books([year(50, 900, 1000), year(80, 700, 900)]), 0)
    expect(awards.map((a) => [a.id, a.airline])).toEqual([['profit', 1], ['pax', 0], ['load', 0]])
  })
  it('holds a prize back for ties, losses and airlines that missed part of the year', () => {
    expect(yearAwards(books([year(-5, 900, 1000), year(-9, 900, 1000)]), 0)).toEqual([])
    expect(yearAwards(books([year(5, 900, 1000), year(9, 700, 1000, 3)]), 0)).toEqual([])
  })
  it('growth needs a full year before it, and the cabinet adds up', () => {
    const state = books([[...year(5, 100, 200), ...year(5, 300, 400)], [...year(9, 500, 600), ...year(9, 600, 700)]])
    expect(yearAwards(state, 0).some((a) => a.id === 'growth')).toBe(false)
    expect(yearAwards(state, 4).find((a) => a.id === 'growth')).toMatchObject({ airline: 0, detail: '200% more passengers than the year before' })
    expect(awardYears(state)).toHaveLength(2)
    expect(trophiesOf(state, 0).length + trophiesOf(state, 1).length).toBe(awardYears(state).flatMap((y) => y.awards).length)
    const prize = ACHIEVEMENTS.find((a) => a.id === 'first_prize')!
    const closed = [{ type: 'quarter_report', airline: 0 } as never]
    expect(prize.test(state, closed)).toBe(false)
    state.airlines[0]!.history.forEach((h) => { h.profit = 99 })
    expect(prize.test(state, closed)).toBe(true)
    expect(prize.test(state, [])).toBe(false)
  })
})
