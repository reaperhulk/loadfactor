import { beforeEach, describe, expect, it } from 'vitest'
import { CITIES } from '../../data/cities'
import { loadPassport, passportPages, passportTitle, stampPassport } from '../passport'

const store = new Map<string, string>()
beforeEach(() => {
  store.clear()
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) } })
})

describe('the passport', () => {
  it('keeps the first landing in each city, across careers', () => {
    stampPassport({ JFK: 0, LHR: 9 }, 1960)
    stampPassport({ JFK: 0, SYD: 4 }, 1985)
    expect(loadPassport()).toEqual({ JFK: 1960, LHR: 1962, SYD: 1986 })
    expect(passportPages(loadPassport()).map((p) => [p.region, p.stamps.length])).toEqual([['na', 1], ['eu', 1], ['oc', 1]])
  })

  it('ignores rubbish in storage', () => {
    store.set('loadfactor:passport:v1', '{"JFK":1960,"XXX":1,"LHR":"soon"}')
    expect(loadPassport()).toEqual({ JFK: 1960 })
    store.set('loadfactor:passport:v1', 'null')
    expect(loadPassport()).toEqual({})
  })

  it('always has somewhere further to go until every city is stamped', () => {
    for (let n = 1; n < CITIES.length; n++) expect(passportTitle(n).next!.at).toBeGreaterThan(n)
    expect(passportTitle(CITIES.length)).toEqual({ title: 'Been everywhere', next: null })
  })
})
