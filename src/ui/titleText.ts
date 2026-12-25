// Titles in words: what one is worth, who is closest, and what it would take.
import { distanceKm } from '../data/cities'
import { getTitle, TITLES, TITLE_FARES_BP, type TitleId } from '../data/titles'
import { titleBar, titleScore } from '../engine/titles'
import type { GameState } from '../engine'
import { count, plural } from './format'

const years = (score: number) => `${(score / 400).toFixed(1)} years`
export function titleMark(id: TitleId, score: number): string {
  if (id === 'reach') return `${count(score)} km`
  if (id === 'cities') return plural(score, 'city', 'cities')
  if (id === 'young') return `${years(score)} old on average`
  return `${count(score)} passengers`
}

// The same, said of the airline on screen.
export const titleOurs = (id: TitleId, score: number): string => (id === 'young' ? `Yours average ${years(score)}.` : `You have ${titleMark(id, score)}.`)

// The route behind a title that is won on one route.
export function titleRoute(state: GameState, id: TitleId, airline: number): string | null {
  if (id !== 'reach' && id !== 'bridge') return null
  const size = (r: { from: string; to: string; lastPax: number }) => (id === 'reach' ? distanceKm(r.from, r.to) : r.lastPax)
  const best = state.airlines[airline]!.routes.filter((r) => r.lastPax > 0).sort((a, b) => size(b) - size(a) || a.id - b.id)[0]
  return best ? `${best.from}–${best.to}` : null
}

export function titleNeeds(id: TitleId, held: number): string {
  const bar = titleBar(id, held)
  if (id === 'young') return bar <= 0 ? 'cannot be beaten while it is brand new' : `${(Math.floor(bar / 40) / 10).toFixed(1)} years or younger`
  return id === 'cities' ? titleMark(id, bar) : `${titleMark(id, bar)} or more`
}

export interface TitleStanding { id: TitleId; holder: number | null; held: number; since: number; mine: number | null; chaser: { airline: number; score: number } | null }
export function titleStandings(state: GameState, seat: number): TitleStanding[] {
  return TITLES.map(({ id }) => {
    const now = state.titles?.[id], holder = now && !state.airlines[now.airline]!.bankrupt ? now.airline : null
    const others = state.airlines.filter((a) => a.id !== holder).flatMap((a) => { const score = titleScore(a, id); return score === null ? [] : [{ airline: a.id, score }] })
    others.sort((a, b) => (id === 'young' ? a.score - b.score : b.score - a.score) || a.airline - b.airline)
    return { id, holder, held: now?.score ?? 0, since: now?.sinceTurn ?? 0, mine: titleScore(state.airlines[seat]!, id), chaser: others[0] ?? null }
  })
}

// The title closest to changing hands in your favour, if a push would do it.
export function titleInReach(state: GameState, seat: number): TitleStanding | null {
  const near = titleStandings(state, seat).filter((t) => t.holder !== null && t.holder !== seat && t.mine !== null).map((t) => {
    const bar = titleBar(t.id, t.held)
    return { t, gap: t.id === 'young' ? (t.mine! - bar) / 400 : t.id === 'cities' ? (bar - t.mine!) / 3 : (bar - t.mine!) / bar / 0.15 }
  }).filter((x) => x.gap <= 1).sort((a, b) => a.gap - b.gap)
  return near[0]?.t ?? null
}
export const titleName = (id: TitleId): string => getTitle(id).name
export const TITLE_WORTH = `${(TITLE_FARES_BP / 100).toFixed(1)}%`

// Titles that opening this route would win as rivals stand today: the longest,
// the busiest, or the city that makes the widest network.
export function titlesFromRoute(state: GameState, seat: number, from: string, to: string, pax: number): { id: TitleId; from: number | null }[] {
  if (!state.titles) return []
  const cities = new Set(state.airlines[seat]!.routes.flatMap((r) => [r.from, r.to])), before = cities.size
  cities.add(from).add(to)
  const mine: Partial<Record<TitleId, number>> = { reach: distanceKm(from, to), bridge: pax, ...(cities.size > before ? { cities: cities.size } : {}) }
  return titleStandings(state, seat).flatMap((t) => {
    const score = mine[t.id]
    if (score === undefined || t.holder === seat || score < (t.holder === null ? getTitle(t.id).least : titleBar(t.id, t.held))) return []
    return [{ id: t.id, from: t.holder }]
  })
}
