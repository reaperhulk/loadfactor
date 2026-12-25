import { expect, test } from 'vitest'
import { randomSeed } from '../seeds'

test('seeds are readable at both ends of the random range', () => {
  expect(randomSeed(() => 0)).toBe('amber-altitude-10')
  expect(randomSeed(() => 0.999999)).toBe('western-voyager-99')
  // A misbehaving source must still give a usable seed.
  expect(randomSeed(() => 1)).toMatch(/^[a-z]+-[a-z]+-\d\d$/)
})
