// The annual awards: five prizes a year, judged on the published books of
// every airline that flew the whole year. Presentation only, so any career,
// old or new, has its trophy cabinet the moment it is opened.
import type { Airline, GameState } from '../engine'
import { count, money, pct } from './format'

export type AwardId = 'profit' | 'pax' | 'load' | 'growth' | 'punctual'
export interface Award { id: AwardId; name: string; airline: number; detail: string }

export const AWARD_NAMES: Record<AwardId, string> = {
  profit: 'Airline of the Year', pax: 'Passengers’ Choice', load: 'Full House Cup', growth: 'Rising Star', punctual: 'Punctuality Prize',
}

type Quarter = Airline['history'][number]
const sum = (quarters: readonly Quarter[], f: (q: Quarter) => number) => quarters.reduce((n, q) => n + f(q), 0)

// Prizes for the calendar year starting at `yearTurn` (a multiple of four).
export function yearAwards(state: GameState, yearTurn: number): Award[] {
  const field = state.airlines.map((a) => ({
    id: a.id,
    year: a.history.filter((q) => q.turn >= yearTurn && q.turn < yearTurn + 4 && (q.pax > 0 || q.revenue > 0)),
    before: a.history.filter((q) => q.turn >= yearTurn - 4 && q.turn < yearTurn && q.pax > 0),
  })).filter((a) => a.year.length === 4)
  if (field.length < 2) return []
  const awards: Award[] = []
  // The highest score wins; a tie or an unmet bar leaves the prize on the shelf.
  const judge = (id: AwardId, score: (a: (typeof field)[number]) => number | null, detail: (best: number) => string) => {
    const ranked = field.map((a) => ({ id: a.id, score: score(a) })).filter((a): a is { id: number; score: number } => a.score !== null).sort((a, b) => b.score - a.score || a.id - b.id)
    if (!ranked[0] || ranked.length < 2 || ranked[0].score === ranked[1]!.score) return
    awards.push({ id, name: AWARD_NAMES[id], airline: ranked[0].id, detail: detail(ranked[0].score) })
  }
  judge('profit', (a) => { const profit = sum(a.year, (q) => q.profit); return profit > 0 ? profit : null }, (n) => `${money(n)} profit in the year`)
  judge('pax', (a) => sum(a.year, (q) => q.pax), (n) => `${count(n)} passengers`)
  judge('load', (a) => { const seats = sum(a.year, (q) => q.capacity ?? 0); return seats > 0 ? Math.floor((sum(a.year, (q) => q.pax) * 10000) / seats) : null }, (n) => `${pct(n)} of seats filled`)
  judge('growth', (a) => { const last = sum(a.before, (q) => q.pax); if (a.before.length < 4) return null; const bp = Math.floor(((sum(a.year, (q) => q.pax) - last) * 10000) / last); return bp > 0 ? bp : null }, (n) => `${pct(n)} more passengers than the year before`)
  judge('punctual', (a) => { const planned = sum(a.year, (q) => q.operations?.scheduledTrips ?? 0); return planned > 0 ? Math.floor((sum(a.year, (q) => q.operations?.completedTrips ?? 0) * 100000) / planned) : null }, (n) => `${(n / 1000).toFixed(1)}% of flights flown as planned`)
  return awards
}

// Every completed year, oldest first.
export function awardYears(state: GameState): { turn: number; awards: Award[] }[] {
  const years = []
  for (let turn = 0; turn + 4 <= state.turn; turn += 4) {
    const awards = yearAwards(state, turn)
    if (awards.length) years.push({ turn, awards })
  }
  return years
}
export const trophiesOf = (state: GameState, seat: number) => awardYears(state).flatMap((y) => y.awards).filter((a) => a.airline === seat)
