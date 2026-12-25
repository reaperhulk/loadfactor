import { describe, expect, it } from 'vitest'
import { applyCommand, newGame, type GameEvent } from '../../engine'
import { botCommands } from '../../harness/bots'
import { bossOf, standingWord, wordOfTheQuarter } from '../bosses'

describe('rival bosses', () => {
  const state = newGame('jet_age', 'bosses')
  const report: GameEvent[] = [{ type: 'quarter_report' } as GameEvent]

  it('gives the same person to the same airline, and authored founders everywhere', () => {
    const albion = state.airlines[1]!
    expect(bossOf(state, albion)).toEqual(bossOf(state, albion))
    expect(bossOf({ seed: 'another' }, albion).name).toBe('Rosalind Ashcombe')
    expect(bossOf({ seed: 'another' }, albion).look.hair).toBe(bossOf(state, albion).look.hair)
  })

  it('speaks up when a rival opens on the player’s pair, and not otherwise', () => {
    const s = structuredClone(state)
    s.airlines[0]!.routes = [{ id: 1, from: 'JFK', to: 'ORD' } as never]
    const opened = (from: string, to: string): GameEvent[] => [{ type: 'route_opened', airline: 3, routeId: 9, from, to }]
    expect(wordOfTheQuarter(s, opened('ORD', 'JFK'), 0)).toMatchObject({ airline: 3 })
    expect(wordOfTheQuarter(s, opened('ORD', 'JFK'), 0)!.text).toContain('ORD–JFK')
    expect(wordOfTheQuarter(s, opened('LHR', 'FCO'), 0)).toBeNull()
  })

  it('announces a raid only in the quarter it is named, and only to its target', () => {
    const s = structuredClone(state)
    s.turn = 8
    s.airlines[0]!.routes = [{ id: 1, from: 'JFK', to: 'MIA' } as never]
    for (const a of s.airlines) delete a.campaign
    s.airlines[2]!.campaign = { kind: 'raid', city: 'MIA', pair: 'JFK-MIA', target: 0, fromTurn: 8, untilTurn: 16 }
    expect(wordOfTheQuarter(s, report, 0)).toMatchObject({ airline: 2, mood: 'smug' })
    expect(standingWord(s, s.airlines[2]!, 0)?.text).toContain('JFK–MIA')
    s.turn = 9
    expect(wordOfTheQuarter(s, report, 0)).toBeNull()
  })

  it('never calls every quarter, never leaves a template hole, and never throws over a career', () => {
    let s = newGame('jet_age', 'boss-career')
    let words = 0
    while (s.phase === 'planning') {
      for (const c of botCommands(s, 'greedy')) s = applyCommand(s, c).state
      const r = applyCommand(s, { type: 'end_quarter' })
      s = r.state
      const word = wordOfTheQuarter(s, r.events, 0)
      if (word) { words++; expect(word.text).not.toMatch(/[{}]/) }
    }
    expect(words).toBeGreaterThan(5)
    expect(words).toBeLessThan(60)
  })
})
