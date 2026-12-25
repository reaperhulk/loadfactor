import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { MEDALS, marksOf, medalFor, nextMark } from '../../data/medals'
import { SCENARIOS, SHORT_SCENARIOS, objectiveOf } from '../../data/scenarios'
import { RULES_VERSION } from '../../engine/version'

// Two rules versions of the same matrix: rules 11 changed the news, not the
// size of a win, and four seeds alone would make the marks chase noise.
// The v18 report holds only the two mandates that arrived with it.
type Row = { scenario: string; phase: string; score: number }
const report = ['v10', 'v11', 'v18'].flatMap((v) => JSON.parse(readFileSync(`fixtures/balance-${v}-report.json`, 'utf8')) as Row[])

describe('medals', () => {
  for (const { id } of [...SCENARIOS, ...SHORT_SCENARIOS]) {
    it(`${id}: silver is a good win and gold a rare one, both within reach`, () => {
      const target = objectiveOf(id, RULES_VERSION).target, marks = marksOf(id, target)
      expect(marks.bronze).toBeLessThan(marks.silver)
      expect(marks.silver).toBeLessThan(marks.gold)
      const wins = report.filter((r) => r.scenario === id && r.phase === 'won').map((r) => medalFor(id, target, r.score))
      const share = (from: number) => wins.filter((m) => m && MEDALS.indexOf(m) >= from).length / wins.length
      expect(share(2)).toBeGreaterThan(0)
      expect(share(2)).toBeLessThanOrEqual(0.34)
      expect(share(1)).toBeGreaterThan(share(2))
      expect(share(1)).toBeLessThan(0.85)
    })
  }

  it('names the next mark until there is none', () => {
    const target = objectiveOf('jet_age', RULES_VERSION).target
    expect(nextMark('jet_age', target, 0)?.medal).toBe('bronze')
    expect(nextMark('jet_age', target, target)?.medal).toBe('silver')
    expect(nextMark('jet_age', target, marksOf('jet_age', target).gold)).toBeNull()
    expect(medalFor('jet_age', target, target - 1)).toBeNull()
  })
})
