import { describe, it, expect } from 'vitest'
import { beatenShare } from '@skol-arena/shared/types/index'

import {
  firstPlaceCount,
  isCompleteRanking,
  orderFromRanks,
  ranksFromOrder,
  ranksFromScoreMap,
  tiesFromRanks,
} from '../match-ranking'

describe('match ranking helpers', () => {
  it('ranks a finishing order, a tied side sharing the rank above it', () => {
    expect(ranksFromOrder([3, 1, 2, 4], { 2: true })).toEqual({ 3: 1, 1: 2, 2: 2, 4: 4 })
  })

  it('ignores a tie flag on the first side', () => {
    expect(ranksFromOrder([2, 1], { 2: true })).toEqual({ 2: 1, 1: 2 })
  })

  it('reads the order and the ties back from ranks', () => {
    const ranks = { 1: 2, 2: 1, 3: 2 }
    const order = orderFromRanks([1, 2, 3], ranks)

    expect(order).toEqual([2, 1, 3])
    expect(tiesFromRanks(order, ranks)).toEqual({ 2: false, 1: false, 3: true })
  })

  it('ranks by score, highest first', () => {
    expect(ranksFromScoreMap([1, 2, 3], { 1: 4, 2: 9, 3: 4 })).toEqual({ 1: 2, 2: 1, 3: 2 })
  })

  it('accepts complete competition rankings only', () => {
    expect(isCompleteRanking([1, 2, 3], { 1: 1, 2: 1, 3: 3 })).toBe(true)
    expect(isCompleteRanking([1, 2, 3], { 1: 1, 2: 2 })).toBe(false)
    expect(isCompleteRanking([1, 2, 3], { 1: 1, 2: 1, 3: 2 })).toBe(false)
  })

  it('counts the sides sharing first place', () => {
    expect(firstPlaceCount({ 1: 1, 2: 1, 3: 3 })).toBe(2)
  })
})

describe('beatenShare', () => {
  it('is one for a duel won, zero for a duel lost or drawn', () => {
    const duel = new Map([
      [1, 1],
      [2, 2],
    ])
    expect([1, 2].map((p) => beatenShare(duel, p))).toEqual([1, 0])
    const draw = new Map([
      [1, 1],
      [2, 1],
    ])
    expect(beatenShare(draw, 1)).toBe(0)
  })

  it('counts the sides strictly behind, a tie beating nobody', () => {
    const ranks = new Map([
      [1, 2],
      [2, 1],
      [3, 2],
      [4, 4],
    ])
    expect([1, 2, 3, 4].map((p) => beatenShare(ranks, p))).toEqual([1 / 3, 1, 1 / 3, 0])
  })

  it('is zero for a side without a rank', () => {
    expect(beatenShare(new Map(), 1)).toBe(0)
  })
})
