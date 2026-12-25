// Auctions (rules 18, data/auctions.ts). What comes up hashes from the seed.
// Bids open together when the quarter closes; the winner has the lot from the
// next one. Everything a rival writes down follows from its own books.
import { AUCTION_EVERY, AUCTION_FROM_TURN, AUCTION_MIN_QUARTERS, AUCTION_RESERVE_BP, LOTS, LOT_DEMAND_WORTH_BP, RIVAL_BID_CASH_BP, RIVAL_BID_FAVOURITE_BP, RIVAL_BID_LEAST_BP, RIVAL_BID_SPREAD_BP, getLot, type LotDef, type LotEffect } from '../data/auctions'
import { careerQuarters } from './encore'
import { fnv1a } from './rng'
import type { Airline, Auction, GameEvent, GameState, WonLot } from './types'

const roll = (state: Pick<GameState, 'seed'>, key: string) => {
  const x = fnv1a(`${state.seed}|auction|${key}`)
  return Math.imul(x ^ (x >>> 15), 2246822519) >>> 8
}

const running = (airline: Airline, turn: number): WonLot[] => (airline.lots ?? []).filter((l) => l.fromTurn <= turn && l.untilTurn > turn)
// What the lots an airline holds add to one figure, in basis points.
export function lotBp(state: Pick<GameState, 'turn'>, airline: Airline, effect: Exclude<LotEffect, 'income'>): number {
  return airline.lots ? running(airline, state.turn).reduce((sum, l) => sum + (getLot(l.lot).effect === effect ? getLot(l.lot).bp : 0), 0) : 0
}
// What a fair in town adds to every ticket on routes that touch home.
export function homeFareBp(state: Pick<GameState, 'turn' | 'airlines'>, seat: number, from: string, to: string): number {
  const airline = state.airlines[seat]!
  return airline.lots && (from === airline.hq || to === airline.hq) ? lotBp(state, airline, 'home') : 0
}
export const lotIncome = (state: Pick<GameState, 'turn'>, airline: Airline): number =>
  airline.lots ? running(airline, state.turn).reduce((sum, l) => sum + (l.payK ?? 0), 0) : 0

const share = (amount: number, bp: number): number => Math.floor((amount * bp) / 10000)
const salesOf = (airline: Airline, only: (city: string) => boolean = () => true): number =>
  airline.routes.reduce((sum, r) => sum + (only(r.from) || only(r.to) ? r.lastRevenue : 0), 0)

// What a lot is worth to one airline in one quarter, on the network it flew last.
export function lotWorth(airline: Airline, lot: LotDef, payK = 0): number {
  switch (lot.effect) {
    case 'income': return payK
    case 'fuel': return share(airline.history.at(-1)?.breakdown.fuel ?? 0, lot.bp)
    case 'fares': return share(salesOf(airline), lot.bp)
    case 'everywhere': return share(share(salesOf(airline), lot.bp), LOT_DEMAND_WORTH_BP)
    case 'home': return share(salesOf(airline, (city) => city === airline.hq), lot.bp)
  }
}
// Quarters the winner of the open auction would have it for.
export const lotQuarters = (state: GameState): number =>
  state.auction ? Math.min(getLot(state.auction.lot).quarters, careerQuarters(state) - state.turn - 1) : 0

// The bid in a rival's envelope, or 0 when it stays at home.
export function rivalBid(state: GameState, rival: Airline): number {
  const open = state.auction
  if (!open || rival.controller !== 'rival' || rival.bankrupt) return 0
  const lot = getLot(open.lot), keen = lot.likes === (rival.personality ?? 'balanced') ? RIVAL_BID_FAVOURITE_BP : 0
  // Half what it would do here, half what it would do for whoever needs it
  // most: nobody lets the leader have a thing cheaply.
  const most = Math.max(...state.airlines.filter((a) => !a.bankrupt).map((a) => lotWorth(a, lot, open.payK)))
  const worth = Math.floor((lotWorth(rival, lot, open.payK) + most) / 2) * lotQuarters(state)
  const bid = Math.min(share(worth, RIVAL_BID_LEAST_BP + keen + (roll(state, `${state.turn}|${rival.id}`) % RIVAL_BID_SPREAD_BP)), share(rival.cash, RIVAL_BID_CASH_BP))
  return bid >= open.reserveK ? bid : 0
}

export function bidBlocked(state: GameState, airline: Airline, amountK: number): string | null {
  if (!state.auction) return 'nothing is under the hammer'
  if (!Number.isInteger(amountK) || amountK < 0) return 'invalid bid'
  if (amountK === 0) return null // taking the envelope back
  if (amountK < state.auction.reserveK) return 'below the reserve'
  if (amountK > airline.cash) return 'insufficient cash'
  return null
}

function closeAuction(state: GameState, open: Auction, turn: number, events: GameEvent[]): void {
  const lot = getLot(open.lot)
  const bids = state.airlines.map((a) => ({
    airline: a.id,
    // A cheque the quarter has emptied the account behind is not a bid.
    amountK: a.controller === 'rival' ? rivalBid(state, a) : !a.bankrupt && (a.sealedBidK ?? 0) <= a.cash ? a.sealedBidK ?? 0 : 0,
  })).filter((b) => b.amountK > 0).sort((a, b) => b.amountK - a.amountK || a.airline - b.airline)
  const best = bids[0]
  if (best) {
    const winner = state.airlines[best.airline]!
    winner.cash -= best.amountK
    winner.lots = [...(winner.lots ?? []), { lot: lot.id, fromTurn: turn, untilTurn: Math.min(turn + lot.quarters, careerQuarters(state)), paidK: best.amountK, ...(open.payK ? { payK: open.payK } : {}) }]
  }
  events.push({ type: 'lot_sold', lot: lot.id, winner: best?.airline ?? null, bids })
}

// The start of `turn`: envelopes open, old lots run out, and maybe a new one
// goes on show. An outlook sees none of it but the ones running out.
export function runAuctions(state: GameState, turn: number, events: GameEvent[], outlook: boolean): void {
  if ((state.rulesVersion ?? 1) < 18) return
  const open = state.auction
  if (open && !outlook) closeAuction(state, open, turn, events)
  delete state.auction
  for (const airline of state.airlines) {
    delete airline.sealedBidK
    for (const l of airline.lots ?? []) if (l.untilTurn <= turn) events.push({ type: 'lot_over', airline: airline.id, lot: l.lot })
    if (airline.lots) {
      airline.lots = airline.lots.filter((l) => l.untilTurn > turn)
      if (airline.lots.length === 0) delete airline.lots
    }
  }
  if (outlook || turn < AUCTION_FROM_TURN || (turn - AUCTION_FROM_TURN) % AUCTION_EVERY !== 0) return
  const quarters = careerQuarters(state) - turn - 1
  if (quarters < AUCTION_MIN_QUARTERS) return
  // Every lot comes up once before any comes up again.
  const lot = LOTS[(roll(state, 'first') + ((turn - AUCTION_FROM_TURN) / AUCTION_EVERY) * 2) % LOTS.length]!
  const field = state.airlines.filter((a) => !a.bankrupt && a.routes.length > 0)
  if (field.length === 0) return
  const payK = lot.effect === 'income' ? Math.max(10, share(Math.floor(field.reduce((sum, a) => sum + salesOf(a), 0) / field.length), lot.bp)) : undefined
  const worth = Math.floor(field.reduce((sum, a) => sum + lotWorth(a, lot, payK), 0) / field.length) * Math.min(lot.quarters, quarters)
  state.auction = { lot: lot.id, reserveK: Math.max(50, share(worth, AUCTION_RESERVE_BP)), ...(payK ? { payK } : {}) }
  events.push({ type: 'lot_posted', lot: lot.id, reserveK: state.auction.reserveK })
}
