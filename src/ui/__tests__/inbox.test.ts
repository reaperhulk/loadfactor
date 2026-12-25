import { expect, it } from 'vitest'
import { newGame } from '../../engine'
import { inboxItems } from '../inbox'

it('counts a lot, a question and a job offer as news until they are dealt with', () => {
  const state = newGame('jet_age', 'inbox'), me = state.airlines[0]!, before = inboxItems(state, 0, 1)
  state.auction = { lot: 'chef', reserveK: 100 }
  me.dilemma = { id: 'cat', city: 'ORD', sinceTurn: 0 }
  me.team = [{ id: '0-1', role: 'fuel', skill: 2, payK: 100, sinceTurn: 0, bid: { rival: 1, payK: 150 } }]
  expect(inboxItems(state, 0, 1).filter((i) => !before.includes(i))).toEqual(['0:auction-chef', '0:dilemma-cat', '0:job-offer-0-1'])
  me.dilemma.chosen = 0
  delete me.team[0]!.bid
  expect(inboxItems(state, 0, 1).filter((i) => !before.includes(i))).toEqual(['0:auction-chef'])
})
