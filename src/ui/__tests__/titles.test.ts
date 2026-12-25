import { describe, expect, it } from 'vitest'
import { distanceKm } from '../../data/cities'
import { applyCommand, endQuarter, newGame, type GameState } from '../../engine'
import { botCommands } from '../../harness/bots'
import { titleBar } from '../../engine/titles'
import { titleInReach, titleMark, titleNeeds, titleRoute, titlesFromRoute, titleStandings } from '../titleText'

function play(quarters: number): GameState {
  let state = newGame('jet_age', 'shelf')
  for (let q = 0; q < quarters; q++) {
    for (const c of botCommands(state, 'greedy')) state = applyCommand(state, c).state
    state = endQuarter(state).state
  }
  return state
}

describe('titles in words', () => {
  it('writes each mark in its own unit', () => {
    expect(titleMark('reach', 5571)).toBe('5,571 km')
    expect(titleMark('cities', 9)).toBe('9 cities')
    expect(titleMark('young', 1000)).toBe('2.5 years old on average')
    expect(titleNeeds('cities', 9)).toBe('10 cities')
    expect(titleNeeds('young', 0)).toContain('cannot be beaten')
  })

  it('never promises an age that would not take the title', () => {
    for (const held of [120, 555, 1000, 1234, 3999]) {
      const years = Number(titleNeeds('young', held).split(' ')[0])
      expect(years * 400).toBeLessThanOrEqual(titleBar('young', held))
    }
  })

  it('names the holder, the chaser and the route behind each', () => {
    const state = play(10)
    const standings = titleStandings(state, 0)
    expect(standings).toHaveLength(5)
    for (const t of standings) {
      expect(t.chaser?.airline ?? -1).not.toBe(t.holder)
      if (t.holder !== null && (t.id === 'reach' || t.id === 'bridge')) expect(titleRoute(state, t.id, t.holder)).toMatch(/^[A-Z]{3}–[A-Z]{3}$/)
    }
  })

  it('points at a title only when one is close and not already held', () => {
    const state = play(10)
    state.titles = { cities: { airline: 1, score: titleStandings(state, 0)[1]!.mine! + 1, sinceTurn: 5 } }
    expect(titleInReach(state, 0)?.id).toBe('cities')
    state.titles = { cities: { airline: 1, score: titleStandings(state, 0)[1]!.mine! + 9, sinceTurn: 5 } }
    expect(titleInReach(state, 0)).toBeNull()
    state.titles = { cities: { airline: 0, score: 9, sinceTurn: 5 } }
    expect(titleInReach(state, 0)).toBeNull()
  })

  it('says which titles a new route would win', () => {
    const state = play(10)
    const longest = distanceKm('JFK', 'SYD')
    state.titles = { reach: { airline: 1, score: longest - 1, sinceTurn: 5 } }
    const by = (from: string, to: string, pax = 0) => titlesFromRoute(state, 0, from, to, pax).filter((t) => t.id === 'reach')
    expect(by('JFK', 'SYD')).toEqual([{ id: 'reach', from: 1 }])
    expect(by('JFK', 'ORD')).toEqual([])
    state.titles.reach!.airline = 0
    expect(by('JFK', 'SYD')).toEqual([])
    delete state.titles
    expect(titlesFromRoute(state, 0, 'JFK', 'SYD', 1e6)).toEqual([])
  })
})
