import type { ClientMatchModel } from '@skol-arena/shared'

/**
 * How the match the viewer just accepted turned out for them, once accepting it closed
 * it. Null while other players still have to answer, or when the viewer is not in it.
 */
export function acceptedOutcome(
  match: Pick<ClientMatchModel, 'status' | 'sides'>,
  viewerId: string | null | undefined,
): 'won' | 'lost' | 'draw' | null {
  if (!viewerId || match.status !== 'finalized') return null
  const mine = match.sides?.find((side) => side.entry?.players.some((p) => p.playerId === viewerId))
  if (mine?.rank == null) return null
  const ranks = match.sides!.map((side) => side.rank)
  if (ranks.filter((rank) => rank === mine.rank).length > 1) return 'draw'
  return mine.rank === 1 ? 'won' : 'lost'
}
