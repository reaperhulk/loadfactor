import { describe, expect, it } from 'vitest'
import { AUCTION_EVERY, AUCTION_FROM_TURN, LOTS, getLot, type LotId } from '../../data/auctions'
import { botCommands } from '../../harness/bots'
import { applyCommand, endQuarter, newGame, type GameEvent, type GameState } from '..'
import { lotBp, lotIncome, lotWorth, rivalBid } from '../auctions'
import { forecastLot, forecastQuarter } from '../forecast'
import { projectQuarter } from '../turn'

type Sold = Extract<GameEvent, { type: 'lot_sold' }>
function flown(turns: number, rules = 18): { state: GameState; events: GameEvent[] } {
  let state = newGame('jet_age', 'hammer', undefined, undefined, rules)
  const events: GameEvent[] = []
  while (state.turn < turns) {
    for (const c of botCommands(state, 'greedy')) if (c.type !== 'place_bid') state = applyCommand(state, c).state
    const next = endQuarter(state)
    state = next.state
    events.push(...next.events)
  }
  return { state, events }
}
const { state: open } = flown(AUCTION_FROM_TURN)
const soldIn = (events: GameEvent[]) => events.find((e): e is Sold => e.type === 'lot_sold')!

describe('rules 18 auctions', () => {
  it('puts every lot up once before any repeats, and none before rules 18', () => {
    const seen = flown(AUCTION_FROM_TURN + AUCTION_EVERY * 4).events.flatMap((e) => (e.type === 'lot_posted' ? [e.lot] : []))
    expect([...seen].sort()).toEqual(LOTS.map((l) => l.id).sort())
    expect(flown(AUCTION_FROM_TURN + 1, 17).events.some((e) => e.type === 'lot_posted')).toBe(false)
  })

  it('takes one bid, changed or withdrawn until the quarter closes', () => {
    const { reserveK } = open.auction!, bid = (s: GameState, amountK: number) => applyCommand(s, { type: 'place_bid', amountK })
    for (const bad of [-1, 1.5, reserveK - 1, open.airlines[0]!.cash + 1]) expect(bid(open, bad).events[0]).toMatchObject({ type: 'command_rejected' })
    const sealed = bid(open, reserveK).state
    expect(sealed.airlines[0]!.cash).toBe(open.airlines[0]!.cash)
    expect(bid(sealed, reserveK + 5).state.airlines[0]!.sealedBidK).toBe(reserveK + 5)
    expect(bid(sealed, 0).state).toEqual(open)
    expect(bid(newGame('jet_age', 'hammer'), 100).events[0]).toMatchObject({ type: 'command_rejected' })
  })

  it('sells to the highest envelope, at what it says', () => {
    const top = Math.max(...open.airlines.map((a) => rivalBid(open, a)))
    expect(top).toBeGreaterThan(0)
    const won = endQuarter(applyCommand(open, { type: 'place_bid', amountK: top + 400 }).state), lost = endQuarter(open), sold = soldIn(won.events)
    expect(sold.winner).toBe(0)
    expect(sold.bids.map((b) => b.amountK)).toEqual([...sold.bids.map((b) => b.amountK)].sort((a, b) => b - a))
    expect(won.state.airlines[0]!.cash).toBe(lost.state.airlines[0]!.cash - top - 400)
    expect(won.state.airlines[0]!.lots).toMatchObject([{ lot: open.auction!.lot, fromTurn: open.turn + 1, paidK: top + 400 }])
    expect(won.state.airlines[0]!.sealedBidK).toBeUndefined()
    expect(soldIn(lost.events).winner).toBeGreaterThan(0)
    // A tie goes to the airline that sits first.
    expect(soldIn(endQuarter(applyCommand(open, { type: 'place_bid', amountK: top }).state).events).winner).toBe(0)
  })

  it('ignores a cheque that would bounce', () => {
    const sealed = structuredClone(open)
    sealed.airlines[0]!.sealedBidK = 9_000_000
    expect(soldIn(endQuarter(sealed).events).bids.some((b) => b.airline === 0)).toBe(false)
  })

  it('does what each lot says while it runs, and stops', () => {
    const holding = (id: LotId): GameState => ({ ...open, airlines: open.airlines.map((a) => a.id === 0 ? { ...a, lots: [{ lot: id, fromTurn: 0, untilTurn: open.turn + 1, paidK: 1, ...(id === 'mail' ? { payK: 321 } : {}) }] } : a) })
    const plain = forecastQuarter(open, 0).profit
    for (const { id, effect } of LOTS) {
      const state = holding(id), me = state.airlines[0]!
      expect(forecastQuarter(state, 0).profit, id).toBeGreaterThan(plain)
      expect(effect === 'income' ? lotIncome(state, me) : lotBp(state, me, effect)).toBe(effect === 'income' ? 321 : getLot(id).bp)
      const after = endQuarter(state)
      expect(after.state.airlines[0]!.lots).toBeUndefined()
      expect(after.events).toContainEqual({ type: 'lot_over', airline: 0, lot: id })
    }
    expect(forecastQuarter(holding('mail'), 0).profit - plain).toBe(321)
  })

  it('prices a lot the way the forecast does, near enough for a rival', () => {
    const { auction } = open, real = forecastLot(open, 0) - forecastQuarter(open, 0).profit, guess = lotWorth(open.airlines[0]!, getLot(auction!.lot), auction!.payK)
    expect(real).toBeGreaterThan(0)
    expect(guess).toBeGreaterThan(real / 4)
    expect(guess).toBeLessThan(real * 4)
  })

  it('leaves the sale out of an outlook, and survives a save in the middle', () => {
    const sealed = applyCommand(open, { type: 'place_bid', amountK: open.auction!.reserveK }).state, ahead = projectQuarter(sealed)
    expect(ahead.events.some((e) => e.type === 'lot_sold')).toBe(false)
    expect(ahead.state.airlines.some((a) => a.lots)).toBe(false)
    expect(endQuarter(JSON.parse(JSON.stringify(sealed)))).toEqual(endQuarter(sealed))
  })
})
