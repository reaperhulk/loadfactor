import { expect, it } from 'vitest'
import { AIRCRAFT } from '../../data/aircraft'
import { crewName } from '../crewName'

it('names a crew after the family it can fly, never after an internal id', () => {
  expect(crewName('b747_400')).toBe('Boeing 747')
  expect(crewName('b707')).toBe('Boeing 707-320B')
  for (const a of AIRCRAFT) expect(crewName(a.id)).not.toMatch(/_|^[a-z]/)
})
