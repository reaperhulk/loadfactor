// Titles (rules 15, data/titles.ts). Judged on the quarter just flown, after
// the books close, so the plan on screen always knows what it is worth.
import { distanceKm } from '../data/cities'
import { TITLES, TITLE_FARES_BP, TITLES_FROM_TURN, getTitle, type TitleId } from '../data/titles'
import type { Airline, GameEvent, GameState } from './types'

// What an airline has to show for a title, or null when it does not qualify.
// `young` is in hundredths of a quarter, and lower is better.
export function titleScore(airline: Airline, id: TitleId): number | null {
  if (airline.bankrupt) return null
  const flown = airline.routes.filter((r) => r.lastPax > 0), { least } = getTitle(id)
  if (id === 'young') {
    const n = airline.fleet.length
    return n < least ? null : Math.floor((airline.fleet.reduce((sum, a) => sum + a.ageQuarters, 0) * 100) / n)
  }
  const score = id === 'reach' ? Math.max(0, ...flown.map((r) => distanceKm(r.from, r.to)))
    : id === 'cities' ? new Set(flown.flatMap((r) => [r.from, r.to])).size
      : id === 'bridge' ? Math.max(0, ...flown.map((r) => r.lastPax))
        : flown.reduce((sum, r) => sum + r.lastPax, 0)
  return score < least ? null : score
}

// The score that takes the title from its holder.
export function titleBar(id: TitleId, held: number): number {
  const margin = Math.floor((held * getTitle(id).marginBp) / 10000)
  return id === 'young' ? held - margin - 1 : held + margin + 1
}

const better = (id: TitleId, a: number, b: number) => (id === 'young' ? a < b : a > b)
const takes = (id: TitleId, score: number, held: number) => (id === 'young' ? score <= titleBar(id, held) : score >= titleBar(id, held))

export const titlesHeld = (state: Pick<GameState, 'titles'>, airline: number): TitleId[] =>
  TITLES.filter((t) => state.titles?.[t.id]?.airline === airline).map((t) => t.id)
export const titleIncome = (state: Pick<GameState, 'titles'>, airline: Pick<Airline, 'id'>, ticketsK: number): number =>
  Math.floor((ticketsK * titlesHeld(state, airline.id).length * TITLE_FARES_BP) / 10000)

export function judgeTitles(state: GameState, events: GameEvent[]): void {
  if ((state.rulesVersion ?? 1) < 15 || state.turn < TITLES_FROM_TURN) return
  const titles = { ...state.titles }
  for (const { id } of TITLES) {
    const holder = titles[id], kept = holder ? titleScore(state.airlines[holder.airline]!, id) : null
    let best: { airline: number; score: number } | null = null
    for (const airline of state.airlines) {
      const score = titleScore(airline, id)
      if (score !== null && (best === null || better(id, score, best.score))) best = { airline: airline.id, score }
    }
    if (holder && kept !== null && (best === null || !takes(id, best.score, kept))) {
      titles[id] = { ...holder, score: kept }
      continue
    }
    if (best === null) {
      delete titles[id]
      continue
    }
    titles[id] = { airline: best.airline, score: best.score, sinceTurn: state.turn + 1 }
    events.push({ type: 'title_won', airline: best.airline, title: id, score: best.score, ...(holder ? { from: holder.airline } : {}) })
  }
  state.titles = titles
}
