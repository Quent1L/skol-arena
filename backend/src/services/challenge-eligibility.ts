import { CHALLENGE_WEEKLY_QUOTA, type ChallengeBlocker, type ChallengeConfig } from "@skol-arena/shared/types/index";
import { challengeRepository, type Executor } from "../repository/challenge.repository";
import { startOfWeekInZone } from "../utils/week";

export interface ChallengeSeason {
  tournamentId: string;
  placementMatches: number;
  config: ChallengeConfig;
}

export interface ChallengeSides {
  A: string[];
  B: string[];
}

export interface BlockerEntry {
  blocker: ChallengeBlocker;
  playerIds: string[];
}

type PlayerRule = (
  ex: Executor,
  season: ChallengeSeason,
  playerIds: string[],
  now: Date,
  excludeChallengeId?: string,
) => Promise<string[]>;

const notParticipant: PlayerRule = async (ex, season, ids) => {
  const active = await challengeRepository.getActiveParticipants(ex, season.tournamentId, ids);
  return ids.filter((id) => !active.has(id));
};

const inPlacement: PlayerRule = async (ex, season, ids) => {
  const played = await challengeRepository.getMatchesPlayed(ex, season.tournamentId, ids);
  return ids.filter((id) => (played.get(id) ?? 0) < season.placementMatches);
};

const tooManyActive: PlayerRule = async (ex, season, ids, now, excludeId) => {
  const committed = await challengeRepository.countCommitted(ex, season.tournamentId, ids, now, excludeId);
  return ids.filter((id) => (committed.get(id) ?? 0) >= season.config.challengeMaxActive);
};

const PLAYER_RULES: [ChallengeBlocker, PlayerRule][] = [
  ["not_participant", notParticipant],
  ["in_placement", inPlacement],
  ["too_many_active", tooManyActive],
];

const quotaUsed: PlayerRule = async (ex, season, ids, now) => {
  const used = await challengeRepository.countQuotaUsed(ex, season.tournamentId, ids, startOfWeekInZone(now));
  return ids.filter((id) => (used.get(id) ?? 0) >= CHALLENGE_WEEKLY_QUOTA);
};

const pendingSent: PlayerRule = async (ex, season, ids, now) => {
  const senders = await challengeRepository.getPendingSenders(ex, season.tournamentId, ids, now);
  return ids.filter((id) => senders.has(id));
};

const CHALLENGER_RULES: [ChallengeBlocker, PlayerRule][] = [
  ["quota_used", quotaUsed],
  ["pending_sent", pendingSent],
];

async function applyRules(
  rules: [ChallengeBlocker, PlayerRule][],
  ...args: Parameters<PlayerRule>
): Promise<BlockerEntry[]> {
  const entries: BlockerEntry[] = [];
  for (const [blocker, rule] of rules) {
    const blocked = await rule(...args);
    if (blocked.length > 0) entries.push({ blocker, playerIds: blocked });
  }
  return entries;
}

/** Participation, placement and challenges in progress (spec §3): what keeps each of these players out of a new challenge. */
export function findPlayerBlockers(...args: Parameters<PlayerRule>): Promise<BlockerEntry[]> {
  return applyRules(PLAYER_RULES, ...args);
}

/** What keeps each of these players from sending a challenge, whoever the opponent. None of it bars them from accepting one. */
export function findChallengerBlockers(...args: Parameters<PlayerRule>): Promise<BlockerEntry[]> {
  return applyRules(CHALLENGER_RULES, ...args);
}

/** 1v1 or 2v2, every player distinct. */
export function hasEvenSides(sides: ChallengeSides): boolean {
  const all = [...sides.A, ...sides.B];
  const size = sides.A.length;
  return size === sides.B.length && (size === 1 || size === 2) && new Set(all).size === all.length;
}

const sideKey = (ids: string[]) => [...ids].sort().join(",");

/** Same two sides, whichever of them challenged. */
export function sameSides(a: ChallengeSides, b: ChallengeSides): boolean {
  const [a1, a2, b1, b2] = [sideKey(a.A), sideKey(a.B), sideKey(b.A), sideKey(b.B)];
  return (a1 === b1 && a2 === b2) || (a1 === b2 && a2 === b1);
}

/** Rule 6: no other pending or active challenge between exactly these sides. */
export async function hasOpenDuplicate(
  ex: Executor,
  tournamentId: string,
  sides: ChallengeSides,
  now: Date,
  excludeChallengeId?: string,
): Promise<boolean> {
  const rows = await challengeRepository.getOpenInvolving(ex, tournamentId, [...sides.A, ...sides.B], now);
  const byChallenge = new Map<string, ChallengeSides>();
  for (const row of rows) {
    if (row.challengeId === excludeChallengeId) continue;
    const entry = byChallenge.get(row.challengeId) ?? { A: [], B: [] };
    entry[row.side].push(row.playerId);
    byChallenge.set(row.challengeId, entry);
  }
  return [...byChallenge.values()].some((other) => sameSides(other, sides));
}

/**
 * Every rule of spec §3 for a challenge between these sides. `challengerId` is set when a
 * challenge is being sent (weekly quota, rule 7), `excludeChallengeId` when one is being accepted.
 */
export async function findBlockers(
  ex: Executor,
  season: ChallengeSeason,
  sides: ChallengeSides,
  now: Date,
  opts: { challengerId?: string; excludeChallengeId?: string } = {},
): Promise<BlockerEntry[]> {
  if (!season.config.challengeEnabled) return [{ blocker: "disabled", playerIds: [] }];
  if (!hasEvenSides(sides)) return [{ blocker: "uneven_sides", playerIds: [] }];

  const entries = await findPlayerBlockers(ex, season, [...sides.A, ...sides.B], now, opts.excludeChallengeId);
  if (await hasOpenDuplicate(ex, season.tournamentId, sides, now, opts.excludeChallengeId)) {
    entries.push({ blocker: "duplicate", playerIds: [] });
  }
  if (opts.challengerId) entries.push(...(await findChallengerBlockers(ex, season, [opts.challengerId], now)));
  return entries;
}
