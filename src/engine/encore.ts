// Flying on. A career is scored once, when its era ends. A solo player whose
// airline is still solvent may then keep it, five years at a time. The first
// verdict stands whatever happens next, and nothing here runs until the
// command is given, so logs from every rules version replay unchanged.
import { ENCORE_MAX_QUARTERS, ENCORE_MAX_YEAR, ENCORE_QUARTERS } from '../data/constants'
import { getScenario } from '../data/scenarios'
import type { GameEvent, GameState } from './types'

// How long this career runs, including any years flown past the era.
export function careerQuarters(state: GameState): number {
  return getScenario(state.scenario).quarters + (state.encore?.quarters ?? 0)
}

export function flyOnBlocked(state: GameState): string | null {
  if (state.phase === 'planning') return 'the career is still running'
  if (state.airlines.filter((a) => a.controller === 'player').length !== 1) return 'only a solo career can fly on'
  const me = state.airlines[0]!
  if (me.bankrupt || me.insolventQuarters > 0 || state.turn < careerQuarters(state)) return 'the airline is out of money'
  const quarters = careerQuarters(state) + ENCORE_QUARTERS
  if (quarters > ENCORE_MAX_QUARTERS || getScenario(state.scenario).startYear + Math.ceil(quarters / 4) > ENCORE_MAX_YEAR) return 'the airline has seen enough for one lifetime'
  return null
}

export function flyOn(state: GameState): GameEvent {
  state.encore = {
    quarters: (state.encore?.quarters ?? 0) + ENCORE_QUARTERS,
    result: state.encore?.result ?? (state.phase === 'won' ? 'won' : 'lost'),
  }
  state.phase = 'planning'
  return { type: 'flew_on', airline: 0, quarters: ENCORE_QUARTERS }
}
