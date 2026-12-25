import { expect, test } from 'vitest'
import { applyCommand, endQuarter, newGame } from '../../engine'
import { boardRows, boardStatus } from '../DepartureBoard'

test('the board reads the same results the report does', () => {
  const start = newGame('jet_age', 'board')
  const airline = start.airlines[0]!
  const planned = applyCommand(start, { type: 'open_route', from: airline.hq, to: 'ORD', aircraftId: airline.fleet[0]!.id, frequency: 5 })
  const { state, events } = endQuarter(planned.state)
  const rows = boardRows(state, events, 0)
  expect(rows).toHaveLength(1)
  expect(rows[0]!.route).toContain('ORD')
  expect(rows[0]!.city).toMatch(/^[ -~]{1,13}$/)
  const r = events.find((e) => e.type === 'route_result' && e.airline === 0)!
  if (r.type !== 'route_result') throw new Error('no result')
  expect(rows[0]!.load).toBe(`${Math.round(r.loadFactorBp / 100)}%`)
})

test('status never dresses up a losing route, and fits its flaps', () => {
  expect(boardStatus({ loadFactorBp: 9900, revenue: 10, cost: 20 })).toEqual({ status: 'LOSS', tone: 'warn' })
  for (const lf of [0, 5000, 7500, 9500, 10000]) expect(boardStatus({ loadFactorBp: lf, revenue: 2, cost: 1 }).status.length).toBeLessThanOrEqual(10)
})
