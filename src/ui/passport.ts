// The passport: every city any of your airlines has flown to, across careers.
// Kept beside the medals in local storage; the engine never sees it.
import { CITIES, isCity, REGIONS, getCity, type Region } from '../data/cities'
import type { Rack } from './postcards'

const KEY = 'loadfactor:passport:v1'
export type Passport = Readonly<Record<string, number>> // city -> game year of the first landing

export function loadPassport(): Passport {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    if (!raw || typeof raw !== 'object') return {}
    return Object.fromEntries(Object.entries(raw).filter(([c, y]) => isCity(c) && Number.isInteger(y)))
  } catch { return {} }
}
export const clearPassport = (): void => localStorage.removeItem(KEY)

// Adds what this career's postcard rack holds and the passport does not.
export function stampPassport(rack: Rack | undefined, startYear: number): void {
  const fresh = Object.keys(rack ?? {})
  if (!fresh.length) return
  const had = loadPassport(), add = fresh.filter((c) => !(c in had))
  if (!add.length) return
  try { localStorage.setItem(KEY, JSON.stringify({ ...had, ...Object.fromEntries(add.map((c) => [c, startYear + Math.floor(rack![c]! / 4)])) })) } catch { /* no storage, no passport */ }
}

const TITLES: readonly (readonly [number, string])[] = [[1, 'Day tripper'], [10, 'Weekender'], [25, 'Regular'], [50, 'Frequent flyer'], [85, 'Old hand'], [120, 'World traveller']]
export function passportTitle(count: number): { title: string; next: { title: string; at: number } | null } {
  if (count >= CITIES.length) return { title: 'Been everywhere', next: null }
  const at = TITLES.filter(([n]) => count >= n).length - 1, up = TITLES[at + 1]
  return { title: at < 0 ? '' : TITLES[at]![1], next: up ? { title: up[1], at: up[0] } : { title: 'Been everywhere', at: CITIES.length } }
}

export interface PassportPage { region: Region; stamps: { city: string; year: number }[]; total: number }
export function passportPages(passport: Passport): PassportPage[] {
  return REGIONS.map((region) => {
    const cities = CITIES.filter((c) => c.region === region)
    return { region, total: cities.length, stamps: cities.filter((c) => c.id in passport).map((c) => ({ city: c.id, year: passport[c.id]! })).sort((a, b) => a.year - b.year || (getCity(a.city).name < getCity(b.city).name ? -1 : 1)) }
  }).filter((p) => p.stamps.length > 0).sort((a, b) => b.stamps.length - a.stamps.length)
}
