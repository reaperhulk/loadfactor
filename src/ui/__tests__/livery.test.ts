import { describe, expect, it } from 'vitest'
import { newGame } from '../../engine'
import { EMBLEMS, PLAIN, SCHEMES, readLivery, rivalLivery } from '../livery'
import { stationOf } from '../ProductionLine'

describe('liveries', () => {
  it('reads back what it saves and refuses anything else', () => {
    for (const s of SCHEMES) for (const e of EMBLEMS) {
      const livery = { scheme: s.id, emblem: e.id, trim: '#1f8a70' }
      expect(readLivery(JSON.parse(JSON.stringify(livery)))).toEqual(livery)
    }
    for (const bad of [null, undefined, 'classic', {}, { ...PLAIN, scheme: 'camouflage' }, { ...PLAIN, emblem: 'skull' }, { ...PLAIN, trim: 'url(https://example.test)' }, { ...PLAIN, trim: 7 }]) expect(readLivery(bad)).toBeNull()
  })

  it('paints rivals the same way all career, and never two with one emblem', () => {
    for (const seed of ['a', 'b', 'c', 'd', 'e']) {
      const rivals = newGame('jet_age', seed).airlines.slice(1), looks = rivals.map((r) => rivalLivery(seed, r))
      expect(rivals.map((r) => rivalLivery(seed, r))).toEqual(looks)
      expect(new Set(looks.map((l) => l.emblem)).size).toBe(rivals.length)
      expect(new Set(looks.map((l) => l.color)).size).toBe(rivals.length)
      for (const l of looks) expect(readLivery(l)).not.toBeNull()
    }
  })

  it('moves an order one station a quarter and finishes in the paint shop', () => {
    expect([5, 4, 3, 2, 1].map(stationOf)).toEqual([1, 1, 2, 3, 4])
  })
})
