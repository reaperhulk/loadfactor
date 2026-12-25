// How an airline paints its aircraft: presentation only, saved with a career
// the way its colour is, never read by the engine.
import { createContext } from 'react'
import type { Airline } from '../engine'
import { fnv1a } from '../engine/rng'
import { rivalColor } from './mapStyle'

// `null` is the game's own accent, which follows the era.
export const LIVERY_COLORS = ['#4fa3ff', '#4fae62', '#d0636e', '#d8a052', '#9d7bd8', '#3fbfb0'] as const
export const PAINT_COLORS: readonly (string | null)[] = [null, ...LIVERY_COLORS, '#2f5fc4', '#1f8a70', '#c2352b', '#ef7d2d', '#f2c230', '#d6498f', '#7a8f9c', '#24405c']
export const TRIM_COLORS = ['#ffffff', '#f2c230', '#ef7d2d', '#c2352b', '#1f8a70', '#63c5ea', '#24405c', '#c9ced2'] as const

export const SCHEMES = [
  { id: 'classic', name: 'Cheatline', note: 'One stripe along the windows, the way it always was.' },
  { id: 'double', name: 'Double stripe', note: 'Two colours, nose to tail.' },
  { id: 'sweep', name: 'Sweep', note: 'The tail colour runs forward under the wing.' },
  { id: 'belly', name: 'Painted belly', note: 'White above, colour below.' },
  { id: 'full', name: 'Full colour', note: 'Every last panel. The paint alone weighs a passenger.' },
  { id: 'white', name: 'All white', note: 'Nothing but the tail. The accountants love it.' },
] as const
export type Scheme = (typeof SCHEMES)[number]['id']

// Drawn in a box from -8 to 8, filled even-odd in the trim colour.
export const EMBLEMS = [
  { id: 'slash', name: 'Slash', path: '' },
  { id: 'star', name: 'Star', path: 'M0-8L2-2.6 7.6-2.5 3.2 1.1 4.7 6.5 0 3.4-4.7 6.5-3.2 1.1-7.6-2.5-2-2.6Z' },
  { id: 'globe', name: 'Globe', path: 'M0-7.5A7.5 7.5 0 1 1 0 7.5 7.5 7.5 0 1 1 0-7.5ZM-6-.6H-3.1Q-3-3.6-2-5.8A6.2 6.2 0 0 0-6-.6ZM-1.9-.6H1.9Q1.7-4.3 0-6.2-1.7-4.3-1.9-.6ZM3.1-.6H6A6.2 6.2 0 0 0 2-5.8Q3-3.6 3.1-.6ZM-6 .6A6.2 6.2 0 0 0-2 5.8Q-3 3.6-3.1.6ZM-1.9.6Q-1.7 4.3 0 6.2 1.7 4.3 1.9.6ZM3.1.6Q3 3.6 2 5.8A6.2 6.2 0 0 0 6 .6Z' },
  { id: 'crown', name: 'Crown', path: 'M-7 5.5V-4L-3.4-.4 0-6.5 3.4-.4 7-4V5.5ZM-5.4 2.6V4H5.4V2.6Z' },
  { id: 'sun', name: 'Rising sun', path: 'M-5 5A5 5 0 0 1 5 5ZM-8 5H-6.4V3.4L-7.8 2.8ZM-6.6-.6L-5.2 1-4 .0-5.2-1.8ZM-1-6V-2.6H1V-6ZM6.6-.6L5.2 1 4 0 5.2-1.8ZM8 5H6.4V3.4L7.8 2.8Z' },
  { id: 'wave', name: 'Waves', path: 'M-8-3Q-4-7 0-3T8-3V-.4Q4 3.6 0-.4T-8-.4ZM-8 2.6Q-4-1.4 0 2.6T8 2.6V5.2Q4 9.2 0 5.2T-8 5.2Z' },
  { id: 'bird', name: 'Swallow', path: 'M8-5Q3-5 .6-1.6-3-7-8-7-4-3.6-2.6.4L-7.4 7.4-2 4.2-1.4 7.8Q3 4 3.8-1 5.4-3 8-5Z' },
  { id: 'moon', name: 'Crescent', path: 'M2-7.6A7.7 7.7 0 1 0 7.6 2.4 6.3 6.3 0 0 1 2-7.6ZM5-5L5.8-2.9 8-2.8 6.3-1.4 6.8.7 5-.5 3.2.7 3.7-1.4 2-2.8 4.2-2.9Z' },
  { id: 'compass', name: 'Compass rose', path: 'M0-8L1.8-1.8 8 0 1.8 1.8 0 8-1.8 1.8-8 0-1.8-1.8ZM0-1.2A1.2 1.2 0 1 0 0 1.2 1.2 1.2 0 1 0 0-1.2Z' },
  { id: 'leaf', name: 'Leaf', path: 'M7-7Q-6.5-7.5-6.5 1.5-6.5 3.6-5.6 5L-7.6 7.4-6.4 8-4.4 5.9Q7.6 8 7-7ZM3.6-3.6L-3.8 4.4-4.4 3.8Z' },
  { id: 'diamond', name: 'Diamonds', path: 'M0-8L3.4-4 0 0-3.4-4ZM-4.4-1.4L-1 2.6-4.4 6.6-7.8 2.6ZM4.4-1.4L7.8 2.6 4.4 6.6 1 2.6Z' },
  { id: 'bars', name: 'Bars', path: 'M-8-6.5H8V-3H-8ZM-8-1.6H8V1.8H-8ZM-8 3.2H8V6.7H-8Z' },
] as const
export type Emblem = (typeof EMBLEMS)[number]['id']

export const NAME_THEMES = [
  { id: 'stars', name: 'Stars' }, { id: 'winds', name: 'Winds' }, { id: 'birds', name: 'Birds' },
  { id: 'rivers', name: 'Rivers' }, { id: 'composers', name: 'Composers' }, { id: 'none', name: 'Numbers only' },
] as const
export type NameTheme = (typeof NAME_THEMES)[number]['id']
export const DEFAULT_NAMES: NameTheme = 'stars'
export const NAME_LENGTH = 24

export interface Livery { scheme: Scheme; emblem: Emblem; trim: string; names?: NameTheme; given?: Record<string, string> }
export const PLAIN: Livery = { scheme: 'classic', emblem: 'slash', trim: '#ffffff' }
export const LiveryContext = createContext<Livery>(PLAIN)

// Saves come from files and links, so nothing in them is trusted.
export function readLivery(value: unknown): Livery | null {
  if (typeof value !== 'object' || value === null) return null
  const v = value as Record<string, unknown>
  const scheme = SCHEMES.find((s) => s.id === v['scheme']), emblem = EMBLEMS.find((e) => e.id === v['emblem'])
  const trim = v['trim']
  if (!scheme || !emblem || typeof trim !== 'string' || !/^#[0-9a-f]{6}$/i.test(trim)) return null
  const names = NAME_THEMES.find((n) => n.id === v['names'])?.id
  const given = typeof v['given'] === 'object' && v['given'] !== null
    ? Object.fromEntries(Object.entries(v['given']).flatMap(([id, name]) => /^\d{1,6}$/.test(id) && typeof name === 'string' && name.trim() ? [[id, name.trim().slice(0, NAME_LENGTH)]] : []).slice(0, 400))
    : {}
  return { scheme: scheme.id, emblem: emblem.id, trim, ...(names ? { names } : {}), ...(Object.keys(given).length ? { given } : {}) }
}

// Each temperament has a taste in paint; the career's seed picks within it.
const TASTE: Record<string, readonly Scheme[]> = {
  premium: ['classic', 'white', 'sweep'], price_war: ['full', 'belly'], fortress: ['double', 'full'], balanced: ['sweep', 'double', 'belly'],
}
export function rivalLivery(seed: string, airline: Pick<Airline, 'id' | 'name' | 'personality'>): Livery & { color: string } {
  const taste = TASTE[airline.personality] ?? TASTE['balanced']!, emblems = EMBLEMS.slice(1)
  const roll = (what: string, n: number) => fnv1a(`${seed}|livery|${what}|${airline.name}`) % n
  return {
    color: rivalColor(airline.id), scheme: taste[roll('scheme', taste.length)]!,
    // Neighbouring ids never draw the same emblem.
    emblem: emblems[(roll('emblem', 3) + airline.id * 3) % emblems.length]!.id, trim: roll('trim', 2) ? '#ffffff' : '#24405c',
  }
}
