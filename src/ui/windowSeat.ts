// A seat by the window on one of your own flights: where it goes, what time it
// is out there, and what the captain says about it. Everything told is read
// from the career or from the map; nothing here reaches the engine.
import { getAircraftType } from '../data/aircraft'
import { CITIES, distanceKm, getCity, REGION_NAMES } from '../data/cities'
import type { GameState } from '../engine'
import { cabinSeats } from '../engine/queries'
import { fnv1a } from '../engine/rng'
import type { OwnedAircraft, Route } from '../engine/types'
import { execPerson } from './bosses'
import { weatherOf, type Weather } from './weather'

const RAD = Math.PI / 180
export interface Fix { lat: number; lon: number; heading: number } // degrees
export interface Leg { kind: 'climb' | 'cruise' | 'descent'; seconds: number; fix: Fix; weather: Weather; hour: number; kmToGo: number; cover: number; near?: { city: string; km: number } }
export interface Flight { from: string; to: string; km: number; hours: number; departs: number; arrives: number; captain: string; legs: Leg[]; seconds: number }

const wrap = (lon: number): number => ((((lon + 180) % 360) + 360) % 360) - 180

// Along the great circle, with the course being flown there.
export function fixAt(from: string, to: string, f: number): Fix {
  const a = getCity(from), b = getCity(to)
  const vec = (c: { lat: number; lon: number }) => [Math.cos(c.lat * RAD) * Math.cos(c.lon * RAD), Math.cos(c.lat * RAD) * Math.sin(c.lon * RAD), Math.sin(c.lat * RAD)] as const
  const p = vec(a), q = vec(b), angle = Math.acos(Math.min(1, Math.max(-1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2]))) || 1e-6
  const at = (t: number) => {
    const u = Math.sin((1 - t) * angle) / Math.sin(angle), v = Math.sin(t * angle) / Math.sin(angle)
    const [x, y, z] = [0, 1, 2].map((i) => u * p[i]! + v * q[i]!) as [number, number, number]
    return { lat: Math.atan2(z, Math.hypot(x, y)) / RAD, lon: Math.atan2(y, x) / RAD }
  }
  const here = at(f), step = 0.002, [s, e] = f > 0.5 ? [at(f - step), here] : [here, at(f + step)]
  return { ...here, heading: bearing(s, e) }
}
function bearing(s: { lat: number; lon: number }, e: { lat: number; lon: number }): number {
  const dl = (e.lon - s.lon) * RAD
  const y = Math.sin(dl) * Math.cos(e.lat * RAD), x = Math.cos(s.lat * RAD) * Math.sin(e.lat * RAD) - Math.sin(s.lat * RAD) * Math.cos(e.lat * RAD) * Math.cos(dl)
  return (Math.atan2(y, x) / RAD + 360) % 360
}
function apart(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const h = Math.sin(((b.lat - a.lat) * RAD) / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(((b.lon - a.lon) * RAD) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(h))
}
// The nearest city out of a left-hand window, if one is in sight.
function abeam(fix: Fix, skip: readonly string[]): Leg['near'] {
  let best: Leg['near']
  for (const c of CITIES) {
    if (skip.includes(c.id)) continue
    const km = apart(fix, c), side = (fix.heading - bearing(fix, c) + 360) % 360
    if (km <= 420 && km >= 30 && side > 50 && side < 130 && (!best || km < best.km)) best = { city: c.id, km }
  }
  return best
}

export function localWeather(state: GameState, city: string, hq: string): Weather {
  // The home airport has the weather the office window shows.
  return weatherOf(city === hq ? state : { ...state, seed: `${state.seed}|${city}` }, city)
}

export function planFlight(state: GameState, seat: number, plane: Pick<OwnedAircraft, 'id' | 'type'>, from: string, to: string): Flight {
  const hq = state.airlines[seat]!.hq, km = distanceKm(from, to), hours = km / getAircraftType(plane.type).speedKmh + 0.5
  const seed = fnv1a(`${state.seed}|seat|${state.turn}|${plane.id}|${from}`)
  const departs = 6 + (seed % 33) / 2 // 06:00 to 22:00, on the half hour
  const zone = Math.round((getCity(to).lon - getCity(from).lon) / 15)
  const clock = (h: number): number => ((h % 24) + 24) % 24
  // Sun time at a point on the way, so the light outside is the light there.
  const sun = (f: number, fix: Fix): number => clock(departs + hours * f + wrap(fix.lon - getCity(from).lon) / 15)
  const stops = km < 900 ? [0.5] : km < 3500 ? [0.36, 0.68] : [0.24, 0.5, 0.76]
  const leg = (kind: Leg['kind'], f: number, seconds: number, weather: Weather): Leg => {
    const fix = fixAt(from, to, f)
    // Over the way there are clouds, or few, or a whole floor of them.
    const cover = kind === 'cruise' ? [0.5, 0.66, 0.6, 0.86][(seed >>> Math.round(f * 20)) % 4]! : { clear: 0.45, cloud: 0.74, rain: 1, snow: 1, ash: 1 }[weather]
    return { kind, seconds, fix, weather, hour: sun(f, fix), kmToGo: Math.round(km * (1 - f)), cover }
  }
  const seen = [from, to]
  const legs: Leg[] = [
    leg('climb', 0, 11, localWeather(state, from, hq)),
    ...stops.map((f) => {
      const l = leg('cruise', f, 8, 'clear'), near = abeam(l.fix, seen)
      if (near) seen.push(near.city)
      return near ? { ...l, near } : l
    }),
    leg('descent', 1, 11, localWeather(state, to, hq)),
  ]
  return { from, to, km, hours, departs, arrives: clock(departs + hours + zone), captain: execPerson(state, `captain|${plane.id}`).name.split(' ').slice(1).join(' '), legs, seconds: legs.reduce((n, l) => n + l.seconds, 0) }
}

export const clockText = (h: number): string => { const m = Math.round(h * 12) * 5 % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}` }
export const durationText = (h: number): string => { const m = Math.round(h * 12) * 5; return m < 60 ? `${m} minutes` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` }

// What the water is called. Boxes, checked from the small seas outwards.
const SEAS: readonly (readonly [string, number, number, number, number])[] = [
  ['the Mediterranean', 30, 46, -5, 36], ['the Black Sea', 40, 47, 27, 42], ['the Red Sea', 12, 30, 32, 44], ['the Gulf', 23, 31, 47, 57],
  ['the Caribbean', 9, 22, -88, -60], ['the Gulf of Mexico', 18, 31, -98, -81], ['the North Sea', 51, 62, -3, 9], ['the Baltic', 53, 66, 10, 30],
  ['the Arabian Sea', 5, 25, 51, 77], ['the Bay of Bengal', 5, 23, 80, 98], ['the South China Sea', 0, 23, 100, 121], ['the Sea of Japan', 34, 50, 128, 141],
  ['the Tasman Sea', -46, -28, 148, 174], ['Hudson Bay', 51, 66, -95, -77],
]
export function seaAt(lat: number, lon: number): string {
  for (const [name, s, n, w, e] of SEAS) if (lat >= s && lat <= n && lon >= w && lon <= e) return name
  if (lat > 68) return 'the Arctic Ocean'
  if (lat < -58) return 'the Southern Ocean'
  if (lon >= 20 && lon < (lat < 0 ? 142 : 100)) return 'the Indian Ocean'
  const pacificEast = lat > 17 ? -100 : lat > 8 ? -84 : -70
  return lon > pacificEast && lon < 20 ? 'the Atlantic' : 'the Pacific'
}

const OUTSIDE: Record<Weather, string> = { clear: 'the sky is clear', cloud: 'it is cloudy', rain: 'it is raining', snow: 'it is snowing', ash: 'there is ash in the air' }

export function announcement(state: GameState, seat: number, flight: Flight, index: number, plane: Pick<OwnedAircraft, 'id' | 'type' | 'cabin'>, route: Pick<Route, 'lastLoadFactorBp' | 'lastPax' | 'history'>, ship: string | null, water: boolean): string {
  const leg = flight.legs[index]!, model = getAircraftType(plane.type).name, to = getCity(flight.to).name
  if (leg.kind === 'climb') {
    const hello = flight.departs < 12 ? 'Good morning' : flight.departs < 18 ? 'Good afternoon' : 'Good evening'
    const seats = cabinSeats(plane.type, plane.cabin), taken = Math.round((seats * route.lastLoadFactorBp) / 10000)
    const crowd = route.history.length === 0 ? 'You are among the first ever to fly this route with us.' : taken >= seats ? `All ${seats} seats are taken today.` : `${taken} of our ${seats} seats are taken today.`
    return `${hello}, this is Captain ${flight.captain}. Welcome aboard ${ship ? `${ship}, our ${model}` : `our ${model}`} to ${to}. Flying time is ${durationText(flight.hours)}. ${crowd}`
  }
  if (leg.kind === 'descent') return `Welcome to ${to}. It is ${clockText(flight.arrives)} here and ${OUTSIDE[leg.weather]}. Thank you for flying ${state.airlines[seat]!.name}.`
  const togo = `${leg.kmToGo.toLocaleString('en-US')} km to go.`
  if (leg.near) return `On the left is ${getCity(leg.near.city).name}, about ${Math.round(leg.near.km / 10) * 10} km away. ${togo}`
  // The second stretch of the same view gets something else to think about.
  if (index > 1 && !flight.legs[index - 1]!.near && route.lastPax > 0) {
    if (index === 2) return `${leg.kmToGo * 2.2 > flight.km ? 'We are halfway there.' : 'Most of the way is behind us.'} ${route.lastPax.toLocaleString('en-US')} people flew this route with us last quarter. ${togo}`
    return `We will start down shortly. ${to} reports that ${OUTSIDE[flight.legs.at(-1)!.weather]}. ${togo}`
  }
  if (water) return `That is ${seaAt(leg.fix.lat, leg.fix.lon)} below us. ${togo}`
  const closest = CITIES.reduce((a, b) => (apart(leg.fix, a) <= apart(leg.fix, b) ? a : b))
  return `We are over ${REGION_NAMES[closest.region]}, with ${leg.kmToGo.toLocaleString('en-US')} km to go.`
}

export interface View { leg: number; t: number; alt: number; along: number; cloud: number; cover: number; bank: number; hour: number; fade: number }
const ease = (x: number): number => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c) }

// Where the seat is at a moment of the ride: height and distance flown in km
// (both stretched so that the world is worth looking at), and the cloud deck.
export function viewAt(flight: Flight, at: number): View {
  let t = Math.min(flight.seconds - 1e-3, Math.max(0, at)), leg = 0
  while (t >= flight.legs[leg]!.seconds) { t -= flight.legs[leg]!.seconds; leg++ }
  const { kind, cover, hour, seconds } = flight.legs[leg]!
  const edge = Math.min(1, t / 0.7, (seconds - t) / 0.7)
  const fade = (leg === 0 && t < 1) || (leg === flight.legs.length - 1 && seconds - t < 1) ? 1 : ease(edge)
  if (kind === 'cruise') return { leg, t, alt: 26, along: (t - seconds / 2) * 9, cloud: 7, cover, bank: 0, hour, fade }
  // Climbing out, or the same thing backwards.
  const s = kind === 'climb' ? t : seconds - t
  const alt = s < 3 ? 0.012 : 0.012 * Math.pow(500, ease((s - 3) / 8) * 0.55 + ((s - 3) / 8) * 0.45)
  const run = s < 3 ? 0.028 * s * s : 0.252 + 0.17 * (s - 3) + 0.045 * (s - 3) ** 2 + 0.012 * (s - 3) ** 3
  const bank = s > 5 ? Math.sin(Math.min(1, (s - 5) / 4) * Math.PI) * 7 : 0
  return { leg, t, alt, along: kind === 'climb' ? run : -run, cloud: 2.6, cover, bank, hour, fade }
}
