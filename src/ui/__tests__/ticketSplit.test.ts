import { describe, expect, it } from 'vitest'
import { applyCommand, newGame } from '../../engine'
import { botCommands } from '../../harness/bots'
import { ticketShares } from '../TicketSplit'

describe('the average ticket', () => {
  it('accounts for every cost bucket, to within rounding, in good quarters and bad', () => {
    let s = newGame('jet_age', 'ticket')
    for (let t = 0; t < 12; t++) {
      for (const c of botCommands(s, 'greedy')) s = applyCommand(s, c).state
      s = applyCommand(s, { type: 'end_quarter' }).state
      const q = s.airlines[0]!.history.at(-1)!
      if (q.pax === 0) continue
      const { fare, keep, parts } = ticketShares(q)
      expect(Math.abs(parts.reduce((n, p) => n + p.each, 0) + keep - fare)).toBeLessThanOrEqual(3)
      expect(Math.sign(keep)).toBe(Math.sign(q.profit))
    }
  })
})
