// The daily challenge: one short mandate and one seed a day, the same for
// everyone, with a week's log kept in this browser. Presentation only: the
// date picks a scenario and a seed, and the engine never sees a clock.
import { medalFor, type Medal } from '../data/medals'
import { SHORT_SCENARIOS, getScenario, objectiveOf, type Scenario } from '../data/scenarios'
import { RULES_VERSION } from '../engine/version'
import { objectiveValue } from './format'

const KEY = 'loadfactor:daily:v1'
const PREFIX = 'daily-'
const DAY = 86_400_000

export interface DailyResult { score: number; won: boolean }
export type DailyLog = Record<string, DailyResult> // by "2026-12-25"

export const dayOf = (now: number): string => new Date(now).toISOString().slice(0, 10)
export const dailySeed = (day: string): string => `${PREFIX}${day}`
// Mandates added later join from a day of their own, so no day anybody has
// flown ever changes its mandate.
const GROWS: readonly { from: string; count: number }[] = [{ from: '2026-12-27', count: 10 }, { from: '', count: 8 }]
export function dailyScenario(day: string): Scenario {
  return SHORT_SCENARIOS[Math.floor(Date.parse(day) / DAY) % GROWS.find((g) => day >= g.from)!.count]!
}

export function loadDaily(): DailyLog {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    if (!raw || typeof raw !== 'object') return {}
    return Object.fromEntries(Object.entries(raw).filter(([, r]) => r && Number.isFinite(r.score) && typeof r.won === 'boolean')) as DailyLog
  } catch {
    return {}
  }
}

// Keeps the best flight of each day. A win beats any loss; otherwise the
// higher score stands. Only the day's own scenario and seed count.
export function recordDaily(scenario: string, seed: string, result: DailyResult): void {
  const day = seed.startsWith(PREFIX) ? seed.slice(PREFIX.length) : ''
  if (!/^\d{4}-\d\d-\d\d$/.test(day) || !Number.isFinite(Date.parse(day)) || dailyScenario(day).id !== scenario) return
  const log = loadDaily(), had = log[day]
  if (had && (had.won !== result.won ? had.won : had.score >= result.score)) return
  try {
    const kept = Object.entries({ ...log, [day]: result }).sort(([a], [b]) => b.localeCompare(a)).slice(0, 400)
    localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(kept)))
  } catch { /* no storage, no log */ }
}

export const dailyMedal = (day: string, r: DailyResult | undefined): Medal | null => {
  if (!r?.won) return null
  const s = dailyScenario(day)
  return medalFor(s.id, objectiveOf(s.id, RULES_VERSION).target, r.score) ?? 'bronze'
}

// Days flown in a row, ending today, or yesterday while today is still open.
export function dailyStreak(log: DailyLog, today: string): number {
  let at = Date.parse(today), n = 0
  if (!log[today]) at -= DAY
  while (log[dayOf(at)]) { n++; at -= DAY }
  return n
}

export function lastWeek(today: string): string[] {
  return Array.from({ length: 7 }, (_, i) => dayOf(Date.parse(today) - (6 - i) * DAY))
}

export function dailyShareText(day: string, r: DailyResult, streak: number): string {
  const s = getScenario(dailyScenario(day).id), medal = dailyMedal(day, r)
  const mark = medal === 'gold' ? '🥇' : medal === 'silver' ? '🥈' : medal === 'bronze' ? '🥉' : '🛬'
  return `Load Factor daily ${day}: ${s.name} ${mark} ${objectiveValue(r.score, s.objective.unit)} ${s.objective.label}${streak > 1 ? `, ${streak} days in a row` : ''}`
}
