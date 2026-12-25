import { describe, expect, it } from 'vitest'
import { CITIES, distanceKm } from '../../data/cities'
import { newGame } from '../../engine'
import { sunFrom } from '../windowScene'
import { announcement, clockText, durationText, fixAt, planFlight, seaAt, viewAt } from '../windowSeat'

const state = newGame('jet_age', 'window'), plane = { id: 3, type: 'b707', cabin: 2 as const }
const route = { lastLoadFactorBp: 7200, lastPax: 4100, history: [] as never[] }

describe('the window seat', () => {
  it('flies the great circle, starting and ending at the airports', () => {
    const at = CITIES.find((c) => c.id === 'JFK')!, mid = fixAt('JFK', 'LHR', 0.5)
    expect(fixAt('JFK', 'LHR', 0).lat).toBeCloseTo(at.lat, 3)
    expect(fixAt('JFK', 'LHR', 0).lon).toBeCloseTo(at.lon, 3)
    expect(mid.lat).toBeGreaterThan(51)
    expect(fixAt('JFK', 'LHR', 0).heading).toBeGreaterThan(30)
    expect(fixAt('JFK', 'LHR', 0).heading).toBeLessThan(70)
  })

  it('never jumps within a leg, and stays above the ground, on short and long flights', () => {
    for (const [from, to] of [['LHR', 'CDG'], ['JFK', 'LHR'], ['SYD', 'LAX'], ['HND', 'SFO']] as const) {
      const flight = planFlight(state, 0, plane, from, to)
      let last = viewAt(flight, 0)
      for (let t = 0.05; t <= flight.seconds; t += 0.05) {
        const now = viewAt(flight, t)
        expect(now.alt).toBeGreaterThan(0)
        if (now.leg === last.leg) {
          expect(now.along).toBeGreaterThanOrEqual(last.along - 1e-6)
          expect(Math.abs(Math.log(now.alt / last.alt))).toBeLessThan(0.12)
        }
        last = now
      }
      expect(last.leg).toBe(flight.legs.length - 1)
    }
  })

  it('has something true and whole to say on every leg, anywhere', () => {
    for (const [i, a] of CITIES.entries()) {
      const b = CITIES[(i * 37 + 11) % CITIES.length]!
      if (a.id === b.id) continue
      const flight = planFlight(state, 0, plane, a.id, b.id)
      expect(flight.km).toBe(distanceKm(a.id, b.id))
      flight.legs.forEach((_, n) => {
        const words = announcement(state, 0, flight, n, plane, route, 'Vega', n % 2 === 0)
        expect(words).not.toMatch(/undefined|NaN|[{}]/)
        expect(words.endsWith('.')).toBe(true)
      })
      const near = flight.legs.flatMap((l) => (l.near ? [l.near.city] : []))
      expect(new Set(near).size).toBe(near.length)
      expect(near).not.toContain(a.id)
      expect(near).not.toContain(b.id)
    }
  })

  it('knows the oceans, the clock and where the sun is', () => {
    expect(['50,-30', '0,-140', '-20,80', '37,18', '15,-75', '-35,160', '10,-120', '12,-80'].map((p) => seaAt(...(p.split(',').map(Number) as [number, number])))).toEqual(['the Atlantic', 'the Pacific', 'the Indian Ocean', 'the Mediterranean', 'the Caribbean', 'the Tasman Sea', 'the Pacific', 'the Caribbean'])
    expect([clockText(0), clockText(23.99), clockText(7.5), durationText(0.75), durationText(7), durationText(7.2)]).toEqual(['00:00', '00:00', '07:30', '45 minutes', '7 h', '7 h 10 min'])
    // Flying north at dawn the sun is behind you; at dusk it is out of the left window.
    expect(sunFrom({ lat: 0, heading: 0, hour: 18, season: 1 })[2]).toBeGreaterThan(0.9)
    expect(sunFrom({ lat: 0, heading: 0, hour: 6, season: 1 })[2]).toBeLessThan(-0.9)
    expect(sunFrom({ lat: 40, heading: 0, hour: 12, season: 2 })[1]).toBeGreaterThan(0.9)
  })
})
