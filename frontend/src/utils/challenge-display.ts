import type { ChallengeSide, ClientChallenge } from '@skol-arena/shared/types/index'

/** What a side wins if it takes the series, and what it loses otherwise (spec §9.4). */
export function sideStakes(
  challenge: ClientChallenge,
  side: ChallengeSide,
): { win: number; lose: number } {
  return side === 'A'
    ? { win: challenge.stakeA, lose: challenge.stakeB }
    : { win: challenge.stakeB, lose: challenge.stakeA }
}

/** On a completed challenge, the amount that was actually applied to the side. */
export function appliedStake(challenge: ClientChallenge, side: ChallengeSide): number | null {
  if (challenge.status !== 'completed' || !challenge.winnerSide) return null
  const { win, lose } = sideStakes(challenge, side)
  return challenge.winnerSide === side ? win : -lose
}

export function playersOf(challenge: ClientChallenge, side: ChallengeSide) {
  return challenge.participants.filter((p) => p.side === side)
}

/** The side the viewer plays on, or null for a spectator. */
export function viewerSide(
  challenge: ClientChallenge,
  viewerId?: string | null,
): ChallengeSide | null {
  return challenge.participants.find((p) => p.id === viewerId)?.side ?? null
}

export function awaitsAnswerFrom(challenge: ClientChallenge, viewerId?: string | null): boolean {
  if (challenge.status !== 'pending') return false
  return challenge.participants.some((p) => p.id === viewerId && p.response === 'pending')
}

/** Accepted up to its deadline: the server refuses to link a match played outside that window. */
export function inChallengeWindow(challenge: ClientChallenge, at: Date): boolean {
  return (
    !!challenge.acceptedAt &&
    !!challenge.deadline &&
    at >= challenge.acceptedAt &&
    at <= challenge.deadline
  )
}

/** Time left until `until`, rounded for display: days above 48 hours, hours below. */
export function timeLeft(
  until: Date | null,
  now: Date = new Date(),
): { unit: 'days' | 'hours'; count: number } {
  const ms = Math.max(0, (until?.getTime() ?? now.getTime()) - now.getTime())
  const hours = Math.ceil(ms / 3_600_000)
  return hours > 48
    ? { unit: 'days', count: Math.ceil(hours / 24) }
    : { unit: 'hours', count: hours }
}

export function answeredCount(challenge: ClientChallenge): number {
  return challenge.participants.filter((p) => p.response === 'accepted').length
}

export const formatSigned = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0')

export const formatLabel = (format: string) => format.replace('bo', 'Bo')

/** The status dot shared by the card and the detail page. Steady: a series is not a live feed. */
export function statusDotClass(status: ClientChallenge['status']): string {
  switch (status) {
    case 'pending':
      return 'bg-warning'
    case 'active':
      return 'bg-success'
    case 'completed':
      return 'bg-info'
    default:
      return 'bg-match-neutral'
  }
}
