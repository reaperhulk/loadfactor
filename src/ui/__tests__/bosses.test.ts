import { describe, expect, it } from 'vitest'
import { applyCommand, newGame, type GameEvent } from '../../engine'
import { botCommands } from '../../harness/bots'
import { getCity } from '../../data/cities'
import { bossLine, execPerson, bossOf, callLine, standingWord, wordOfTheQuarter } from '../bosses'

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

  it('picks up the phone in the mood its standing deserves, and answers every topic', () => {
    const s = structuredClone(state)
    for (const rival of s.airlines.slice(1)) {
      const mood = (standing: number) => { rival.standing = [standing]; return callLine(s, rival, 0).mood }
      expect([mood(-40), mood(0), mood(40)]).toEqual(['cross', 'calm', 'warm'])
      for (const topic of ['agreed', 'betrayed', 'sold', 'caught', 'asking'] as const) expect(bossLine(s, rival, topic).text).not.toMatch(/[{}]/)
    }
    expect(wordOfTheQuarter(s, [{ type: 'cartel_fined', airline: 0, rival: 2, fineK: 5 }], 0)).toMatchObject({ airline: 2, mood: 'cross' })
  })

  it('has a rival who flies there say something when your landmark opens', () => {
    const s = structuredClone(state), city = s.airlines[1]!.hq
    s.airlines[1]!.routes = [{ id: 1, from: city, to: 'ORD' } as never]
    const opened = (airline: number, where: string): GameEvent[] => [{ type: 'landmark_opened', airline, landmark: 'opera', city: where }]
    const word = wordOfTheQuarter(s, opened(0, city), 0)
    expect(word).toMatchObject({ airline: 1, mood: 'warm' })
    expect(word!.text).not.toMatch(/[{}]/)
    expect(wordOfTheQuarter(s, opened(0, 'SYD'), 0)).toBeNull()
    expect(wordOfTheQuarter(s, opened(1, city), 0)).toBeNull()
  })

  it('mentions the part of their home airport that you own', () => {
    const s = structuredClone(state)
    for (const rival of s.airlines.slice(1)) {
      const lines = [0, 1, 5].map((lots) => {
        s.airlines[0]!.stakes = lots ? [{ city: rival.hq, lots, paidK: 1, valueK: 1 }] : []
        return callLine(s, rival, 0).text
      })
      expect(new Set(lines).size).toBe(3)
      expect(lines[1]).toContain(getCity(rival.hq).name)
      expect(lines.join()).not.toMatch(/[{}]/)
    }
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

describe('people on the yearly market', () => {
  it('never puts one name to two faces in a year', () => {
    for (let s = 0; s < 40; s++) for (let year = 0; year < 20; year++) {
      const names = [0, 1, 2, 3].map((place) => execPerson({ seed: `market${s}` }, `${year}-${place}`).name)
      expect(new Set(names).size).toBe(4)
    }
  })
})
