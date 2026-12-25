import { describe, expect, it } from 'vitest'
import { paceTo } from '../pace'

describe('the pace line', () => {
  it('carries a steady climb to the deadline', () => {
    expect(paceTo([10, 20, 30, 40, 50, 60, 70, 80], 10)).toBe(180)
  })
  it('does not repeat one great expense every quarter', () => {
    const gift = [400, 420, 440, 460, 480, 210, 230, 250]
    expect(paceTo(gift, 40)).toBeGreaterThan(900)
  })
  it('still says when an airline is shrinking, and never goes below nothing', () => {
    expect(paceTo([80, 75, 70, 65, 60, 55, 50, 45], 4)).toBe(25)
    expect(paceTo([80, 75, 70, 65, 60, 55, 50, 45], 40)).toBe(0)
  })
})
