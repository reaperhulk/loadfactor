// What it is doing outside the office window. Decoration: the engine has no
// weather, so this is a stateless roll on the season, except when the news
// itself is in the sky.
import { getCity } from '../data/cities'
import type { GameState } from '../engine'
import { fnv1a } from '../engine/rng'

export type Weather = 'clear' | 'cloud' | 'rain' | 'snow' | 'ash'

// Out of ten, by quarter: winter, spring, summer, autumn.
const ODDS: readonly (readonly [Weather, number][])[] = [
  [['snow', 4], ['cloud', 3], ['clear', 3]],
  [['rain', 3], ['cloud', 3], ['clear', 4]],
  [['clear', 7], ['cloud', 2], ['rain', 1]],
  [['rain', 4], ['cloud', 3], ['clear', 3]],
]

export function weatherOf(state: Pick<GameState, 'seed' | 'turn' | 'world'>, hq: string): Weather {
  if (state.world.events.some((e) => e.id === 'ash_cloud')) return 'ash'
  const { lat } = getCity(hq), season = (state.turn + (lat < 0 ? 2 : 0)) % 4
  // The turn goes first: with it last, one quarter's roll sits next to the
  // one before and a wet spring always meant a wet summer.
  let roll = fnv1a(`${state.turn}|weather|${state.seed}`) % 10
  for (const [kind, n] of ODDS[season]!) if ((roll -= n) < 0) return kind === 'snow' && Math.abs(lat) < 35 ? 'rain' : kind
  return 'clear'
}
