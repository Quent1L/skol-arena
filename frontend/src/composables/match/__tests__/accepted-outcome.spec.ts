import { describe, it, expect } from 'vitest'
import { acceptedOutcome } from '../accepted-outcome'

const side = (rank: number | null, playerId: string) => ({
  rank,
  entry: { players: [{ playerId }] },
})
const match = (status: string, ...sides: ReturnType<typeof side>[]) =>
  ({ status, sides }) as unknown as Parameters<typeof acceptedOutcome>[0]

describe('acceptedOutcome', () => {
  it('reads the viewer side once the match is closed', () => {
    expect(acceptedOutcome(match('finalized', side(1, 'me'), side(2, 'x')), 'me')).toBe('won')
    expect(acceptedOutcome(match('finalized', side(1, 'x'), side(2, 'me')), 'me')).toBe('lost')
    expect(acceptedOutcome(match('finalized', side(1, 'x'), side(1, 'me')), 'me')).toBe('draw')
  })

  it('says nothing while others still have to answer, or to an outsider', () => {
    expect(acceptedOutcome(match('reported', side(1, 'me'), side(2, 'x')), 'me')).toBeNull()
    expect(acceptedOutcome(match('finalized', side(1, 'a'), side(2, 'b')), 'me')).toBeNull()
  })
})
