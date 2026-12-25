import { expect, it } from 'vitest'
import { sleighNight } from '../CampusScene'

it('sees a sleigh for three nights of the real year', () => {
  expect([23, 24, 25, 26, 27].map((d) => sleighNight(new Date(2026, 11, d)))).toEqual([false, true, true, true, false])
  expect(sleighNight(new Date(2026, 6, 25))).toBe(false)
})
