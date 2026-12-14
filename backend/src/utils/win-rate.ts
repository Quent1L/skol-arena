/**
 * The one win rate every stat screen shows: the share of opposing sides beaten, averaged
 * over every finalized match played. `beaten` sums that share match by match (see
 * `beatenShare`): in a duel it is the number of wins, and second out of four adds 0.67,
 * so an average player sits at 50 % whatever the number of sides.
 * A draw beats nobody but still counts as played, so the same match never yields
 * different rates depending on the screen.
 */
export function winRatePercent(beaten: number, played: number): number {
  return played > 0 ? Math.round((beaten / played) * 100) : 0;
}
