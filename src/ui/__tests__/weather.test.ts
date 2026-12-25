import { describe, expect, it } from 'vitest'
import { newGame } from '../../engine'
import { weatherOf } from '../weather'

describe('the weather outside the window', () => {
  const base = newGame('jet_age', 'sky')
  const seen = (hq: string, season: number) => new Set(Array.from({ length: 200 }, (_, y) => weatherOf({ ...base, turn: y * 4 + season }, hq)))
  it('follows the season and the latitude, and never snows on Singapore', () => {
    expect(seen('JFK', 0)).toContain('snow')
    expect(seen('JFK', 2)).not.toContain('snow')
    for (let q = 0; q < 4; q++) expect(seen('SIN', q)).not.toContain('snow')
    // Summer in Sydney falls in the first quarter.
    expect([...seen('SYD', 0)].sort()).toEqual([...seen('JFK', 2)].sort())
  })
  it('is the same every time, and shows an ash cloud while one hangs there', () => {
    expect(weatherOf(base, 'JFK')).toBe(weatherOf(base, 'JFK'))
    const ash = { ...base, world: { ...base.world, events: [{ ...base.world.events[0]!, id: 'ash_cloud' }] } }
    expect(weatherOf(ash, 'JFK')).toBe('ash')
  })
})
