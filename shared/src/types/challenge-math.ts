import { averageMmr, calculateExpectedScore } from "./mmr";
import type { ChallengeFormat } from "./challenge";

/**
 * The challenge stake, priced once when the challenge is accepted. Kept in shared: the
 * creation form previews it on every choice and must agree with the server to the point.
 */

/** Probability that a side winning one match with probability `p` takes the series. */
export function seriesWinProbability(p: number, format: ChallengeFormat): number {
  switch (format) {
    case "bo1":
      return p;
    case "bo3":
      return p * p * (3 - 2 * p);
    case "bo5":
      return p ** 3 * (10 - 15 * p + 6 * p * p);
  }
}

/**
 * Integer amounts, zero-sum by construction: `a` is what side A wins (and B loses) when A
 * takes the series, `b` the other way round. The likelier side risks more and wins less.
 */
export function splitStake(stake: number, seriesProbabilityA: number): { a: number; b: number } {
  const a = Math.round(stake * (1 - seriesProbabilityA));
  return { a, b: stake - a };
}

export interface ChallengeTerms {
  /** Probability that side A wins one match. */
  matchProbabilityA: number;
  /** Probability that side A wins the series. */
  winProbabilityA: number;
  /** Won by each player of A if A wins, lost by each player of B. */
  stakeA: number;
  /** Won by each player of B if B wins, lost by each player of A. */
  stakeB: number;
}

/** Prices a challenge from the MMR of each player of both sides. */
export function challengeTerms(
  mmrsA: number[],
  mmrsB: number[],
  format: ChallengeFormat,
  stake: number,
): ChallengeTerms {
  const matchProbabilityA = calculateExpectedScore(averageMmr(mmrsA), averageMmr(mmrsB));
  const winProbabilityA = seriesWinProbability(matchProbabilityA, format);
  const { a, b } = splitStake(stake, winProbabilityA);
  return { matchProbabilityA, winProbabilityA, stakeA: a, stakeB: b };
}
