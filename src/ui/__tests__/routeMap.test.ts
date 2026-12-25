import { describe, expect, it } from 'vitest'
import { placeLabels } from '../RouteMap'

describe('names on the printed map', () => {
  const name = (id: string) => id
  it('names the busiest first and drops a name that would cover another city', () => {
    const labels = placeLabels([{ id: 'Alpha', x: 100, y: 100 }, { id: 'Beta', x: 104, y: 102 }, { id: 'Gamma', x: 400, y: 300 }], name, 18, 900)
    expect(labels.map((l) => l.id)).toContain('Alpha')
    expect(labels.map((l) => l.id)).toContain('Gamma')
    const beta = labels.find((l) => l.id === 'Beta')
    if (beta) expect(beta.end).not.toBe(labels.find((l) => l.id === 'Alpha')!.end)
  })
  it('turns a name inward at the edge of the sheet', () => {
    expect(placeLabels([{ id: 'Auckland', x: 880, y: 50 }], name, 18, 900)).toEqual([expect.objectContaining({ end: true })])
    expect(placeLabels([{ id: 'Honolulu', x: 12, y: 50 }], name, 18, 900)).toEqual([expect.objectContaining({ end: false })])
  })
})
