import { db } from "../config/database";
import { challengeRepository } from "../repository/challenge.repository";
import type { LedgerResult } from "./challenge-ledger";
import { challengeNotifier } from "./challenge-notifier";

const sameResult = (a: LedgerResult, b: Partial<LedgerResult> | undefined) =>
  !!b &&
  a.stakeA === b.stakeA &&
  a.winsA === b.winsA &&
  a.winsB === b.winsB &&
  a.winnerSide === b.winnerSide &&
  a.shieldTotal === b.shieldTotal &&
  a.deciderMatchId === b.deciderMatchId &&
  Math.abs(a.winProbabilityA - (b.winProbabilityA ?? -1)) < 1e-6 &&
  (a.decidedAt?.getTime() ?? null) === (b.decidedAt?.getTime() ?? null);

/**
 * Writes what a replay settled into the challenge_results cache. A series the replay has just
 * decided is announced to its players; any change lets open Challenges views refetch.
 */
export async function syncChallengeResults(seasonId: string, results: LedgerResult[]): Promise<void> {
  if (results.length === 0) return;
  const previous = new Map(
    (await challengeRepository.getResults(results.map((r) => r.challengeId))).map((r) => [r.challengeId, r]),
  );
  const changed = results.filter((r) => !sameResult(r, previous.get(r.challengeId) as Partial<LedgerResult>));
  for (const result of changed) await challengeRepository.upsertResult(db, result);

  for (const result of changed.filter((r) => r.winnerSide && !previous.get(r.challengeId)?.winnerSide)) {
    const found = await challengeRepository.getById(result.challengeId);
    if (found) {
      await challengeNotifier.notify(
        found.challenge,
        found.participants.map((p) => p.playerId),
        "COMPLETED",
      );
    }
  }
  if (changed.length > 0) challengeNotifier.broadcast(seasonId);
}
