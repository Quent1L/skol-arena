import type { ChallengeParticipant, ClientChallenge } from '@skol-arena/shared/types/index'

export function makeParticipant(
  id: string,
  side: 'A' | 'B',
  over: Partial<ChallengeParticipant> = {},
): ChallengeParticipant {
  return {
    id,
    displayName: id.toUpperCase(),
    shortName: id,
    side,
    response: 'accepted',
    respondedAt: null,
    acceptedByAdmin: null,
    ...over,
  }
}

export function makeChallenge(over: Partial<ClientChallenge> = {}): ClientChallenge {
  return {
    id: 'c1',
    tournamentId: 't1',
    challengerId: 'ann',
    format: 'bo3',
    stake: 40,
    shieldMinGain: 5,
    message: null,
    status: 'active',
    createdAt: new Date('2026-11-01T10:00:00Z'),
    respondBy: new Date('2026-11-03T10:00:00Z'),
    acceptedAt: new Date('2026-11-01T12:00:00Z'),
    deadline: new Date(Date.now() + 9 * 86_400_000),
    participants: [makeParticipant('ann', 'A'), makeParticipant('bob', 'B')],
    stakeA: 34,
    stakeB: 6,
    winProbabilityA: 0.15,
    winsA: 1,
    winsB: 1,
    winnerSide: null,
    shieldTotal: 0,
    decidedAt: null,
    ...over,
  }
}
