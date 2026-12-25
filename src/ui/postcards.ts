// The postcard rack: which cities each seat has flown passengers to, and the
// quarter the first flight landed. Folded over resolved quarters by the
// session, so a resumed save fills the same rack; the engine never sees it.

import { CITIES, REGIONS, getCity, type Region } from '../data/cities'
import type { GameState } from '../engine'

export type Rack = Readonly<Record<string, number>> // city -> turn first flown
export type Racks = Readonly<Record<number, Rack>> // seat -> rack

export function collectPostcards(racks: Racks, state: GameState, turn: number, seats: readonly number[], before?: GameState): Racks {
  const next: Record<number, Rack> = { ...racks }
  let changed = false
  for (const seat of seats) {
    const rack = racks[seat] ?? {}
    const fresh = [...new Set([
      ...(state.airlines[seat]?.routes ?? []).filter((r) => r.lastCapacity > 0),
      // A charter that ended with the quarter has already come home.
      ...(before?.airlines[seat]?.fleet ?? []).flatMap((a) => a.charter ?? []),
    ].flatMap((r) => [r.from, r.to]))].filter((c) => !(c in rack))
    if (!fresh.length) continue
    changed = true
    next[seat] = { ...rack, ...Object.fromEntries(fresh.map((c) => [c, turn])) }
  }
  return changed ? next : racks
}

// The cities first flown to in one quarter, home first, then the grandest.
export function newPostcards(rack: Rack, turn: number, home: string): string[] {
  const draw = (c: string): number => (c === home ? 100 : getCity(c).tour + getCity(c).biz)
  return Object.keys(rack).filter((c) => rack[c] === turn).sort((a, b) => draw(b) - draw(a) || (a < b ? -1 : 1))
}

export interface RegionShelf { region: Region; have: string[]; missing: string[] }
export function shelves(rack: Rack): RegionShelf[] {
  return REGIONS.map((region) => {
    const cities = CITIES.filter((c) => c.region === region).map((c) => c.id)
    return {
      region,
      have: cities.filter((c) => c in rack).sort((a, b) => rack[a]! - rack[b]! || (a < b ? -1 : 1)),
      missing: cities.filter((c) => !(c in rack)).sort((a, b) => (getCity(a).name < getCity(b).name ? -1 : 1)),
    }
  })
}
