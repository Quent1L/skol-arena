import {
  challengeTerms,
  WINS_TO_DECIDE,
  type ChallengeFormat,
  type ChallengeSide,
} from "@skol-arena/shared/types/index";
import { settleChallenge, type PlayerSettlement } from "./challenge-settlement";

/** An accepted challenge, as the replay needs it. */
export interface LedgerChallenge {
  id: string;
  format: ChallengeFormat;
  stake: number;
  shieldMinGain: number;
  acceptedAt: Date;
  deadline: Date;
  sideA: string[];
  sideB: string[];
}

/** A match of the replay: its sides in position order, each with its placement. */
export interface LedgerMatch {
  id: string;
  challengeId: string | null;
  playedAt: Date;
  sides: { rank: number; playerIds: string[] }[];
}

/** What the replay settled for one challenge: the rows of the challenge_results cache. */
export interface LedgerResult {
  challengeId: string;
  stakeA: number;
  stakeB: number;
  winProbabilityA: number;
  winsA: number;
  winsB: number;
  winnerSide: ChallengeSide | null;
  deciderMatchId: string | null;
  shieldTotal: number;
  decidedAt: Date | null;
}

function emptyResult(challengeId: string): LedgerResult {
  return {
    challengeId,
    stakeA: 0,
    stakeB: 0,
    winProbabilityA: 0.5,
    winsA: 0,
    winsB: 0,
    winnerSide: null,
    deciderMatchId: null,
    shieldTotal: 0,
    decidedAt: null,
  };
}

interface Series {
  challenge: LedgerChallenge;
  result: LedgerResult | null;
  seriesDeltas: Map<string, number>;
}

/**
 * Challenges inside the chronological MMR replay (spec §8).
 *
 * The stake is priced when the replay reaches `acceptedAt`, from the MMR the replay holds
 * then, so correcting an older match may shift it. Every finalized match linked to the
 * challenge, played inside its window and before the decision, counts for the series; the
 * one that decides it carries the stake and the shield on top of its own deltas.
 */
export class ChallengeLedger {
  private readonly pending: LedgerChallenge[];
  private readonly series = new Map<string, Series>();

  constructor(challenges: LedgerChallenge[]) {
    this.pending = [...challenges].sort((a, b) => a.acceptedAt.getTime() - b.acceptedAt.getTime());
  }

  /** Prices every challenge accepted up to `at` with the MMR the replay holds now. */
  openUpTo(at: Date, mmrOf: (playerId: string) => number): void {
    while (this.pending.length > 0 && this.pending[0].acceptedAt <= at) {
      const challenge = this.pending.shift()!;
      const terms = challengeTerms(
        challenge.sideA.map(mmrOf),
        challenge.sideB.map(mmrOf),
        challenge.format,
        challenge.stake,
      );
      this.restore(challenge, terms);
    }
  }

  /**
   * Opens a challenge accepted before a partial replay starts, on the terms it was priced at:
   * they depend only on the history that replay keeps.
   */
  restore(challenge: LedgerChallenge, terms: Pick<LedgerResult, "stakeA" | "stakeB" | "winProbabilityA">): void {
    this.series.set(challenge.id, {
      challenge,
      seriesDeltas: new Map(),
      // Only the terms: the series itself is rebuilt from the matches the replay walks.
      result: {
        ...emptyResult(challenge.id),
        stakeA: terms.stakeA,
        stakeB: terms.stakeB,
        winProbabilityA: terms.winProbabilityA,
      },
    });
  }

  /**
   * Records a match of the series with its players' match deltas. Returns what the challenge
   * adds per player when this match decides it, null otherwise.
   */
  onMatch(match: LedgerMatch, matchDeltas: Map<string, number>): Map<string, PlayerSettlement> | null {
    const series = match.challengeId ? this.series.get(match.challengeId) : undefined;
    if (!series?.result || series.result.winnerSide) return null;
    const { challenge, result } = series;
    if (match.playedAt < challenge.acceptedAt || match.playedAt > challenge.deadline) return null;

    for (const [id, delta] of matchDeltas) series.seriesDeltas.set(id, (series.seriesDeltas.get(id) ?? 0) + delta);
    const winner = this.winnerOf(match, challenge);
    if (winner === "A") result.winsA++;
    if (winner === "B") result.winsB++;
    if (Math.max(result.winsA, result.winsB) < WINS_TO_DECIDE[challenge.format]) return null;

    return this.decide(series, match, winner!);
  }

  private decide(series: Series, match: LedgerMatch, winnerSide: ChallengeSide): Map<string, PlayerSettlement> {
    const { challenge, result } = series;
    const settlement = settleChallenge({
      winnerSide,
      sideA: challenge.sideA,
      sideB: challenge.sideB,
      stakeA: result!.stakeA,
      stakeB: result!.stakeB,
      shieldMinGain: challenge.shieldMinGain,
      seriesDeltas: series.seriesDeltas,
    });
    const winners = winnerSide === "A" ? challenge.sideA : challenge.sideB;
    Object.assign(result!, {
      winnerSide,
      deciderMatchId: match.id,
      decidedAt: match.playedAt,
      shieldTotal: winners.reduce((sum, id) => sum + (settlement.get(id)?.shieldDelta ?? 0), 0),
    });
    return settlement;
  }

  /** The side of the challenge that won the match alone at the top; null on a draw. */
  private winnerOf(match: LedgerMatch, challenge: LedgerChallenge): ChallengeSide | null {
    const top = match.sides.filter((s) => s.rank === 1);
    if (top.length !== 1) return null;
    return top[0].playerIds.includes(challenge.sideA[0]) ? "A" : "B";
  }

  /** Every challenge the replay priced, settled or not. */
  results(): LedgerResult[] {
    return [...this.series.values()].map((s) => s.result!).filter(Boolean);
  }
}
