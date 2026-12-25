// Buying a rival. A failing one is a rescue: the price is its worth plus the
// lawyers (rules 1). Rules 11 adds the merger: a healthy, smaller rival that
// has come to like you will sell too, for its worth, years of its earnings and
// a premium its owner's temperament sets. One function answers both the
// command and the screen, so a price shown is a price honoured.
import { careerQuarters } from './encore'
import { distanceKm } from '../data/cities'
import {
  BASE_COST_K, BASE_MIN_KM, BASE_MIN_ROUTES, ENTRANT_GRACE_QUARTERS, MERGER_CLOSING_QUARTERS, MERGER_EARNINGS_QUARTERS, MERGER_GAP_QUARTERS,
  MERGER_SHARE_MAX_BP, TAKEOVER_BASE_K, TAKEOVER_PREMIUM_BP,
} from '../data/constants'
import { MERGER_TERMS } from '../data/pacts'
import { type RivalPersonality } from '../data/scenarios'
import { partnerEase } from './executives'
import { routesTouching } from './bases'
import { standingOf } from './pacts'
import { netWorth } from './queries'
import type { Airline, GameState } from './types'

export interface TakeoverQuote {
  ok: boolean
  kind: 'rescue' | 'merger' | null // null: not on the table at all
  reason: string | null
  priceK: number
  needs: number // merger: the standing it takes
  shareBp: number // merger: the pair's share of everyone's passengers
}

const boardings = (a: Airline): number => (a.bankrupt ? 0 : a.history.at(-1)?.pax ?? 0)

export function mergerPrice(target: Airline): number {
  const year = target.history.slice(-4)
  const earned = year.length ? Math.floor(year.reduce((n, h) => n + h.profit, 0) / year.length) : 0
  const worth = Math.max(0, netWorth(target)) + Math.max(0, earned) * MERGER_EARNINGS_QUARTERS
  const terms = MERGER_TERMS[target.personality as RivalPersonality] ?? MERGER_TERMS.balanced
  return Math.max(TAKEOVER_BASE_K, Math.floor((worth * terms.premiumBp) / 10000))
}

export function takeoverQuote(state: GameState, seat: number, targetId: number): TakeoverQuote {
  const airline = state.airlines[seat]!, target = state.airlines[targetId], rules = state.rulesVersion ?? 1
  const no = (reason: string, rest: Partial<TakeoverQuote> = {}): TakeoverQuote => ({ ok: false, kind: null, reason, priceK: 0, needs: 0, shareBp: 0, ...rest })
  if (!target || targetId === seat) return no('no such rival')
  if (target.controller === 'player') return no('the player cannot be acquired — beat them in the race')
  if (target.bankrupt) return no('nothing left to buy — they liquidated')
  // Only DISTRESSED rivals sell cheap: insolvent last quarter, or worth a
  // quarter of the acquirer or less. Rules 7: small is not failing — the size
  // clause also needs a losing quarter, or every entrant becomes a farm for
  // the leader.
  const worth = netWorth(target), lastProfit = target.history.at(-1)?.profit ?? 0
  const distressed = target.insolventQuarters >= 1 || (worth * 4 <= netWorth(airline) && (rules < 7 || lastProfit <= 0))
  const young = target.enteredTurn !== undefined && state.turn - target.enteredTurn < ENTRANT_GRACE_QUARTERS ? state.turn - target.enteredTurn : null
  if (distressed) {
    // Rules 6: a newly capitalized entrant is not a distressed asset, for
    // anyone — the grace period used to live only in the bots' policy.
    if (rules >= 6 && young !== null) return no(`they launched ${young} quarter${young === 1 ? '' : 's'} ago — new carriers cannot be bought for ${ENTRANT_GRACE_QUARTERS} quarters`)
    const priceK = Math.max(TAKEOVER_BASE_K, Math.floor((Math.max(0, worth) * TAKEOVER_PREMIUM_BP) / 10000))
    if (airline.cash < priceK) return no(`insufficient cash — the deal costs ${priceK}`, { kind: 'rescue', priceK })
    return { ok: true, kind: 'rescue', reason: null, priceK, needs: 0, shareBp: 0 }
  }
  // Mergers are for the people at the table; rivals keep to rescues.
  if (rules < 11 || airline.controller !== 'player') return no('they are not for sale — too healthy to fold')
  const priceK = mergerPrice(target), needs = (MERGER_TERMS[target.personality as RivalPersonality] ?? MERGER_TERMS.balanced).needs - partnerEase(state, airline)
  const total = state.airlines.reduce((n, a) => n + boardings(a), 0)
  const shareBp = total > 0 ? Math.floor(((boardings(airline) + boardings(target)) * 10000) / total) : 10000
  const wait = (reason: string) => no(reason, { kind: 'merger', priceK, needs, shareBp })
  if (young !== null) return wait('it has only just started')
  if (state.turn + MERGER_CLOSING_QUARTERS >= careerQuarters(state)) return wait('the lawyers could not finish before the career ends')
  if (airline.mergedTurn !== undefined && state.turn - airline.mergedTurn < MERGER_GAP_QUARTERS) return wait(`your last merger needs ${MERGER_GAP_QUARTERS - (state.turn - airline.mergedTurn)} more quarters to settle`)
  if (worth >= netWorth(airline)) return wait('it is worth more than you are')
  if (standingOf(target, seat) < needs) return wait(`standing must reach ${needs}`)
  if (shareBp > MERGER_SHARE_MAX_BP) return wait(`competition authorities would block it: together you would carry ${Math.round(shareBp / 100)}% of all passengers`)
  if (airline.cash < priceK) return wait('insufficient cash')
  return { ok: true, kind: 'merger', reason: null, priceK, needs, shareBp }
}

// Its head office stays open under your name when it still earns its keep and
// you have room for one. Returns the city, or null when it closes.
export function inheritsBase(airline: Pick<Airline, 'hq' | 'bases' | 'routes'>, city: string): boolean {
  const bases = airline.bases ?? []
  if (bases.length >= BASE_COST_K.length || routesTouching(airline, city) < BASE_MIN_ROUTES) return false
  return [airline.hq, ...bases.map((b) => b.city)].every((c) => c !== city && distanceKm(c, city) >= BASE_MIN_KM)
}
