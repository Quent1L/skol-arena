import type { ChallengeSide } from "@skol-arena/shared/types/index";
import { allocateIntegerDeltas } from "./mmr-engine";

export interface SettlementInput {
  winnerSide: ChallengeSide;
  sideA: string[];
  sideB: string[];
  stakeA: number;
  stakeB: number;
  shieldMinGain: number;
  /** Sum of each player's match deltas over the series, decider included. */
  seriesDeltas: Map<string, number>;
}

export interface PlayerSettlement {
  challengeDelta: number;
  shieldDelta: number;
}

/**
 * What a decided challenge adds on top of its matches, per player.
 *
 * Every winner gets the stake of their side and every loser pays it. Then the shield: a winner
 * whose series nets less than `shieldMinGain` is topped up to it, and the losers pay the sum of
 * those top-ups in equal integer parts. Zero-sum as long as the MMR floor does not bite, which
 * the caller enforces.
 */
export function settleChallenge(input: SettlementInput): Map<string, PlayerSettlement> {
  const winners = input.winnerSide === "A" ? input.sideA : input.sideB;
  const losers = input.winnerSide === "A" ? input.sideB : input.sideA;
  const amount = input.winnerSide === "A" ? input.stakeA : input.stakeB;

  const settlement = new Map<string, PlayerSettlement>();
  let shieldTotal = 0;
  for (const id of winners) {
    const net = (input.seriesDeltas.get(id) ?? 0) + amount;
    const shield = Math.max(0, input.shieldMinGain - net);
    shieldTotal += shield;
    settlement.set(id, { challengeDelta: amount, shieldDelta: shield });
  }

  const shares = losers.map(() => 1 / losers.length);
  const shieldParts = allocateIntegerDeltas(-shieldTotal, shares, losers);
  losers.forEach((id, i) => settlement.set(id, { challengeDelta: -amount, shieldDelta: shieldParts[i] }));
  return settlement;
}
