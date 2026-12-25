import { describe, expect, it } from 'vitest'
import { getLandmark, landmarkInText, LANDMARKS } from '../../data/landmarks'
import { applyCommand, endQuarter, newGame, type GameState } from '..'
import { careerQuarters } from '../encore'
import { forecastLandmark, forecastQuarter } from '../forecast'
import { landmarkBlocked, landmarkBp, landmarkCost } from '../landmarks'
import { projectDemandBp } from '../projects'
import { netWorth } from '../queries'

// A small airline with a very large treasury.
function rich(rules = 19): GameState {
  let state = newGame('jet_age', 'gift', undefined, undefined, rules)
  const me = state.airlines[0]!
  me.cash = 5_000_000
  state = applyCommand(state, { type: 'open_route', from: 'JFK', to: 'MIA', aircraftId: me.fleet[0]!.id, frequency: 10 }).state
  return applyCommand(state, { type: 'open_route', from: 'JFK', to: 'ORD', aircraftId: me.fleet[1]!.id, frequency: 10 }).state
}
const give = (s: GameState, landmark: 'garden' | 'observatory' | 'opera', city: string) => applyCommand(s, { type: 'give_landmark', landmark, city })

describe('rules 19 landmarks', () => {
  it('takes the price from the treasury for good, and opens on the day it said', () => {
    const before = rich(), given = give(before, 'garden', 'MIA')
    expect(given.events).toEqual([{ type: 'landmark_given', airline: 0, landmark: 'garden', city: 'MIA', cost: 30_000, opensTurn: 2 }])
    expect(netWorth(given.state.airlines[0]!)).toBe(netWorth(before.airlines[0]!) - 30_000)
    let state = given.state
    const opened: number[] = []
    for (let q = 0; q < 3; q++) {
      const next = endQuarter(state)
      state = next.state
      if (next.events.some((e) => e.type === 'landmark_opened' && e.city === 'MIA')) opened.push(state.turn)
    }
    expect(opened).toEqual([2])
  })

  it('allows one of each, one to a city, and one at a time', () => {
    const state = give(rich(), 'garden', 'MIA').state, me = (s: GameState) => s.airlines[0]!
    expect(landmarkBlocked(state, me(state), 'garden', 'ORD')).toBe('already given')
    expect(landmarkBlocked(state, me(state), 'opera', 'ORD')).toBe('another landmark is under construction')
    const later = endQuarter(endQuarter(state).state).state
    expect(landmarkBlocked(later, me(later), 'opera', 'MIA')).toBe('Miami already has a landmark')
    expect(landmarkBlocked(later, me(later), 'opera', 'LHR')).toBe('you do not fly there')
    expect(landmarkBlocked(later, me(later), 'opera', 'ORD')).toBeNull()
    const poor = { ...later, airlines: later.airlines.map((a) => (a.id === 0 ? { ...a, cash: 1000 } : a)) }
    expect(landmarkBlocked(poor, me(poor), 'opera', 'ORD')).toBe('insufficient cash')
    const last = { ...later, turn: careerQuarters(later) - getLandmark('opera').quarters }
    expect(landmarkBlocked(last, me(last), 'opera', 'ORD')).toBe('would not open before the career ends')
    for (const bad of [{ landmark: 'pyramid' as never, city: 'MIA' }, { landmark: 'opera' as const, city: 'ZZZ' }]) expect(applyCommand(later, { type: 'give_landmark', ...bad }).events[0]).toMatchObject({ type: 'command_rejected' })
  })

  it('draws visitors for whoever flies there, once it stands', () => {
    const state = rich()
    state.world.landmarks = [{ id: 'opera', city: 'MIA', giver: 0, opensTurn: 1, costK: 1 }, { id: 'garden', city: 'JFK', giver: 0, opensTurn: 0, costK: 1 }]
    expect(landmarkBp(state, 'JFK', 'MIA')).toBe(600)
    state.turn = 1
    expect(landmarkBp(state, 'JFK', 'MIA')).toBe(2100)
    expect(landmarkBp(state, 'LAX', 'ORD')).toBe(0)
    expect(projectDemandBp(state, [2], 'LHR', 'MIA') - projectDemandBp({ ...state, world: { ...state.world, landmarks: [] } }, [2], 'LHR', 'MIA')).toBe(1500)
    // Priced on a quarter nobody else has touched.
    const plain = rich()
    expect(forecastLandmark(plain, 0, 'tower', 'JFK')).toBeGreaterThanOrEqual(forecastQuarter(plain, 0).profit)
  })

  it('costs more with every one, inflates with the era, and stays out of older careers', () => {
    for (let i = 1; i < LANDMARKS.length; i++) expect(LANDMARKS[i]!.costK).toBeGreaterThan(LANDMARKS[i - 1]!.costK)
    const state = rich()
    expect(landmarkCost({ ...state, turn: 40 }, 'opera')).toBeGreaterThan(landmarkCost(state, 'opera'))
    expect(give(rich(18), 'garden', 'MIA').events[0]).toMatchObject({ type: 'command_rejected' })
    expect(LANDMARKS.map((l) => landmarkInText(l.id))).toContain('an opera house')
  })
})
