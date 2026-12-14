import type { MatchSubmittedContext } from "@skol-arena/shared";
import type { ChallengeWithParticipants } from "../repository/challenge.repository";

export type ChallengeFacts = Pick<
  MatchSubmittedContext,
  | "isChallengeMatch"
  | "isChallengeDecider"
  | "challengeWon"
  | "challengeFormat"
  | "challengeStake"
  | "challengeWinProbability"
  | "shieldApplied"
>;

const NO_CHALLENGE: ChallengeFacts = {
  isChallengeMatch: false,
  isChallengeDecider: false,
  challengeWon: false,
  challengeFormat: "",
  challengeStake: 0,
  challengeWinProbability: 0,
  shieldApplied: false,
};

/**
 * Challenge facts of a match for one player (spec §10). They read the replay cache, which
 * every MMR replay rewrites before the facts are rebuilt, so a badge replay sees what the
 * live evaluation saw.
 */
export function challengeFacts(
  found: ChallengeWithParticipants | null,
  matchId: string,
  playerId: string,
): ChallengeFacts {
  const side = found?.participants.find((p) => p.playerId === playerId)?.side;
  if (!found || !side || found.challenge.status !== "accepted") return NO_CHALLENGE;
  const { challenge, result } = found;
  const isDecider = result?.deciderMatchId === matchId;
  const probabilityA = result?.winProbabilityA ?? 0.5;
  return {
    isChallengeMatch: true,
    isChallengeDecider: isDecider,
    challengeWon: isDecider && result?.winnerSide === side,
    challengeFormat: challenge.format,
    challengeStake: challenge.stake,
    challengeWinProbability: Math.round((side === "A" ? probabilityA : 1 - probabilityA) * 100),
    shieldApplied: isDecider && (result?.shieldTotal ?? 0) > 0,
  };
}
