import { describe, expect, it } from 'vitest'
import { applyCommand, newGame } from '../../engine'
import { botCommands } from '../../harness/bots'
import { letterOf } from '../letters'

describe('letters from passengers', () => {
  it('brings a different, repeatable letter most quarters, about a route that is really flown', () => {
    const kinds = new Set<string>()
    for (const scenario of ['jet_age', 'open_skies', 'lcc_wars']) {
      let s = newGame(scenario, 'post'), last = '', repeats = 0
      expect(letterOf(s, 0)).toBeNull()
      for (let q = 0; q < 40 && s.phase === 'planning'; q++) {
        for (const c of botCommands(s, 'greedy')) s = applyCommand(s, c).state
        s = applyCommand(s, { type: 'end_quarter' }).state
        const letter = letterOf(s, 0)
        if (!letter) continue
        expect(letterOf(s, 0)).toEqual(letter)
        expect(letter.text).not.toMatch(/[{}]|undefined/)
        expect(s.airlines[0]!.routes.some((r) => r.id === letter.routeId && r.lastPax > 0)).toBe(true)
        if (letter.text === last) repeats++
        last = letter.text
        kinds.add(letter.kind)
      }
      expect(repeats, scenario).toBeLessThanOrEqual(3)
    }
    expect(kinds.size).toBeGreaterThanOrEqual(6)
  }, 60_000)

  it('only complains about what is true', () => {
    let s = newGame('jet_age', 'post')
    const plane = s.airlines[0]!.fleet[0]!
    s = applyCommand(s, { type: 'open_route', from: 'JFK', to: 'MIA', aircraftId: plane.id, frequency: 4, fareLevel: -1 }).state
    for (let q = 0; q < 12; q++) {
      s = applyCommand(s, { type: 'end_quarter' }).state
      expect(['dear', 'luxury', 'squeezed', 'spartan', 'tired']).not.toContain(letterOf(s, 0)!.kind)
    }
  })
})
