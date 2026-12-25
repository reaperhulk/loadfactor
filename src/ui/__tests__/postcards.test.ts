import { describe, expect, it } from 'vitest'
import { CITIES, CITY_IDS } from '../../data/cities'
import { applyCommand, newGame } from '../../engine'
import { FRAMES, LANDMARKS } from '../posterArt'
import { PALETTES, POSTER_CITIES, posterFor } from '../posters'
import { collectPostcards, newPostcards, shelves, type Racks } from '../postcards'

describe('travel posters', () => {
  it('prints one sheet for every city on the map, from shapes that exist', () => {
    expect([...POSTER_CITIES].sort()).toEqual([...CITY_IDS])
    for (const city of CITIES) {
      const p = posterFor(city.id)
      expect(LANDMARKS[p.landmark], `${city.id} landmark`).toBeDefined()
      expect(FRAMES[p.frame], `${city.id} frame`).toBeDefined()
      expect(PALETTES[p.palette], `${city.id} palette`).toBeDefined()
      expect(['sea', 'land', 'street', 'snow', 'sand']).toContain(p.ground)
      expect(p.line.length, `${city.id} copy`).toBeGreaterThan(8)
      expect(p.line.length, `${city.id} copy`).toBeLessThanOrEqual(48)
    }
  })
  it('says something different about each city', () => {
    expect(new Set(POSTER_CITIES.map((c) => posterFor(c).line)).size).toBe(POSTER_CITIES.length)
  })
  it('hangs every landmark somewhere, with sound path data', () => {
    const used = new Set(POSTER_CITIES.map((c) => posterFor(c).landmark))
    for (const [name, parts] of Object.entries(LANDMARKS)) {
      expect(used.has(name as keyof typeof LANDMARKS), `${name} is unused`).toBe(true)
      for (const [, d] of parts) expect(d, name).not.toMatch(/NaN|undefined|Infinity/)
    }
  })
})

describe('postcards', () => {
  it('collects a city when passengers first land there, and keeps it after the route closes', () => {
    let state = newGame('jet_age', 'postcards')
    let racks: Racks = {}
    const fly = () => {
      const turn = state.turn
      state = applyCommand(state, { type: 'end_quarter' }).state
      racks = collectPostcards(racks, state, turn, [0])
    }
    const me = state.airlines[0]!
    state = applyCommand(state, { type: 'open_route', from: me.hq, to: 'ORD', aircraftId: me.fleet[0]!.id, frequency: 5 }).state
    expect(collectPostcards(racks, state, 0, [0])).toBe(racks) // open, not yet flown
    fly()
    expect(racks[0]).toEqual({ [me.hq]: 0, ORD: 0 })
    expect(newPostcards(racks[0]!, 0, me.hq)).toEqual([me.hq, 'ORD'])
    const route = state.airlines[0]!.routes[0]!
    state = applyCommand(state, { type: 'close_route', routeId: route.id }).state
    fly()
    expect(racks[0]).toEqual({ [me.hq]: 0, ORD: 0 })
    expect(newPostcards(racks[0]!, 1, me.hq)).toEqual([])
    const na = shelves(racks[0]!).find((s) => s.region === 'na')!
    expect(na.have).toEqual([me.hq, 'ORD'])
    expect(shelves(racks[0]!).reduce((n, s) => n + s.have.length + s.missing.length, 0)).toBe(CITIES.length)
  })
})
