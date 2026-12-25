import type { Region } from './cities'

// World event deck (PLAN.md §2.3). Modifiers are basis points (10000 = ×1) and
// are applied at read time while the event is active — the underlying economy
// and fuel walks are never mutated by events.

export type EventTarget = 'global' | 'city' | 'region'

export interface WorldEventDef {
  id: string
  name: string
  target: EventTarget
  durationQuarters: number
  weight: number // relative draw weight when eligible
  fromYear: number
  toYear: number
  economyModBp?: number // multiplier on effective economy index
  fuelModBp?: number // multiplier on effective fuel index
  demandModBp?: number // multiplier on demand at the target city/region
  region?: Region // fixed region, else drawn (target 'region')
  fromRules?: number // deck membership is rules-gated so legacy draws never move
}

export const WORLD_EVENTS: readonly WorldEventDef[] = [
  {
    id: 'recession',
    name: 'Global recession',
    target: 'global',
    durationQuarters: 4,
    weight: 20,
    fromYear: 1950,
    toYear: 2100,
    economyModBp: 8600,
  },
  {
    id: 'boom',
    name: 'Economic boom',
    target: 'global',
    durationQuarters: 4,
    weight: 20,
    fromYear: 1950,
    toYear: 2100,
    economyModBp: 11200,
  },
  {
    id: 'oil_shock',
    name: 'Oil shock',
    target: 'global',
    durationQuarters: 6,
    weight: 10,
    fromYear: 1965,
    toYear: 2100,
    fuelModBp: 17500,
    economyModBp: 9400,
  },
  {
    id: 'olympics',
    name: 'Olympic Games',
    target: 'city',
    durationQuarters: 2,
    weight: 16,
    fromYear: 1950,
    toYear: 2100,
    demandModBp: 16000,
  },
  {
    id: 'expo',
    name: "World's Fair",
    target: 'city',
    durationQuarters: 3,
    weight: 12,
    fromYear: 1950,
    toYear: 2100,
    demandModBp: 13000,
  },
  {
    id: 'conflict',
    name: 'Regional conflict',
    target: 'region',
    durationQuarters: 4,
    weight: 12,
    fromYear: 1950,
    toYear: 2100,
    demandModBp: 5000,
  },
  {
    id: 'tourism_wave',
    name: 'Tourism wave',
    target: 'region',
    durationQuarters: 4,
    weight: 14,
    fromYear: 1958,
    toYear: 2100,
    demandModBp: 12500,
  },
  // Modern-era additions. Both start no earlier than the mid-90s so the
  // earlier scenarios' event decks — and their pinned balance seeds — are
  // untouched: eligibility is filtered by year before the draw.
  {
    id: 'travel_slump',
    name: 'Travel slump',
    target: 'global',
    durationQuarters: 4,
    weight: 7,
    fromYear: 2000,
    toYear: 2100,
    economyModBp: 7600, // deeper than a recession — people simply stop flying
    fuelModBp: 8600, // grounded fleets leave fuel cheap
  },
  {
    id: 'alliance_boom',
    name: 'Alliance boom',
    target: 'global',
    durationQuarters: 4,
    weight: 10,
    fromYear: 1995,
    toYear: 2100,
    economyModBp: 10900, // codeshares funnel connecting traffic everywhere
  },
]

// Rules 5 additions: the deck gains two decisions-in-disguise. Runway works
// close half a city for two quarters (move capacity or ride it out); a
// currency crisis thins a whole region's demand for three.
export const WORLD_EVENTS_V5: readonly WorldEventDef[] = [
  ...WORLD_EVENTS,
  {
    id: 'airport_works',
    name: 'Runway reconstruction',
    target: 'city',
    durationQuarters: 2,
    weight: 14,
    fromYear: 1950,
    toYear: 2100,
    demandModBp: 5000,
    fromRules: 5,
  },
  {
    id: 'currency_crisis',
    name: 'Currency crisis',
    target: 'region',
    durationQuarters: 3,
    weight: 10,
    fromYear: 1950,
    toYear: 2100,
    demandModBp: 7000,
    fromRules: 5,
  },
  // Rules 11: shorter, stranger news. One quarter of closed skies, a film that
  // sells a city for a year, and for once some good news about fuel.
  {
    id: 'ash_cloud',
    name: 'Volcanic ash cloud',
    target: 'region',
    durationQuarters: 1,
    weight: 8,
    fromYear: 1950,
    toYear: 2100,
    demandModBp: 4000,
    fromRules: 11,
  },
  {
    id: 'controllers_strike',
    name: 'Air traffic strike',
    target: 'region',
    durationQuarters: 1,
    weight: 10,
    fromYear: 1960,
    toYear: 2100,
    demandModBp: 7500,
    fromRules: 11,
  },
  {
    id: 'hit_film',
    name: 'Hit film',
    target: 'city',
    durationQuarters: 4,
    weight: 14,
    fromYear: 1950,
    toYear: 2100,
    demandModBp: 12500,
    fromRules: 11,
  },
  {
    id: 'world_cup',
    name: 'World Cup',
    target: 'region',
    durationQuarters: 1,
    weight: 10,
    fromYear: 1950,
    toYear: 2100,
    demandModBp: 13500,
    fromRules: 11,
  },
  {
    id: 'oil_glut',
    name: 'Oil glut',
    target: 'global',
    durationQuarters: 4,
    weight: 8,
    fromYear: 1960,
    toYear: 2100,
    fuelModBp: 7500,
    fromRules: 11,
  },
]

const byId = new Map(WORLD_EVENTS_V5.map((e) => [e.id, e]))

export function getEventDef(id: string): WorldEventDef {
  const e = byId.get(id)
  if (!e) throw new Error(`unknown world event ${id}`)
  return e
}
