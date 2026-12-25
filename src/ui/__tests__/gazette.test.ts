import { describe, expect, it } from 'vitest'
import { applyCommand, endQuarter, newGame, type GameEvent } from '../../engine'
import { botCommands } from '../../harness/bots'
import { frontPage } from '../gazette'

describe('the front page', () => {
  it('prints a full, repeatable paper every quarter of every era, and rarely the same lead twice', () => {
    for (const scenario of ['jet_age', 'oil_crisis', 'deregulation', 'lcc_wars', 'open_skies']) {
      let s = newGame(scenario, 'press'), last = '', repeats = 0, quarters = 0
      while (s.phase === 'planning' && quarters < 48) {
        for (const c of botCommands(s, 'greedy')) s = applyCommand(s, c).state
        const r = applyCommand(s, { type: 'end_quarter' })
        s = r.state
        const page = frontPage(s, r.events, 0)!
        expect(frontPage(s, r.events, 0)).toEqual(page)
        for (const story of [page.lead, ...page.also]) {
          expect(story.headline.length).toBeLessThan(75)
          expect(`${story.headline} ${story.deck}`).not.toMatch(/[{}]|undefined|NaN/)
        }
        expect(new Set([page.lead, ...page.also].map((x) => x.key)).size).toBe(page.also.length + 1)
        if (page.lead.headline === last) repeats++
        last = page.lead.headline
        quarters++
      }
      expect(repeats, scenario).toBeLessThanOrEqual(3)
    }
  }, 60_000)

  it('puts the biggest story first', () => {
    let s = newGame('jet_age', 'press')
    s = applyCommand(s, { type: 'end_quarter' }).state
    const events: GameEvent[] = [{ type: 'project_opened', airline: 1, project: 'academy', stage: 1 }, { type: 'airline_bankrupt', airline: 2 }]
    expect(frontPage(s, events, 0)!.lead.headline).toContain('is no more')
  })
  it('leads with an airline sold while the quarter was planned', () => {
    const state = endQuarter(newGame('jet_age', 'sale')).state
    state.airlines[1]!.soldTo = { airline: 0, turn: state.airlines[0]!.history.at(-1)!.turn, priceK: 90_000, merger: true }
    expect(frontPage(state, [], 0)!.lead.headline).toBe(`${state.airlines[0]!.name} buys ${state.airlines[1]!.name}`)
    state.airlines[1]!.soldTo!.turn--
    expect(frontPage(state, [], 0)?.lead.headline ?? '').not.toContain(' buys ')
  })
})
