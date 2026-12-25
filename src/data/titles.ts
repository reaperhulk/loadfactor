// Titles (rules 15): five things only one airline can be at a time. Whoever
// holds one keeps it until somebody beats them, and sells every ticket for a
// little more while it lasts.

export type TitleId = 'reach' | 'cities' | 'crowd' | 'bridge' | 'young'
export interface TitleDef {
  id: TitleId
  name: string
  blurb: string
  least: number // below this nobody holds it (for `young`: aircraft owned)
  marginBp: number // how clearly a holder must be beaten
}

export const TITLE_FARES_BP = 30 // each, on ticket sales
export const TITLES_FROM_TURN = 3 // first judged as the first year closes

export const TITLES: readonly TitleDef[] = [
  { id: 'reach', name: 'The Long Haul', blurb: 'The longest route anyone flies', least: 1000, marginBp: 0 },
  { id: 'cities', name: 'The Grand Network', blurb: 'The most cities served', least: 5, marginBp: 0 },
  { id: 'crowd', name: 'The People’s Airline', blurb: 'The most passengers in a quarter', least: 5000, marginBp: 200 },
  { id: 'bridge', name: 'The Air Bridge', blurb: 'The most passengers on a single route', least: 2000, marginBp: 200 },
  { id: 'young', name: 'The Newest Wings', blurb: 'The youngest fleet of four aircraft or more', least: 4, marginBp: 200 },
]
export const getTitle = (id: TitleId): TitleDef => TITLES.find((t) => t.id === id)!
