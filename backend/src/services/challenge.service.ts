import {
  CHALLENGE_WEEKLY_QUOTA,
  challengeTerms,
  type ChallengeAvailability,
  type ChallengeBlocker,
  type ChallengeDetail,
  type ChallengeEligibility,
  type ChallengeListQuery,
  type ChallengeSummary,
  type CreateChallengeInput,
  type PaginatedChallenges,
} from "@skol-arena/shared/types/index";
import { db } from "../config/database";
import {
  challengeRepository,
  type ChallengeResultRow,
  type ChallengeRow,
  type ChallengeWithParticipants,
} from "../repository/challenge.repository";
import { rankedSeasonRepository } from "../repository/ranked-season.repository";
import { ConflictError, ErrorCode, ForbiddenError, NotFoundError } from "../types/errors";
import { nextWeekStartInZone, startOfWeekInZone } from "../utils/week";
import {
  findBlockers,
  findChallengerBlockers,
  findPlayerBlockers,
  type BlockerEntry,
  type ChallengeSeason,
  type ChallengeSides,
  sameSides,
} from "./challenge-eligibility";
import { challengeNotifier } from "./challenge-notifier";
import { deriveStatus, toChallengeView } from "./challenge-view";
import { tournamentService } from "./tournament.service";

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

const BLOCKER_ERRORS: Record<ChallengeBlocker, ErrorCode> = {
  disabled: ErrorCode.CHALLENGES_DISABLED,
  uneven_sides: ErrorCode.CHALLENGE_INVALID_SIDES,
  not_participant: ErrorCode.CHALLENGE_NOT_PARTICIPANT,
  in_placement: ErrorCode.CHALLENGE_PLAYER_IN_PLACEMENT,
  quota_used: ErrorCode.CHALLENGE_QUOTA_USED,
  too_many_active: ErrorCode.CHALLENGE_TOO_MANY_ACTIVE,
  duplicate: ErrorCode.CHALLENGE_ALREADY_EXISTS,
  pending_sent: ErrorCode.CHALLENGE_PENDING_SENT,
};

function throwIfBlocked(entries: BlockerEntry[]): void {
  const first = entries[0];
  if (first) throw new ConflictError(BLOCKER_ERRORS[first.blocker], { playerIds: first.playerIds });
}

function groupByPlayer(entries: BlockerEntry[]): ChallengeAvailability["players"] {
  const byPlayer = new Map<string, ChallengeBlocker[]>();
  for (const { blocker, playerIds } of entries) {
    for (const id of playerIds) byPlayer.set(id, [...(byPlayer.get(id) ?? []), blocker]);
  }
  return [...byPlayer].map(([id, blockers]) => ({ id, blockers }));
}

/** The season's challenge rules, or null when the tournament is not a ranked season. */
async function loadSeason(tournamentId: string): Promise<ChallengeSeason | null> {
  const config = await rankedSeasonRepository.getConfigByTournamentId(tournamentId);
  if (!config) return null;
  return { tournamentId, placementMatches: config.placementMatches, config };
}

async function requireSeason(tournamentId: string): Promise<ChallengeSeason> {
  const season = await loadSeason(tournamentId);
  if (!season?.config.challengeEnabled) throw new ConflictError(ErrorCode.CHALLENGES_DISABLED);
  return season;
}

async function requireChallenge(id: string): Promise<ChallengeWithParticipants> {
  const found = await challengeRepository.getById(id);
  if (!found) throw new NotFoundError(ErrorCode.CHALLENGE_NOT_FOUND);
  return found;
}

function sidesOf(found: Pick<ChallengeWithParticipants, "participants">): ChallengeSides {
  const ids = (side: "A" | "B") => found.participants.filter((p) => p.side === side).map((p) => p.playerId);
  return { A: ids("A"), B: ids("B") };
}

function isLivePending(challenge: ChallengeRow, now: Date): boolean {
  return challenge.status === "pending" && challenge.respondBy > now;
}

export const challengeService = {
  async getSummary(tournamentId: string, userId: string): Promise<ChallengeSummary> {
    await tournamentService.assertCanAccess(tournamentId, userId);
    const season = await loadSeason(tournamentId);
    if (!season?.config.challengeEnabled) return { enabled: false, toAnswerCount: 0, blockers: [], quota: null };
    const now = new Date();
    const entries = [
      ...(await findPlayerBlockers(db, season, [userId], now)),
      ...(await findChallengerBlockers(db, season, [userId], now)),
    ];
    const toAnswerCount = await challengeRepository.countToAnswer(tournamentId, userId, now);
    const [weeklyUsed, active] = await Promise.all([
      challengeRepository.countQuotaUsed(db, tournamentId, [userId], startOfWeekInZone(now)),
      challengeRepository.countCommitted(db, tournamentId, [userId], now),
    ]);
    const quota = {
      weeklyUsed: weeklyUsed.get(userId) ?? 0,
      weeklyMax: CHALLENGE_WEEKLY_QUOTA,
      weeklyResetsAt: nextWeekStartInZone(now),
      active: active.get(userId) ?? 0,
      maxActive: season.config.challengeMaxActive,
    };
    return { enabled: true, toAnswerCount, blockers: entries.map((e) => e.blocker), quota };
  },

  /** Who cannot be in a new challenge right now, or cannot send one: the leaderboard and pickers say so. */
  async getAvailability(tournamentId: string, userId: string): Promise<ChallengeAvailability> {
    await tournamentService.assertCanAccess(tournamentId, userId);
    const season = await loadSeason(tournamentId);
    if (!season?.config.challengeEnabled) return { players: [], challengers: [] };
    const ids = await challengeRepository.listActiveParticipantIds(db, tournamentId);
    if (ids.length === 0) return { players: [], challengers: [] };
    const now = new Date();
    return {
      players: groupByPlayer(await findPlayerBlockers(db, season, ids, now)),
      challengers: groupByPlayer(await findChallengerBlockers(db, season, ids, now)),
    };
  },

  async getEligibility(
    tournamentId: string,
    userId: string,
    opponentIds: string[],
    partnerId?: string,
    onBehalfOf?: string,
  ): Promise<ChallengeEligibility> {
    await tournamentService.assertCanAccess(tournamentId, userId);
    const challengerId = await resolveChallenger(tournamentId, userId, onBehalfOf);
    const season = await requireSeason(tournamentId);
    const sides = { A: partnerId ? [challengerId, partnerId] : [challengerId], B: opponentIds };
    const blockers = await findBlockers(db, season, sides, new Date(), { challengerId });
    return { blockers, terms: await this.priceAll(season, sides), defaultStake: season.config.challengeDefaultStake };
  },

  /** Every allowed format x stake, priced on current MMR (spec §9.2). */
  async priceAll(season: ChallengeSeason, sides: ChallengeSides): Promise<ChallengeEligibility["terms"]> {
    if (sides.B.length === 0) return [];
    const mmrs = await challengeRepository.getCurrentMmrs(db, season.tournamentId, [...sides.A, ...sides.B]);
    const mmrOf = (ids: string[]) => ids.map((id) => mmrs.get(id) ?? 0);
    return season.config.challengeFormats.flatMap((format) =>
      season.config.challengeStakes.map((stake) => ({
        format,
        stake,
        ...challengeTerms(mmrOf(sides.A), mmrOf(sides.B), format, stake),
      })),
    );
  },

  async create(tournamentId: string, userId: string, input: CreateChallengeInput): Promise<ChallengeDetail> {
    await tournamentService.assertCanAccess(tournamentId, userId);
    const challengerId = await resolveChallenger(tournamentId, userId, input.challengerId);
    const season = await requireSeason(tournamentId);
    assertTermsAllowed(season, input);
    const sides = { A: input.partnerId ? [challengerId, input.partnerId] : [challengerId], B: input.opponentIds };
    const now = new Date();

    const challenge = await db.transaction(async (tx) => {
      await challengeRepository.lockTournament(tx, tournamentId);
      throwIfBlocked(await findBlockers(tx, season, sides, now, { challengerId }));
      const terms = await priceSides(tx, season.tournamentId, sides, input);
      return await challengeRepository.insert(tx, { ...newChallengeRow(season, challengerId, input, now), ...terms }, [
        ...sides.A.map((id) => ({ playerId: id, side: "A" as const, response: responseOf(id, userId) })),
        ...sides.B.map((id) => ({ playerId: id, side: "B" as const, response: responseOf(id, userId) })),
      ]);
    });

    const invitees = [...sides.A, ...sides.B].filter((id) => id !== userId);
    const event = challengerId === userId ? "RECEIVED" : "PROPOSED";
    await challengeNotifier.notify(challenge, invitees, event, { actorId: userId });
    challengeNotifier.broadcast(tournamentId);
    return await this.getDetail(challenge.id, userId);
  },

  async getDetail(id: string, userId: string): Promise<ChallengeDetail> {
    const found = await requireChallenge(id);
    await tournamentService.assertCanAccess(found.challenge.tournamentId, userId);
    const view = toChallengeView(found.challenge, found.result, found.participants, new Date(), found.awaitsResult);
    const linked = await challengeRepository.getLinkedMatches(id, found.challenge.challengerId);
    const canManage = await tournamentService.canManageTournament(found.challenge.tournamentId, userId);
    return { ...view, matches: linked, canManage };
  },

  async list(tournamentId: string, userId: string, query: ChallengeListQuery): Promise<PaginatedChallenges> {
    await tournamentService.assertCanAccess(tournamentId, userId);
    const now = new Date();
    if (query.section === "finished") {
      const rows = await challengeRepository.listFinished(tournamentId, now, query.limit + 1, query.offset);
      const page = await this.toViews(rows.slice(0, query.limit), now);
      return { data: page, hasMore: rows.length > query.limit };
    }
    const rows =
      query.section === "to_answer"
        ? await challengeRepository.listToAnswer(tournamentId, userId, now)
        : await challengeRepository.listOngoing(tournamentId, now);
    return { data: await this.toViews(rows, now), hasMore: false };
  },

  async toViews(
    rows: { challenge: ChallengeRow; result: ChallengeResultRow | null; awaitsResult: boolean }[],
    now: Date,
  ) {
    if (rows.length === 0) return [];
    const participants = await challengeRepository.getParticipants(rows.map((r) => r.challenge.id));
    return rows.map((r) =>
      toChallengeView(
        r.challenge,
        r.result,
        participants.filter((p) => p.challengeId === r.challenge.id),
        now,
        !!r.awaitsResult,
      ),
    );
  },

  async accept(id: string, userId: string): Promise<ChallengeDetail> {
    await this.recordAcceptance(id, userId, userId);
    return await this.getDetail(id, userId);
  },

  /** An admin answers for a participant who agreed in person (spec §5.2). */
  async acceptOnBehalf(id: string, adminId: string, playerId: string): Promise<ChallengeDetail> {
    const found = await requireChallenge(id);
    await assertCanManage(found.challenge.tournamentId, adminId);
    await this.recordAcceptance(id, playerId, adminId);
    return await this.getDetail(id, adminId);
  },

  async recordAcceptance(id: string, playerId: string, actorId: string): Promise<void> {
    const found = await requireChallenge(id);
    const season = await requireSeason(found.challenge.tournamentId);
    const now = new Date();
    const activated = await db.transaction(async (tx) => {
      await challengeRepository.lockTournament(tx, season.tournamentId);
      const fresh = (await challengeRepository.getById(id, tx))!;
      assertAwaitingAnswer(fresh, playerId, now);
      const sides = sidesOf(fresh);
      throwIfBlocked(await findBlockers(tx, season, sides, now, { excludeChallengeId: id }));
      await challengeRepository.setResponse(tx, id, playerId, "accepted", actorId);
      const lastAnswer = fresh.participants.every((p) => p.playerId === playerId || p.response === "accepted");
      if (lastAnswer) await activate(tx, fresh, season, now);
      return lastAnswer;
    });
    await notifyAcceptance(found, playerId, actorId, activated);
    challengeNotifier.broadcast(season.tournamentId);
  },

  async decline(id: string, userId: string): Promise<ChallengeDetail> {
    const found = await requireChallenge(id);
    const now = new Date();
    // A challenger named by an admin has not agreed yet: until then they may decline like anyone else.
    const isSender = found.participants.some(
      (p) => p.playerId === userId && userId === found.challenge.challengerId && p.response === "accepted",
    );
    if (isSender) throw new ForbiddenError(ErrorCode.CHALLENGE_NOT_ALLOWED);
    await db.transaction(async (tx) => {
      await challengeRepository.lockTournament(tx, found.challenge.tournamentId);
      assertAwaitingAnswer((await challengeRepository.getById(id, tx))!, userId, now);
      await challengeRepository.setResponse(tx, id, userId, "declined", userId);
      await challengeRepository.update(tx, id, { status: "declined", closedAt: now, closedBy: userId });
    });
    await challengeNotifier.notify(found.challenge, challengeNotifier.others(found.participants, userId), "DECLINED", {
      actorId: userId,
    });
    challengeNotifier.broadcast(found.challenge.tournamentId);
    return await this.getDetail(id, userId);
  },

  async withdraw(id: string, userId: string): Promise<ChallengeDetail> {
    const found = await requireChallenge(id);
    if (found.challenge.challengerId !== userId) throw new ForbiddenError(ErrorCode.CHALLENGE_NOT_ALLOWED);
    await this.close(found, "withdrawn", userId, (c, now) => isLivePending(c, now), ErrorCode.CHALLENGE_NOT_PENDING);
    await challengeNotifier.notify(found.challenge, challengeNotifier.others(found.participants, userId), "WITHDRAWN");
    challengeNotifier.broadcast(found.challenge.tournamentId);
    return await this.getDetail(id, userId);
  },

  /** Undoes an invitation or an acceptance made in error, as long as no match of the series was entered. */
  async adminCancel(id: string, adminId: string): Promise<ChallengeDetail> {
    const found = await requireChallenge(id);
    await assertCanManage(found.challenge.tournamentId, adminId);
    const linked = await challengeRepository.getLinkedMatches(id, found.challenge.challengerId);
    if (linked.some((m) => m.status !== "cancelled")) throw new ConflictError(ErrorCode.CHALLENGE_NOT_CANCELLABLE);
    const cancellable = (c: ChallengeRow, now: Date) =>
      ["pending", "active"].includes(deriveStatus(c, found.result, now, found.awaitsResult));
    await this.close(found, "admin_cancelled", adminId, cancellable, ErrorCode.CHALLENGE_NOT_CANCELLABLE);
    const players = found.participants.map((p) => p.playerId);
    await challengeNotifier.notify(found.challenge, players, "ADMIN_CANCELLED", { actorId: adminId });
    challengeNotifier.broadcast(found.challenge.tournamentId);
    return await this.getDetail(id, adminId);
  },

  /** The caller notifies, then broadcasts: an open page refetches with its notification already there. */
  async close(
    found: ChallengeWithParticipants,
    status: "withdrawn" | "admin_cancelled",
    actorId: string,
    allowed: (c: ChallengeRow, now: Date) => boolean,
    error: ErrorCode,
  ): Promise<void> {
    const now = new Date();
    await db.transaction(async (tx) => {
      await challengeRepository.lockTournament(tx, found.challenge.tournamentId);
      const fresh = (await challengeRepository.getById(found.challenge.id, tx))!;
      if (!allowed(fresh.challenge, now)) throw new ConflictError(error);
      await challengeRepository.update(tx, found.challenge.id, { status, closedAt: now, closedBy: actorId });
    });
  },

  /**
   * A match may count for a challenge when it opposes exactly the challenge's sides and was
   * played between acceptance and deadline. A new match also needs the series still open.
   */
  async assertMatchLinkable(
    challengeId: string,
    tournamentId: string,
    matchSides: string[][],
    opts: { playedAt: Date; requireActive: boolean },
  ): Promise<void> {
    const found = await challengeRepository.getById(challengeId);
    const challenge = found?.challenge;
    const fits =
      !!found &&
      challenge!.tournamentId === tournamentId &&
      challenge!.status === "accepted" &&
      matchSides.length === 2 &&
      sameSides(sidesOf(found), { A: matchSides[0], B: matchSides[1] }) &&
      opts.playedAt >= challenge!.acceptedAt! &&
      opts.playedAt <= challenge!.deadline! &&
      (!opts.requireActive || deriveStatus(challenge!, found.result, new Date(), found.awaitsResult) === "active");
    if (!fits) throw new ConflictError(ErrorCode.CHALLENGE_MATCH_MISMATCH);
  },

  /** Whether a match played at that date may still belong to the series. */
  async isInWindow(challengeId: string, playedAt: Date): Promise<boolean> {
    const challenge = (await challengeRepository.getById(challengeId))?.challenge;
    return (
      !!challenge?.acceptedAt &&
      !!challenge.deadline &&
      playedAt >= challenge.acceptedAt &&
      playedAt <= challenge.deadline
    );
  },

  /** A match of the series was cancelled or restored: every participant hears of it (spec §7). */
  async onMatchStatusChanged(
    challengeId: string | null | undefined,
    actorId: string,
    event: "MATCH_CANCELLED" | "MATCH_RESTORED",
  ): Promise<void> {
    if (!challengeId) return;
    const found = await challengeRepository.getById(challengeId);
    if (!found) return;
    await challengeNotifier.notify(
      found.challenge,
      found.participants.map((p) => p.playerId),
      event,
      { actorId },
    );
    challengeNotifier.broadcast(found.challenge.tournamentId);
  },

  /** Hourly: closes lapsed invitations and tells players their series ran out of time. */
  async sweep(now: Date = new Date()): Promise<void> {
    for (const challenge of await challengeRepository.listLapsed(now)) {
      if (!(await challengeRepository.markLapsed(challenge.id, now))) continue;
      const participants = await challengeRepository.getParticipants([challenge.id]);
      await challengeNotifier.notify(
        challenge,
        participants.map((p) => p.playerId),
        "LAPSED",
      );
      challengeNotifier.broadcast(challenge.tournamentId);
    }
    for (const challenge of await challengeRepository.listExpiredUnnotified(now)) {
      await challengeRepository.update(db, challenge.id, { expiryNotifiedAt: now });
      const participants = await challengeRepository.getParticipants([challenge.id]);
      await challengeNotifier.notify(
        challenge,
        participants.map((p) => p.playerId),
        "EXPIRED",
      );
      challengeNotifier.broadcast(challenge.tournamentId);
    }
  },
};

function assertTermsAllowed(season: ChallengeSeason, input: CreateChallengeInput): void {
  if (!season.config.challengeFormats.includes(input.format)) {
    throw new ConflictError(ErrorCode.CHALLENGE_FORMAT_NOT_ALLOWED);
  }
  if (!season.config.challengeStakes.includes(input.stake)) {
    throw new ConflictError(ErrorCode.CHALLENGE_STAKE_NOT_ALLOWED);
  }
}

/** Sending a challenge is agreeing to it: everyone else still has to answer. */
function responseOf(playerId: string, senderId: string): "accepted" | "pending" {
  return playerId === senderId ? "accepted" : "pending";
}

/**
 * The terms of a challenge, frozen when it is sent: what each side wins or loses, from
 * everyone's MMR at that instant. Accepting later, after other matches, changes nothing.
 */
async function priceSides(tx: Tx, seasonId: string, sides: ChallengeSides, input: CreateChallengeInput) {
  const mmrs = await challengeRepository.getCurrentMmrs(tx, seasonId, [...sides.A, ...sides.B]);
  const mmrOf = (ids: string[]) => ids.map((id) => mmrs.get(id)!);
  const { stakeA, stakeB, winProbabilityA } = challengeTerms(mmrOf(sides.A), mmrOf(sides.B), input.format, input.stake);
  return { stakeA, stakeB, winProbabilityA };
}

function newChallengeRow(season: ChallengeSeason, challengerId: string, input: CreateChallengeInput, now: Date) {
  return {
    tournamentId: season.tournamentId,
    challengerId,
    format: input.format,
    stake: input.stake,
    shieldMinGain: season.config.challengeShieldMinGain,
    message: input.message?.trim() || null,
    createdAt: now,
    respondBy: new Date(now.getTime() + season.config.challengeResponseDelayHours * HOUR_MS),
  };
}

function assertAwaitingAnswer(found: ChallengeWithParticipants, playerId: string, now: Date): void {
  const participant = found.participants.find((p) => p.playerId === playerId);
  if (!participant) throw new ForbiddenError(ErrorCode.CHALLENGE_NOT_ALLOWED);
  if (!isLivePending(found.challenge, now) || participant.response !== "pending") {
    throw new ConflictError(ErrorCode.CHALLENGE_NOT_PENDING);
  }
}

async function assertCanManage(tournamentId: string, userId: string): Promise<void> {
  if (!(await tournamentService.canManageTournament(tournamentId, userId))) {
    throw new ForbiddenError(ErrorCode.CHALLENGE_NOT_ALLOWED);
  }
}

/** The caller, unless a tournament admin sends the challenge for someone else. */
async function resolveChallenger(tournamentId: string, userId: string, onBehalfOf?: string | null): Promise<string> {
  if (!onBehalfOf || onBehalfOf === userId) return userId;
  await assertCanManage(tournamentId, userId);
  return onBehalfOf;
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Last answer in: the challenge goes active and consumes its challenger's weekly quota. The
 * other invitations of these players stay open: accepting one costs nothing.
 */
async function activate(tx: Tx, found: ChallengeWithParticipants, season: ChallengeSeason, now: Date): Promise<void> {
  const { challenge } = found;
  const deadline = new Date(now.getTime() + season.config.challengeDurationDays * DAY_MS);
  await challengeRepository.update(tx, challenge.id, {
    status: "accepted",
    acceptedAt: now,
    deadline,
    quotaWeek: startOfWeekInZone(now),
  });
  // The terms were frozen when the challenge was sent: the cache starts from them.
  await challengeRepository.upsertResult(tx, {
    challengeId: challenge.id,
    stakeA: challenge.stakeA,
    stakeB: challenge.stakeB,
    winProbabilityA: challenge.winProbabilityA,
  });
}

async function notifyAcceptance(
  found: ChallengeWithParticipants,
  playerId: string,
  actorId: string,
  activated: boolean,
): Promise<void> {
  if (actorId !== playerId) {
    await challengeNotifier.notify(found.challenge, [playerId], "ACCEPTED_BY_ADMIN", { actorId });
  }
  if (activated) {
    const players = found.participants.map((p) => p.playerId);
    await challengeNotifier.notify(found.challenge, players, "ACCEPTED");
  }
}
