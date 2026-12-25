import { describe, expect, it } from 'vitest'
import { applyCommand, newGame } from '../../engine'
import { botCommands } from '../../harness/bots'
import { careerStory, epitaph, type StoryQuarter } from '../story'

function career(bot: 'greedy' | null, quarters: number) {
  let state = newGame('jet_age', 'story')
  const archive: StoryQuarter[] = []
  for (let q = 0; q < quarters && state.phase === 'planning'; q++) {
    if (bot) for (const command of botCommands(state, bot)) state = applyCommand(state, command).state
    const turn = state.turn, result = applyCommand(state, { type: 'end_quarter' })
    state = result.state
    archive.push({ turn, events: result.events })
  }
  return { state, archive }
}

describe('the company history', () => {
  const { state, archive } = career('greedy', 40)
  it('tells a few true things in order, one a quarter', () => {
    const story = careerStory(state, archive, 0)
    expect(story.length).toBeGreaterThan(3)
    expect(story.length).toBeLessThanOrEqual(8)
    expect(story[0]!.title).toBe('First flight')
    expect(new Set(story.map((c) => c.turn)).size).toBe(story.length)
    expect(story.map((c) => c.turn)).toEqual([...story.map((c) => c.turn)].sort((a, b) => a - b))
    const profits = state.airlines[0]!.history.map((h) => h.profit)
    const best = story.find((c) => c.title === 'The best quarter of all')
    if (best) expect(profits[best.turn]).toBe(Math.max(...profits))
  })
  it('only calls a quarter the first profit when it was', () => {
    const quarter = (turn: number, profit: number) => ({ turn, events: [{ type: 'quarter_report', airline: 0, profit, pax: 0 }] }) as unknown as StoryQuarter
    const black = (profits: number[]) => careerStory(newGame('jet_age', 's'), profits.map((p, i) => quarter(i, p)), 0).filter((c) => c.title === 'Into the black').map((c) => c.turn)
    expect(black([-5, -3, 2, 9, -4, 1])).toEqual([2])
    expect(black([5, -3, 2, 9])).toEqual([])
  })
  it('an airline that never flew gets an honest epitaph and no invented first flight', () => {
    const idle = career(null, 60)
    expect(careerStory(idle.state, idle.archive, 0).some((c) => c.title === 'First flight')).toBe(false)
    expect(epitaph(idle.state, 0).title).toBe('A brief flight')
    expect(epitaph(state, 0).because.length).toBeGreaterThan(10)
  })
  it('remembers being first with a new type, and a second home', () => {
    const s = newGame('jet_age', 's')
    // The 707 goes on sale in 1962; only a launch customer has one as 1961 ends.
    const got = (turn: number) => careerStory(s, [{ turn, events: [{ type: 'aircraft_delivered', airline: 0, aircraftId: 9, aircraftType: 'b707' }, { type: 'base_opened', airline: 1, city: 'LHR' }] }], 0).map((c) => c.title)
    expect(got(7)).toEqual(['First in the world with the Boeing 707-320B'])
    expect(got(8)).toEqual([])
    expect(careerStory(s, [{ turn: 9, events: [{ type: 'base_opened', airline: 0, city: 'LHR' }] }], 0)[0]!.title).toBe('A second home in London')
  })
  it('remembers a rival bought in its prime', () => {
    const sold = structuredClone(state)
    sold.airlines[1]!.soldTo = { airline: 0, turn: 20, priceK: 90_000, merger: true }
    expect(careerStory(sold, archive, 0)).toContainEqual(expect.objectContaining({ turn: 20, title: `${sold.airlines[1]!.name} joins the family` }))
    expect(epitaph(sold, 0).title).toBe('The dealmaker')
    // Bought by somebody else, it is nobody's family here.
    sold.airlines[1]!.soldTo!.airline = 2
    expect(careerStory(sold, archive, 0).some((c) => c.title.includes('joins the family'))).toBe(false)
  })
})
