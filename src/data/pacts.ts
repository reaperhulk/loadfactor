// Agreements with rival airlines (rules 9). A rival's standing toward you runs
// from -100 to 100 and is earned by how you treat its markets; each agreement
// asks for a certain standing, more from some temperaments than others.
import type { RivalPersonality } from './scenarios'

export type PactKind = 'truce' | 'codeshare' | 'fares'

export interface PactDef {
  id: PactKind
  name: string
  quarters: number
  needs: Readonly<Record<RivalPersonality, number>> // standing it takes to say yes
}

export const PACTS: readonly PactDef[] = [
  { id: 'truce', name: 'Truce', quarters: 8, needs: { balanced: 8, premium: 5, fortress: 0, price_war: 18 } },
  { id: 'codeshare', name: 'Codeshare', quarters: 8, needs: { balanced: 24, premium: 30, fortress: 26, price_war: 38 } },
  { id: 'fares', name: 'Quiet word on fares', quarters: 4, needs: { balanced: 14, premium: 24, fortress: 18, price_war: 10 } },
]
const byId = new Map(PACTS.map((p) => [p.id, p]))
export const isPact = (id: string): id is PactKind => byId.has(id as PactKind)
export const getPact = (id: PactKind): PactDef => byId.get(id)!

export const CODESHARE_MIN_CITIES = 3 // cities you must both fly from
export const CODESHARE_DEMAND_BP = 500 // extra travellers on pairs touching a shared city, for both
export const FARES_YIELD_BP = 900 // extra revenue on the pairs you both fly, for both
export const CARTEL_CHANCE_BP = 1200 // per quarter
export const CARTEL_FINE_BP = 4500 // of a quarter's revenue on those pairs

export const STANDING_LIMIT = 100
export const STANDING_PEACE_CAP = 20 // leaving each other alone earns this much and no more
export const STANDING_CONTEST = 2 // lost per contested pair each quarter
export const STANDING_CONTEST_FLOOR = 8 // per contested pair: how low a rivalry alone can take it
export const STANDING_CONTEST_MAX = 6
export const STANDING_INVADE = 8 // opening a route on a pair it flies
export const STANDING_WITHDRAW = 4 // leaving one
export const STANDING_PACT = 2 // earned each quarter an agreement runs
export const STANDING_BREAK = 40
export const STANDING_ACCEPT = 6
export const STANDING_DECLINE = 3
export const STANDING_SLOTS = 3
export const STANDING_OVERSHADOWED = 10 // asked on top once you are worth twice as much
export const SWEETENER_MAX = 20 // points of missing standing that money can cover
export const SWEETENER_MIN_K = 120 // a point, before inflation
export const SWEETENER_REVENUE_DIVISOR = 300 // or this share of your quarterly revenue
export const SLOT_SALE_PREMIUM_BP = 30000 // of the authority's fee, for not waiting in line
export const PROPOSAL_EVERY_QUARTERS = 3
export const PROPOSAL_REACH = 14 // a rival comes to you this far short of what it would normally ask

// Rules 11: what it takes for a healthy rival to sell you the whole airline.
export const MERGER_TERMS: Readonly<Record<RivalPersonality, { needs: number; premiumBp: number }>> = {
  balanced: { needs: 40, premiumBp: 12500 },
  premium: { needs: 45, premiumBp: 13500 },
  fortress: { needs: 50, premiumBp: 14000 },
  price_war: { needs: 45, premiumBp: 12000 },
}
export const STANDING_MERGER = 10 // every other rival wonders who is next
