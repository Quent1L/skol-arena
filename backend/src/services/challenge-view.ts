import {
  challengeTerms,
  type ChallengeStatus,
  type ClientChallenge,
  type ChallengeParticipant,
} from "@skol-arena/shared/types/index";
import type { ChallengeResultRow, ChallengeRow, ParticipantRow } from "../repository/challenge.repository";

/**
 * The status a client sees: lapsed past the answer delay, active/completed/expired once
 * accepted. Past its deadline a series stays active while a match played in time awaits
 * its result: that match may still decide it.
 */
export function deriveStatus(
  challenge: ChallengeRow,
  result: ChallengeResultRow | null,
  now: Date,
  awaitsResult = false,
): ChallengeStatus {
  if (challenge.status === "pending") return challenge.respondBy <= now ? "lapsed" : "pending";
  if (challenge.status !== "accepted") return challenge.status;
  if (result?.winnerSide) return "completed";
  const pastDeadline = !!challenge.deadline && challenge.deadline <= now;
  return pastDeadline && !awaitsResult ? "expired" : "active";
}

export function toParticipantView(p: ParticipantRow): ChallengeParticipant {
  const byAdmin = p.respondedBy && p.respondedBy !== p.playerId && p.response === "accepted";
  return {
    id: p.playerId,
    displayName: p.displayName,
    shortName: p.shortName ?? p.displayName.slice(0, 8),
    side: p.side,
    response: p.response,
    respondedAt: p.respondedAt,
    acceptedByAdmin: byAdmin ? { id: p.respondedBy!, displayName: p.respondedByName ?? "" } : null,
  };
}

/**
 * Terms of a challenge. Once accepted they come from the replay cache; before that they are
 * priced on the players' current MMR, which is what the invitation shows (spec §6.1).
 */
function termsOf(
  challenge: ChallengeRow,
  result: ChallengeResultRow | null,
  participants: ParticipantRow[],
  mmrs: Map<string, number>,
) {
  if (result) return { stakeA: result.stakeA, stakeB: result.stakeB, winProbabilityA: result.winProbabilityA };
  const mmrOf = (side: "A" | "B") => participants.filter((p) => p.side === side).map((p) => mmrs.get(p.playerId) ?? 0);
  const terms = challengeTerms(mmrOf("A"), mmrOf("B"), challenge.format, challenge.stake);
  return { stakeA: terms.stakeA, stakeB: terms.stakeB, winProbabilityA: terms.winProbabilityA };
}

export function toChallengeView(
  challenge: ChallengeRow,
  result: ChallengeResultRow | null,
  participants: ParticipantRow[],
  mmrs: Map<string, number>,
  now: Date,
  awaitsResult = false,
): ClientChallenge {
  return {
    id: challenge.id,
    tournamentId: challenge.tournamentId,
    challengerId: challenge.challengerId,
    format: challenge.format,
    stake: challenge.stake,
    shieldMinGain: challenge.shieldMinGain,
    message: challenge.message,
    status: deriveStatus(challenge, result, now, awaitsResult),
    createdAt: challenge.createdAt,
    respondBy: challenge.respondBy,
    acceptedAt: challenge.acceptedAt,
    deadline: challenge.deadline,
    participants: participants.map(toParticipantView),
    ...termsOf(challenge, result, participants, mmrs),
    winsA: result?.winsA ?? 0,
    winsB: result?.winsB ?? 0,
    winnerSide: result?.winnerSide ?? null,
    shieldTotal: result?.shieldTotal ?? 0,
    decidedAt: result?.decidedAt ?? null,
  };
}
