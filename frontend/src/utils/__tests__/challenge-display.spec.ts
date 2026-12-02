import { describe, it, expect } from 'vitest'
import { makeChallenge, makeParticipant } from '@/test-support/challenge-factory'
import {
  appliedStake,
  awaitsAnswerFrom,
  sideStakes,
  timeLeft,
  viewerSide,
} from '../challenge-display'

describe('challenge-display', () => {
  it('gives each side what it wins and what it loses', () => {
    const c = makeChallenge()
    expect(sideStakes(c, 'A')).toEqual({ win: 34, lose: 6 })
    expect(sideStakes(c, 'B')).toEqual({ win: 6, lose: 34 })
  })

  it('shows only the applied amount once the challenge is over', () => {
    const active = makeChallenge()
    expect(appliedStake(active, 'A')).toBeNull()
    const done = makeChallenge({ status: 'completed', winnerSide: 'B' })
    expect(appliedStake(done, 'B')).toBe(6)
    expect(appliedStake(done, 'A')).toBe(-6)
  })

  it('knows whose answer is awaited', () => {
    const c = makeChallenge({
      status: 'pending',
      participants: [
        makeParticipant('ann', 'A'),
        makeParticipant('bob', 'B', { response: 'pending' }),
      ],
    })
    expect(awaitsAnswerFrom(c, 'bob')).toBe(true)
    expect(awaitsAnswerFrom(c, 'ann')).toBe(false)
    expect(viewerSide(c, 'bob')).toBe('B')
    expect(viewerSide(c, 'eve')).toBeNull()
  })

  it('counts time left in hours under two days, in days above', () => {
    const now = new Date('2026-11-01T00:00:00Z')
    expect(timeLeft(new Date('2026-11-02T17:00:00Z'), now)).toEqual({ unit: 'hours', count: 41 })
    expect(timeLeft(new Date('2026-11-10T00:00:00Z'), now)).toEqual({ unit: 'days', count: 9 })
  })
})
