// Agreements between a human airline and its rivals (rules 9, data/pacts.ts).
// Answers are pure functions of public state, so the screen can show what a
// rival would say before you ask, and a replay always hears the same thing.
import { getCity, pairKey } from '../data/cities'
import {
  CARTEL_CHANCE_BP, CARTEL_FINE_BP, CODESHARE_DEMAND_BP, CODESHARE_MIN_CITIES, FARES_YIELD_BP, PACTS, PROPOSAL_EVERY_QUARTERS, PROPOSAL_REACH,
  SLOT_SALE_PREMIUM_BP, STANDING_BREAK, STANDING_CONTEST, STANDING_CONTEST_FLOOR, STANDING_CONTEST_MAX, STANDING_LIMIT, STANDING_OVERSHADOWED,
  STANDING_PACT, STANDING_PEACE_CAP, SWEETENER_MAX, SWEETENER_MIN_K, SWEETENER_REVENUE_DIVISOR, getPact, type PactKind,
} from '../data/pacts'
import { SLOTS_PER_GRANT } from '../data/constants'
import type { RivalPersonality } from '../data/scenarios'
import { inflationBp } from './market'
import { netWorth, slotsFree } from './queries'
import { fnv1a } from './rng'
import { partnerEase } from './executives'
import { slotFee } from './slots'
import type { Airline, GameEvent, GameState, Pact, WorldOffer } from './types'

const v9 = (state: Pick<GameState, 'rulesVersion'>): boolean => (state.rulesVersion ?? 1) >= 9

export const standingOf = (rival: Airline, seat: number): number => rival.standing?.[seat] ?? 0

export function shiftStanding(rival: Airline, seat: number, by: number): void {
  const next = [...(rival.standing ?? [])]
  while (next.length <= seat) next.push(0)
  next[seat] = Math.max(-STANDING_LIMIT, Math.min(STANDING_LIMIT, next[seat]! + by))
  rival.standing = next
}

const involves = (p: Pact, a: number, b: number): boolean => (p.seat === a && p.rival === b) || (p.seat === b && p.rival === a)

export function activePact(state: GameState, a: number, b: number, kind?: PactKind): Pact | null {
  return state.world.pacts?.find((p) => involves(p, a, b) && (kind === undefined || p.kind === kind)) ?? null
}

// A truce or a codeshare keeps each side out of the other's markets.
export function peaceBetween(state: GameState, a: number, b: number): Pact | null {
  return state.world.pacts?.find((p) => p.kind !== 'fares' && involves(p, a, b)) ?? null
}

// The partner whose pair this is, if an agreement bars opening it.
export function barredBy(state: GameState, seat: number, from: string, to: string): Airline | null {
  if (!state.world.pacts?.length) return null
  const key = pairKey(from, to)
  for (const p of state.world.pacts) {
    if (p.kind === 'fares' || (p.seat !== seat && p.rival !== seat)) continue
    const other = state.airlines[p.seat === seat ? p.rival : p.seat]!
    if (!other.bankrupt && other.routes.some((r) => pairKey(r.from, r.to) === key)) return other
  }
  return null
}

export function contestedPairs(a: Airline, b: Airline): string[] {
  const theirs = new Set(b.routes.map((r) => pairKey(r.from, r.to)))
  return a.routes.map((r) => pairKey(r.from, r.to)).filter((k) => theirs.has(k))
}

export function sharedCities(a: Airline, b: Airline): string[] {
  const theirs = new Set(b.routes.flatMap((r) => [r.from, r.to]))
  return [...new Set(a.routes.flatMap((r) => [r.from, r.to]))].filter((c) => theirs.has(c)).sort()
}

export interface PactQuote {
  ok: boolean
  reason: string | null // why not, in words that follow "No:"
  needs: number // standing it asks for today
  standing: number
  priceK: number // what covers the shortfall, 0 when none
}

export function pactQuote(state: GameState, seat: number, rivalId: number, kind: PactKind): PactQuote {
  const me = state.airlines[seat]!, rival = state.airlines[rivalId]
  const no = (reason: string, needs = 0, standing = 0): PactQuote => ({ ok: false, reason, needs, standing, priceK: 0 })
  if (!v9(state)) return no('agreements require rules 9')
  if (!rival || rival.controller !== 'rival' || rival.bankrupt || me.controller !== 'player' || me.bankrupt) return no('no such partner')
  const standing = standingOf(rival, seat)
  const asks = getPact(kind).needs
  // Rules 12: a head of partnerships is trusted before you are.
  const needs = (asks[rival.personality as RivalPersonality] ?? asks.balanced) - partnerEase(state, me) + (netWorth(me) > netWorth(rival) * 2 ? STANDING_OVERSHADOWED : 0)
  if (activePact(state, seat, rivalId, kind)) return no('already agreed', needs, standing)
  if (!me.routes.length || !rival.routes.length) return no('you both need to be flying first', needs, standing)
  if (kind === 'truce' && peaceBetween(state, seat, rivalId)) return no('your codeshare already keeps the peace', needs, standing)
  if (kind === 'codeshare' && sharedCities(me, rival).length < CODESHARE_MIN_CITIES) return no(`you need ${CODESHARE_MIN_CITIES} cities in common`, needs, standing)
  if (kind === 'fares' && contestedPairs(me, rival).length === 0) return no('you do not compete on any route', needs, standing)
  const gap = Math.max(0, needs - standing)
  const priceK = gap * pointPrice(state, me)
  if (gap > SWEETENER_MAX) return { ok: false, reason: `standing must reach ${needs - SWEETENER_MAX} before money can help`, needs, standing, priceK: 0 }
  if (me.cash < priceK) return { ok: false, reason: 'insufficient cash', needs, standing, priceK }
  return { ok: true, reason: null, needs, standing, priceK }
}

function pointPrice(state: GameState, me: Airline): number {
  const floor = Math.floor((SWEETENER_MIN_K * inflationBp(state.turn)) / 10000)
  return Math.max(floor, Math.floor((me.history.at(-1)?.revenue ?? 0) / SWEETENER_REVENUE_DIVISOR))
}

export function signPact(state: GameState, seat: number, rivalId: number, kind: PactKind, priceK: number): GameEvent {
  const untilTurn = state.turn + getPact(kind).quarters
  // A codeshare takes the place of the truce it grew out of.
  const others = (state.world.pacts ?? []).filter((p) => !(kind === 'codeshare' && p.kind === 'truce' && involves(p, seat, rivalId)))
  state.world.pacts = [...others, { kind, seat, rival: rivalId, fromTurn: state.turn, untilTurn }]
  const rival = state.airlines[rivalId]!, me = state.airlines[seat]!
  me.cash -= priceK
  rival.cash += priceK
  // Peace starts now: a raid already under way on this airline is called off.
  if (kind !== 'fares' && rival.campaign?.kind === 'raid' && rival.campaign.target === seat) delete rival.campaign
  return { type: 'pact_signed', airline: seat, rival: rivalId, pact: kind, untilTurn, priceK }
}

export function breakPact(state: GameState, seat: number, rivalId: number, kind: PactKind): GameEvent {
  state.world.pacts = state.world.pacts!.filter((p) => !(p.kind === kind && involves(p, seat, rivalId)))
  shiftStanding(state.airlines[rivalId]!, seat, -STANDING_BREAK)
  return { type: 'pact_ended', airline: seat, rival: rivalId, pact: kind, how: 'broken' }
}

// --- Slots, airline to airline ----------------------------------------------

export function slotSale(state: GameState, seat: number, rivalId: number, city: string): { ok: boolean; reason: string | null; slots: number; priceK: number } {
  const me = state.airlines[seat]!, rival = state.airlines[rivalId]
  const no = (reason: string, slots = 0, priceK = 0) => ({ ok: false, reason, slots, priceK })
  if (!v9(state)) return no('slot sales require rules 9')
  if (!rival || rival.controller !== 'rival' || rival.bankrupt || me.controller !== 'player') return no('no such seller')
  if (city === rival.hq) return no('not at any price: it is home')
  const slots = Math.min(SLOTS_PER_GRANT, slotsFree(rival, city))
  if (slots < 1) return no('it uses every slot it holds there')
  const priceK = Math.floor((Math.floor((slotFee(city) * slots * SLOT_SALE_PREMIUM_BP) / (SLOTS_PER_GRANT * 10000)) * inflationBp(state.turn)) / 10000)
  if (standingOf(rival, seat) < 0) return no('it will not sell to you while relations are this poor', slots, priceK)
  if (me.cash < priceK) return no('insufficient cash', slots, priceK)
  return { ok: true, reason: null, slots, priceK }
}

// --- What agreements do to a quarter ----------------------------------------

// Partners sell each other's connections, so more people travel through the
// cities they share. The best draw among the sellers counts once.
export function codeshareDemandBp(state: GameState, sellers: Iterable<number>, from: string, to: string): number {
  if (!state.world.pacts?.length) return 10000
  const selling = new Set(sellers)
  for (const p of state.world.pacts) {
    if (p.kind !== 'codeshare' || (!selling.has(p.seat) && !selling.has(p.rival))) continue
    const a = state.airlines[p.seat]!, b = state.airlines[p.rival]!
    if ((flies(a, from) && flies(b, from)) || (flies(a, to) && flies(b, to))) return 10000 + CODESHARE_DEMAND_BP
  }
  return 10000
}
const flies = (a: Airline, city: string): boolean => a.routes.some((r) => r.from === city || r.to === city)

// An understanding on fares pays on the pairs both sides fly, and only there.
export function pactYieldBp(state: GameState, airline: number, from: string, to: string): number {
  if (!state.world.pacts?.length) return 10000
  for (const p of state.world.pacts) {
    if (p.kind !== 'fares' || (p.seat !== airline && p.rival !== airline)) continue
    if (state.airlines[p.seat === airline ? p.rival : p.seat]!.routes.some((r) => r.from === from && r.to === to)) return 10000 + FARES_YIELD_BP
  }
  return 10000
}

export function cartelFine(state: GameState, seat: number, rivalId: number): number {
  const me = state.airlines[seat]!, both = new Set(contestedPairs(me, state.airlines[rivalId]!))
  const revenue = me.routes.reduce((n, r) => n + (both.has(pairKey(r.from, r.to)) ? r.lastRevenue : 0), 0)
  return Math.floor((revenue * CARTEL_FINE_BP) / 10000)
}

// --- The quarter's diplomacy ------------------------------------------------

export function resolvePacts(state: GameState, events: GameEvent[], outlook: boolean): void {
  if (!v9(state)) return
  // Investigators read the same published fares everyone else does.
  const caught = new Set<Pact>()
  if (!outlook) for (const p of state.world.pacts ?? []) {
    if (p.kind !== 'fares' || contestedPairs(state.airlines[p.seat]!, state.airlines[p.rival]!).length === 0) continue
    if (fnv1a(`${state.seed}|cartel|${state.turn}|${p.seat}|${p.rival}`) % 10000 >= CARTEL_CHANCE_BP) continue
    caught.add(p)
    const fineK = cartelFine(state, p.seat, p.rival), theirs = cartelFine(state, p.rival, p.seat)
    state.airlines[p.seat]!.cash -= fineK
    state.airlines[p.rival]!.cash -= theirs
    events.push({ type: 'cartel_fined', airline: p.seat, rival: p.rival, fineK })
  }
  const live: Pact[] = []
  for (const p of state.world.pacts ?? []) {
    const gone = state.airlines[p.rival]!.bankrupt || state.airlines[p.seat]!.bankrupt
    if (gone || caught.has(p) || state.turn + 1 >= p.untilTurn) events.push({ type: 'pact_ended', airline: p.seat, rival: p.rival, pact: p.kind, how: gone ? 'gone' : caught.has(p) ? 'caught' : 'expired' })
    else live.push(p)
  }
  if (state.world.pacts) state.world.pacts = live
  // Standing: earned by keeping agreements and distance, spent by competing.
  for (const me of state.airlines) {
    if (me.controller !== 'player' || me.bankrupt) continue
    for (const rival of state.airlines) {
      if (rival.controller !== 'rival' || rival.bankrupt || !me.routes.length || !rival.routes.length) continue
      const standing = standingOf(rival, me.id), contested = contestedPairs(me, rival).length
      const agreed = activePact(state, me.id, rival.id) !== null
      let by = 0
      if (contested > 0 && !agreed) {
        // A rivalry settles at a level its size deserves; a grudge fades to it.
        const floor = -4 - contested * STANDING_CONTEST_FLOOR
        by = standing > floor ? -Math.min(standing - floor, STANDING_CONTEST_MAX, contested * STANDING_CONTEST) : standing < floor ? 1 : 0
      }
      else if (agreed) by += STANDING_PACT
      else if (standing < STANDING_PEACE_CAP) by += standing < 0 ? 2 : 1
      else if (standing > STANDING_PEACE_CAP) by -= 1
      if (by !== 0) shiftStanding(rival, me.id, by)
    }
  }
}

// A rival sometimes comes to you, with the first agreement it would like.
export function rivalProposals(state: GameState, events: GameEvent[]): void {
  if (!v9(state) || state.turn < 4) return
  for (const me of state.airlines) {
    if (me.controller !== 'player' || me.bankrupt || (state.turn + me.id) % PROPOSAL_EVERY_QUARTERS !== 0) continue
    if (state.world.offers.some((o) => o.airline === me.id)) continue
    const rivals = state.airlines.filter((a) => a.controller === 'rival' && !a.bankrupt)
    if (!rivals.length) continue
    const start = fnv1a(`${state.seed}|proposal|${state.turn}|${me.id}`) % rivals.length
    for (let i = 0; i < rivals.length; i++) {
      const rival = rivals[(start + i) % rivals.length]!
      const wants = PACTS.map((d) => d.id).reverse().find((kind) => {
        const q = pactQuote(state, me.id, rival.id, kind)
        if (q.needs - q.standing > PROPOSAL_REACH || (q.reason !== null && !q.reason.startsWith('standing') && q.reason !== 'insufficient cash')) return false
        // Peace is worth asking for only when there is a fight to stop.
        return kind !== 'truce' || contestedPairs(me, rival).length > 0
      })
      if (!wants) continue
      const def = getPact(wants), id = state.world.nextOfferId++
      const offer: WorldOffer = { id, airline: me.id, kind: 'pact', rival: rival.id, pact: wants, city: null, expiresTurn: state.turn + 1, costK: 0, upkeepK: 0,
        benefitFromTurn: state.turn + 1, untilTurn: state.turn + 1 + def.quarters, slots: 0, demandBonusBp: 0,
        headline: `${rival.name} proposes a ${wants === 'fares' ? 'quiet word on fares' : wants}`, detail: proposalDetail(me, rival, wants) }
      state.world.offers.push(offer)
      events.push({ type: 'offer_made', offerId: id, kind: 'pact', headline: offer.headline, expiresTurn: offer.expiresTurn, airline: me.id })
      break
    }
  }
}

function proposalDetail(me: Airline, rival: Airline, kind: PactKind): string {
  const quarters = getPact(kind).quarters
  if (kind === 'truce') return `For ${quarters} quarters neither of you opens a route the other already flies, and ${rival.name} calls off any raid on you. Routes you both fly today carry on as they are.`
  if (kind === 'codeshare') {
    const shared = sharedCities(me, rival).map((c) => getCity(c).name)
    return `For ${quarters} quarters you sell seats on each other's flights: ${CODESHARE_DEMAND_BP / 100}% more travellers for both of you on every route through ${shared.slice(0, 3).join(', ')}${shared.length > 3 ? ` and ${shared.length - 3} more` : ''}. Neither opens a route the other flies.`
  }
  return `For ${quarters} quarters you both stop undercutting on the ${contestedPairs(me, rival).length === 1 ? 'pair' : `${contestedPairs(me, rival).length} pairs`} you share, worth ${FARES_YIELD_BP / 100}% more revenue there. It is illegal. Each quarter there is a ${CARTEL_CHANCE_BP / 100}% chance investigators notice, and the fine is about ${CARTEL_FINE_BP / 100}% of a quarter's sales on those pairs.`
}
