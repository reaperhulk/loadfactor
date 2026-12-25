import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SHORT_SCENARIOS } from '../../data/scenarios'
import { dailyMedal, dailyScenario, dailySeed, dailyShareText, dailyStreak, dayOf, lastWeek, loadDaily, recordDaily } from '../daily'

const DAY = '2026-12-25'

describe('the daily challenge', () => {
  beforeEach(() => {
    const store = new Map<string, string>()
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) })
  })

  it('works through every short scenario before repeating one', () => {
    const days = Array.from({ length: SHORT_SCENARIOS.length }, (_, i) => dayOf(Date.parse('2027-01-05') + i * 86_400_000))
    expect(new Set(days.map((d) => dailyScenario(d).id)).size).toBe(SHORT_SCENARIOS.length)
    // Flown before the last two mandates joined: these days keep what they had.
    expect(['2026-12-24', DAY, '2026-12-26'].map((d) => dailyScenario(d).id)).toEqual(['hub_defense', 'supersonic', 'island_time'])
    expect(lastWeek(DAY)).toEqual(['2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', DAY])
  })

  it('keeps the best flight of the day, and only for the scenario of the day', () => {
    const { id } = dailyScenario(DAY), other = SHORT_SCENARIOS.find((s) => s.id !== id)!.id
    recordDaily(other, dailySeed(DAY), { score: 9, won: true })
    recordDaily(id, 'copper-meridian-42', { score: 9, won: true })
    recordDaily(id, 'daily-soon', { score: 9, won: true })
    expect(loadDaily()).toEqual({})
    recordDaily(id, dailySeed(DAY), { score: 50, won: false })
    recordDaily(id, dailySeed(DAY), { score: 40, won: true })
    recordDaily(id, dailySeed(DAY), { score: 90, won: false })
    recordDaily(id, dailySeed(DAY), { score: 30, won: true })
    expect(loadDaily()).toEqual({ [DAY]: { score: 40, won: true } })
  })

  it('counts days in a row, leaving today open', () => {
    const r = { score: 1, won: false }
    expect(dailyStreak({}, DAY)).toBe(0)
    expect(dailyStreak({ '2026-12-24': r, '2026-12-23': r, '2026-12-21': r }, DAY)).toBe(2)
    expect(dailyStreak({ [DAY]: r, '2026-12-24': r }, DAY)).toBe(2)
  })

  it('writes a result worth pasting', () => {
    const target = 1e12, r = { score: target, won: true }
    expect(dailyMedal(DAY, r)).toBe('gold')
    expect(dailyMedal(DAY, { ...r, won: false })).toBeNull()
    expect(dailyShareText(DAY, r, 3)).toMatch(/^Load Factor daily 2026-12-25: .+ 🥇 .+, 3 days in a row$/)
  })

  it('survives a damaged log', () => {
    localStorage.setItem('loadfactor:daily:v1', '{"2026-12-25":{"score":"x"},"2026-12-24":null}')
    expect(loadDaily()).toEqual({})
  })
})
