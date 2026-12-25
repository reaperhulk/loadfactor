// Dilemmas (rules 16, data/dilemmas.ts). At most one is open at a time, for
// human airlines only. Which one, when and where hash from the seed, and so
// does how a gamble falls: taking the answer back does not roll it again.
import { DILEMMAS, DILEMMA_EVERY, DILEMMA_FROM_TURN, DILEMMA_OPEN_QUARTERS, getDilemma, type DilemmaEffects } from '../data/dilemmas'
import { REPUTATION_MIN_BP } from '../data/constants'
import { getScenario } from '../data/scenarios'
import { shiftStanding } from './pacts'
import { fnv1a } from './rng'
import type { Airline, GameEvent, GameState } from './types'

const roll = (state: Pick<GameState, 'seed'>, airline: Pick<Airline, 'id'>, key: string) => {
  const x = fnv1a(`${state.seed}|dilemma|${airline.id}|${key}`)
  return Math.imul(x ^ (x >>> 15), 2246822519) >>> 8
}

// What an answer costs today, $k; negative when it pays.
export function answerCost(airline: Airline, effects: DilemmaEffects): number {
  const sales = airline.routes.reduce((n, r) => n + r.lastRevenue, 0), bp = effects.cash ?? 0
  return bp === 0 ? 0 : Math.sign(-bp) * Math.max(10, Math.floor((sales * Math.abs(bp)) / 10000))
}

export function answerBlocked(airline: Airline, option: number): string | null {
  const open = airline.dilemma, answer = open && (option === 0 || option === 1) ? getDilemma(open.id)?.answers[option] : undefined
  if (!open || !answer) return 'nobody is asking'
  if (open.chosen !== undefined) return 'you already answered'
  if (answerCost(airline, answer) > airline.cash) return 'insufficient cash'
  return null
}

// Whether an answer's gamble comes off; a sure thing always does.
export const comesOff = (state: Pick<GameState, 'seed'>, airline: Airline, option: number): boolean => {
  const gamble = getDilemma(airline.dilemma!.id)!.answers[option]!.gamble
  return !gamble || roll(state, airline, `${airline.dilemma!.id}|${airline.dilemma!.sinceTurn}|${option}`) % 10000 < gamble.chanceBp
}

export function answerDilemma(state: GameState, airline: Airline, option: number): GameEvent {
  const open = airline.dilemma!, answer = getDilemma(open.id)!.answers[option]!
  const good = comesOff(state, airline, option), costK = answerCost(airline, answer)
  airline.cash -= costK
  const liked = airline.customerPreference ?? { business: 10000, leisure: 10000, budget: 10000 }
  const apply = (e: DilemmaEffects) => {
    for (const kind of ['business', 'leisure', 'budget'] as const) liked[kind] = Math.max(8500, Math.min(11500, liked[kind] + (e[kind] ?? 0) + (e.everyone ?? 0)))
    airline.reputationBp = Math.max(REPUTATION_MIN_BP, Math.min(10000, (airline.reputationBp ?? 10000) + (e.trust ?? 0)))
    if (e.rivals) for (const rival of state.airlines) if (rival.controller === 'rival' && !rival.bankrupt) shiftStanding(rival, airline.id, e.rivals)
  }
  apply(answer)
  if (answer.gamble) apply(good ? answer.gamble.good : answer.gamble.bad)
  airline.customerPreference = liked
  airline.dilemma = { ...open, chosen: option, good }
  return { type: 'dilemma_answered', airline: airline.id, dilemma: open.id, option, good, costK }
}

// The start of `turn`: old questions go home, and once a year a new one comes.
export function postDilemmas(state: GameState, turn: number, events: GameEvent[]): void {
  if ((state.rulesVersion ?? 1) < 16) return
  for (const airline of state.airlines) {
    if (airline.controller !== 'player' || airline.bankrupt) continue
    const open = airline.dilemma
    if (open && (open.chosen !== undefined || turn >= open.sinceTurn + DILEMMA_OPEN_QUARTERS)) delete airline.dilemma
    const year = Math.floor(turn / DILEMMA_EVERY)
    if (airline.dilemma || turn < DILEMMA_FROM_TURN || turn >= getScenario(state.scenario).quarters) continue
    if (turn !== year * DILEMMA_EVERY + (roll(state, airline, `when${year}`) % DILEMMA_EVERY)) continue
    const cities = [...new Set(airline.routes.filter((r) => r.lastPax > 0).flatMap((r) => [r.from, r.to]))].filter((c) => c !== airline.hq).sort()
    if (cities.length === 0) continue
    const heard = airline.dilemmasHeard ?? [], fresh = DILEMMAS.filter((d) => !heard.includes(d.id)), pool = fresh.length ? fresh : DILEMMAS
    const { id } = pool[roll(state, airline, `which${year}`) % pool.length]!
    airline.dilemma = { id, city: cities[roll(state, airline, `where${year}`) % cities.length]!, sinceTurn: turn }
    airline.dilemmasHeard = fresh.length ? [...heard, id] : [id]
    events.push({ type: 'dilemma_posted', airline: airline.id, dilemma: id, city: airline.dilemma.city })
  }
}
