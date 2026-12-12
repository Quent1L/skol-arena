import { describe, it, expect } from 'vitest'
import { winRateClass } from '../win-rate-style'

describe('winRateClass', () => {
  it.each([
    [100, 'text-match-win'],
    [60, 'text-match-win'],
    [59, 'text-gold'],
    [40, 'text-gold'],
    [39, 'text-match-loss'],
    [0, 'text-match-loss'],
  ])('%i%% → %s', (rate, expected) => {
    expect(winRateClass(rate)).toBe(expected)
  })
})
