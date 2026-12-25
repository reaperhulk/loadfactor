import { describe, expect, it } from 'vitest'
import { DILEMMAS, getDilemma, type DilemmaEffects } from '../../data/dilemmas'
import { botCommands } from '../../harness/bots'
import { applyCommand, endQuarter, newGame } from '../index'
import { answerCost } from '../dilemmas'
import { checkInvariants } from '../invariants'
import type { GameEvent, GameState } from '../types'

function career(quarters: number, rules?: number, answer = false, seed = 'floor') {
  let state = newGame('jet_age', seed, undefined, undefined, rules)
  const events: GameEvent[] = []
  for (let q = 0; q < quarters && state.phase === 'planning'; q++) {
    for (const c of botCommands(state, 'greedy')) state = applyCommand(state, c).state
    if (answer && state.airlines[0]!.dilemma) {
      const r = applyCommand(state, { type: 'answer_dilemma', option: q % 2 })
      events.push(...r.events)
      state = r.state
    }
    const r = endQuarter(state)
    state = r.state
    events.push(...r.events)
    checkInvariants(state)
  }
  return { state, events }
}
const why = (state: GameState, option: number) => { const e = applyCommand(state, { type: 'answer_dilemma', option }).events[0]!; return e.type === 'command_rejected' ? e.reason : null }
// A career with something on the desk, whatever quarter that takes.
function asked(id?: string): GameState {
  for (let q = 5; ; q++) {
    const { state } = career(q)
    if (!state.airlines[0]!.dilemma) continue
    if (id) state.airlines[0]!.dilemma!.id = id
    return state
  }
}

describe('rules 16 dilemmas', () => {
  it('asks once a year, never the same thing twice running, and only the player', () => {
    const { state, events } = career(60)
    const posted = events.filter((e) => e.type === 'dilemma_posted')
    expect(posted.length).toBeGreaterThanOrEqual(12)
    expect(posted.length).toBeLessThanOrEqual(15)
    expect(new Set(posted.map((e) => e.dilemma)).size).toBe(posted.length)
    expect(posted.every((e) => e.airline === 0)).toBe(true)
    expect(state.airlines.slice(1).some((a) => a.dilemma || a.dilemmasHeard)).toBe(false)
  })

  it('charges for an answer, moves regard, and keeps the answer until the quarter ends', () => {
    const state = asked('uniforms'), before = state.airlines[0]!
    const cost = answerCost(before, getDilemma('uniforms')!.answers[0])
    expect(cost).toBeGreaterThan(0)
    const { state: after, events } = applyCommand(state, { type: 'answer_dilemma', option: 0 })
    const me = after.airlines[0]!
    expect(events).toEqual([{ type: 'dilemma_answered', airline: 0, dilemma: 'uniforms', option: 0, good: true, costK: cost }])
    expect(me.cash).toBe(before.cash - cost)
    expect(me.customerPreference!.business - before.customerPreference!.business).toBe(400)
    expect(me.dilemma).toMatchObject({ chosen: 0, good: true })
    expect(why(after, 1)).toBe('you already answered')
    expect(endQuarter(after).state.airlines[0]!.dilemma).toBeUndefined()
  })

  it('refuses nonsense, and answers it cannot pay for', () => {
    const state = asked('misprint')
    expect(why(state, 2)).toBe('nobody is asking')
    expect(why(state, 'length' as never)).toBe('nobody is asking')
    state.airlines[0]!.cash = 1
    expect(why(state, 0)).toBe('insufficient cash')
    delete state.airlines[0]!.dilemma
    expect(why(state, 0)).toBe('nobody is asking')
    expect(why(career(6, 15).state, 0)).toContain('rules 16')
  })

  it('lets a question go after two quarters with nothing changed', () => {
    const state = asked()
    const { id, sinceTurn } = state.airlines[0]!.dilemma!
    const next = endQuarter(state).state, later = endQuarter(next).state
    expect(state.turn).toBe(sinceTurn)
    expect(next.airlines[0]!.dilemma?.id).toBe(id)
    expect(later.airlines[0]!.dilemma?.sinceTurn).not.toBe(sinceTurn)
  })

  it('rolls a gamble once: taking it back changes nothing, and both ways happen', () => {
    const state = asked('scent')
    const fall = (seed: string) => { const e = applyCommand({ ...state, seed }, { type: 'answer_dilemma', option: 0 }).events[0]!; return e.type === 'dilemma_answered' && e.good }
    expect(fall('one')).toBe(fall('one'))
    const falls = Array.from({ length: 200 }, (_, i) => fall(`s${i}`)).filter(Boolean).length
    expect(falls).toBeGreaterThan(80)
    expect(falls).toBeLessThan(140)
  })

  it('never writes an answer that is better in every way than the other', () => {
    const worth = (e: DilemmaEffects) => ({ cash: e.cash ?? 0, business: (e.business ?? 0) + (e.everyone ?? 0), leisure: (e.leisure ?? 0) + (e.everyone ?? 0), budget: (e.budget ?? 0) + (e.everyone ?? 0), trust: e.trust ?? 0, rivals: e.rivals ?? 0 })
    const beats = (a: DilemmaEffects, b: DilemmaEffects) => { const [x, y] = [worth(a), worth(b)]; return (Object.keys(x) as (keyof typeof x)[]).every((k) => x[k] >= y[k]) }
    for (const d of DILEMMAS) {
      const [a, b] = d.answers.map((x) => (x.gamble ? { ...x.gamble.bad, cash: x.cash } : x)) as [DilemmaEffects, DilemmaEffects]
      expect(beats(a, b) || beats(b, a) ? d.answers.some((x) => x.gamble) : true, d.id).toBe(true)
    }
  })

  it('leaves careers begun under earlier rules alone', () => {
    const { state, events } = career(12, 15)
    expect(state.airlines[0]!.dilemma).toBeUndefined()
    expect(events.some((e) => e.type === 'dilemma_posted')).toBe(false)
  })

  it('plays a whole career with every question answered', () => {
    const { events } = career(48, undefined, true)
    expect(events.filter((e) => e.type === 'dilemma_answered').length).toBeGreaterThanOrEqual(9)
    expect(events.some((e) => e.type === 'command_rejected')).toBe(false)
  })
})
