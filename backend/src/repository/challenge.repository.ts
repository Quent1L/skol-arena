import { and, asc, desc, eq, gt, gte, inArray, lt, not, isNull, lte, ne, or, sql, type SQL } from "drizzle-orm";
import {
  WINS_TO_DECIDE,
  type ChallengeResponse,
  type ChallengeSeriesSnapshot,
  type ChallengeSide,
} from "@skol-arena/shared/types/index";
import { db } from "../config/database";
import type { LedgerChallenge } from "../services/challenge-ledger";
import {
  appUsers,
  challengeParticipants,
  challengeResults,
  challenges,
  matches,
  matchSides,
  mmrHistory,
  playerMmr,
  rankedSeasonConfigs,
  seasonMmrSeeds,
  tournamentEntryPlayers,
  tournamentParticipants,
} from "../db/schema";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export type Executor = typeof db | Tx;

export type ChallengeRow = typeof challenges.$inferSelect;
export type ChallengeResultRow = typeof challengeResults.$inferSelect;

export interface ParticipantRow {
  challengeId: string;
  playerId: string;
  side: ChallengeSide;
  response: ChallengeResponse;
  respondedAt: Date | null;
  respondedBy: string | null;
  displayName: string;
  shortName: string | null;
  respondedByName: string | null;
}

export interface ChallengeWithParticipants {
  challenge: ChallengeRow;
  participants: ParticipantRow[];
  result: ChallengeResultRow | null;
  /** A match played in time still awaits its result. */
  awaitsResult: boolean;
}

const respondedByUser = sql<
  string | null
>`(select display_name from app_users where id = ${challengeParticipants.respondedBy})`;

/** A pending challenge still waiting for answers: past `respond_by` it has lapsed. */
const isLivePending = (now: Date) => and(eq(challenges.status, "pending"), gt(challenges.respondBy, now));

/** A match played before the deadline still awaits its result: it may yet decide the series. */
const awaitsResult = sql<boolean>`exists (select 1 from matches m where m.challenge_id = ${challenges.id}
  and m.played_at <= ${challenges.deadline} and m.status not in ('finalized', 'cancelled'))`;

/** An accepted, undecided challenge: before its deadline, or past it with a result pending. */
const isActive = (now: Date) =>
  and(
    eq(challenges.status, "accepted"),
    isNull(challengeResults.winnerSide),
    or(gt(challenges.deadline, now), awaitsResult),
  );

const isFinished = (now: Date) =>
  and(
    eq(challenges.status, "accepted"),
    or(sql`${challengeResults.winnerSide} is not null`, and(lte(challenges.deadline, now), not(awaitsResult))),
  );

export const challengeRepository = {
  /** Serialises every write of a tournament's challenges: quotas and limits are checked then consumed. */
  async lockTournament(tx: Tx, tournamentId: string): Promise<void> {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`challenge:${tournamentId}`}))`);
  },

  async insert(
    tx: Tx,
    data: typeof challenges.$inferInsert,
    participants: { playerId: string; side: ChallengeSide; response: ChallengeResponse }[],
  ): Promise<ChallengeRow> {
    const [row] = await tx.insert(challenges).values(data).returning();
    const now = new Date();
    await tx.insert(challengeParticipants).values(
      participants.map((p) => ({
        challengeId: row.id,
        ...p,
        respondedAt: p.response === "accepted" ? now : null,
      })),
    );
    return row;
  },

  async getById(id: string, ex: Executor = db): Promise<ChallengeWithParticipants | null> {
    const [row] = await ex
      .select({ challenge: challenges, result: challengeResults, awaitsResult })
      .from(challenges)
      .leftJoin(challengeResults, eq(challengeResults.challengeId, challenges.id))
      .where(eq(challenges.id, id));
    if (!row) return null;
    const participants = await this.getParticipants([id], ex);
    return { challenge: row.challenge, result: row.result, participants, awaitsResult: !!row.awaitsResult };
  },

  async getParticipants(challengeIds: string[], ex: Executor = db): Promise<ParticipantRow[]> {
    if (challengeIds.length === 0) return [];
    return await ex
      .select({
        challengeId: challengeParticipants.challengeId,
        playerId: challengeParticipants.playerId,
        side: challengeParticipants.side,
        response: challengeParticipants.response,
        respondedAt: challengeParticipants.respondedAt,
        respondedBy: challengeParticipants.respondedBy,
        displayName: appUsers.displayName,
        shortName: appUsers.shortName,
        respondedByName: respondedByUser,
      })
      .from(challengeParticipants)
      .innerJoin(appUsers, eq(appUsers.id, challengeParticipants.playerId))
      .where(inArray(challengeParticipants.challengeId, challengeIds))
      .orderBy(asc(challengeParticipants.side), asc(appUsers.displayName));
  },

  /** `challengeId:playerId` pairs whose answer is still awaited on a live invitation. */
  async getAwaitedAnswers(pairs: { challengeId: string; playerId: string }[]): Promise<Set<string>> {
    if (pairs.length === 0) return new Set();
    const rows = await db
      .select({ challengeId: challengeParticipants.challengeId, playerId: challengeParticipants.playerId })
      .from(challengeParticipants)
      .innerJoin(challenges, eq(challenges.id, challengeParticipants.challengeId))
      .where(
        and(
          inArray(
            challengeParticipants.challengeId,
            pairs.map((p) => p.challengeId),
          ),
          eq(challengeParticipants.response, "pending"),
          isLivePending(new Date()),
        ),
      );
    return new Set(rows.map((r) => `${r.challengeId}:${r.playerId}`));
  },

  /** How many challenges sent by each player were accepted in the given quota week; received ones are free. */
  async countQuotaUsed(
    ex: Executor,
    tournamentId: string,
    playerIds: string[],
    week: string,
  ): Promise<Map<string, number>> {
    const rows = await ex
      .select({ playerId: challenges.challengerId, n: sql<number>`count(*)` })
      .from(challenges)
      .where(
        and(
          eq(challenges.tournamentId, tournamentId),
          inArray(challenges.challengerId, playerIds),
          eq(challenges.status, "accepted"),
          eq(challenges.quotaWeek, week),
        ),
      )
      .groupBy(challenges.challengerId);
    return new Map(rows.map((r) => [r.playerId, Number(r.n)]));
  },

  /**
   * Challenges each player is committed to: the active ones, and the live invitations they
   * agreed to that still wait for someone else. `excludeId` leaves out the one being accepted.
   */
  async countCommitted(ex: Executor, tournamentId: string, playerIds: string[], now: Date, excludeId?: string) {
    const agreed = and(isLivePending(now), eq(challengeParticipants.response, "accepted"));
    return await countByPlayer(
      ex,
      playerIds,
      and(
        eq(challenges.tournamentId, tournamentId),
        or(isActive(now), agreed),
        excludeId ? ne(challenges.id, excludeId) : undefined,
      ),
    );
  },

  /** Live pending and active challenges involving any of the players, with their sides. */
  async getOpenInvolving(ex: Executor, tournamentId: string, playerIds: string[], now: Date) {
    const ids = await ex
      .selectDistinct({ id: challenges.id })
      .from(challenges)
      .innerJoin(challengeParticipants, eq(challengeParticipants.challengeId, challenges.id))
      .leftJoin(challengeResults, eq(challengeResults.challengeId, challenges.id))
      .where(
        and(
          eq(challenges.tournamentId, tournamentId),
          inArray(challengeParticipants.playerId, playerIds),
          or(isLivePending(now), isActive(now)),
        ),
      );
    return await this.getParticipants(
      ids.map((r) => r.id),
      ex,
    );
  },

  /** Which of these players have a sent challenge still waiting for answers. */
  async getPendingSenders(ex: Executor, tournamentId: string, playerIds: string[], now: Date): Promise<Set<string>> {
    const rows = await ex
      .selectDistinct({ playerId: challenges.challengerId })
      .from(challenges)
      .where(
        and(eq(challenges.tournamentId, tournamentId), inArray(challenges.challengerId, playerIds), isLivePending(now)),
      );
    return new Set(rows.map((r) => r.playerId));
  },

  /** Season matches played so far by each player; a player with no row has played none. */
  async getMatchesPlayed(ex: Executor, seasonId: string, playerIds: string[]): Promise<Map<string, number>> {
    const rows = await ex
      .select({
        playerId: playerMmr.playerId,
        played: sql<number>`${playerMmr.wins} + ${playerMmr.losses} + ${playerMmr.draws}`,
      })
      .from(playerMmr)
      .where(and(eq(playerMmr.seasonId, seasonId), inArray(playerMmr.playerId, playerIds)));
    return new Map(rows.map((r) => [r.playerId, Number(r.played)]));
  },

  async listActiveParticipantIds(ex: Executor, tournamentId: string): Promise<string[]> {
    const rows = await ex
      .select({ userId: tournamentParticipants.userId })
      .from(tournamentParticipants)
      .where(and(eq(tournamentParticipants.tournamentId, tournamentId), eq(tournamentParticipants.status, "active")));
    return rows.map((r) => r.userId);
  },

  async getActiveParticipants(ex: Executor, tournamentId: string, playerIds: string[]): Promise<Set<string>> {
    const rows = await ex
      .select({ userId: tournamentParticipants.userId })
      .from(tournamentParticipants)
      .where(
        and(
          eq(tournamentParticipants.tournamentId, tournamentId),
          inArray(tournamentParticipants.userId, playerIds),
          eq(tournamentParticipants.status, "active"),
        ),
      );
    return new Set(rows.map((r) => r.userId));
  },

  /**
   * Each player's MMR now; a player who has not played yet holds their entry MMR (the
   * carried-over seed, else the season's base), exactly as the replay prices them.
   */
  async getCurrentMmrs(ex: Executor, seasonId: string, playerIds: string[]): Promise<Map<string, number>> {
    if (playerIds.length === 0) return new Map();
    const rows = await ex
      .select({ playerId: playerMmr.playerId, mmr: playerMmr.currentMmr })
      .from(playerMmr)
      .where(and(eq(playerMmr.seasonId, seasonId), inArray(playerMmr.playerId, playerIds)));
    const mmrs = new Map(rows.map((r) => [r.playerId, r.mmr]));
    const missing = playerIds.filter((id) => !mmrs.has(id));
    if (missing.length === 0) return mmrs;
    const seeds = await ex
      .select({ playerId: seasonMmrSeeds.playerId, mmr: seasonMmrSeeds.seedMmr })
      .from(seasonMmrSeeds)
      .where(and(eq(seasonMmrSeeds.seasonId, seasonId), inArray(seasonMmrSeeds.playerId, missing)));
    const [config] = await ex
      .select({ baseMmr: rankedSeasonConfigs.baseMmr })
      .from(rankedSeasonConfigs)
      .where(eq(rankedSeasonConfigs.tournamentId, seasonId));
    const seedOf = new Map(seeds.map((r) => [r.playerId, r.mmr]));
    for (const id of missing) mmrs.set(id, seedOf.get(id) ?? config?.baseMmr ?? 1000);
    return mmrs;
  },

  async setResponse(tx: Tx, challengeId: string, playerId: string, response: ChallengeResponse, by: string | null) {
    await tx
      .update(challengeParticipants)
      .set({ response, respondedAt: new Date(), respondedBy: by })
      .where(and(eq(challengeParticipants.challengeId, challengeId), eq(challengeParticipants.playerId, playerId)));
  },

  async update(ex: Executor, challengeId: string, data: Partial<typeof challenges.$inferInsert>) {
    await ex.update(challenges).set(data).where(eq(challenges.id, challengeId));
  },

  async upsertResult(ex: Executor, row: typeof challengeResults.$inferInsert) {
    await ex
      .insert(challengeResults)
      .values(row)
      .onConflictDoUpdate({ target: challengeResults.challengeId, set: { ...row, updatedAt: new Date() } });
  },

  /** Live invitations in the tournament still awaiting this player's answer. */
  async listToAnswer(tournamentId: string, playerId: string, now: Date) {
    return await listWhere(
      and(
        eq(challenges.tournamentId, tournamentId),
        isLivePending(now),
        sql`exists (select 1 from challenge_participants cp where cp.challenge_id = ${challenges.id}
          and cp.player_id = ${playerId} and cp.response = 'pending')`,
      ),
      [desc(challenges.createdAt)],
    );
  },

  async countToAnswer(tournamentId: string, playerId: string, now: Date): Promise<number> {
    return (await this.listToAnswer(tournamentId, playerId, now)).length;
  },

  /** Every active challenge of the tournament plus the live invitations, whoever plays them. */
  async listOngoing(tournamentId: string, now: Date) {
    return await listWhere(and(eq(challenges.tournamentId, tournamentId), or(isLivePending(now), isActive(now))), [
      desc(challenges.createdAt),
    ]);
  },

  async listFinished(tournamentId: string, now: Date, limit: number, offset: number) {
    return await listWhere(
      and(eq(challenges.tournamentId, tournamentId), isFinished(now)),
      [desc(sql`coalesce(${challengeResults.decidedAt}, ${challenges.deadline})`), desc(challenges.id)],
      limit,
      offset,
    );
  },

  /** Accepted challenges of a season with their sides, as the MMR replay consumes them. */
  async listAcceptedForReplay(seasonId: string): Promise<LedgerChallenge[]> {
    const rows = await db
      .select()
      .from(challenges)
      .where(and(eq(challenges.tournamentId, seasonId), eq(challenges.status, "accepted")));
    const participants = await this.getParticipants(rows.map((r) => r.id));
    const sideOf = (id: string, side: ChallengeSide) =>
      participants.filter((p) => p.challengeId === id && p.side === side).map((p) => p.playerId);
    return rows.map((r) => ({
      id: r.id,
      format: r.format,
      stake: r.stake,
      shieldMinGain: r.shieldMinGain,
      stakeA: r.stakeA,
      stakeB: r.stakeB,
      winProbabilityA: r.winProbabilityA,
      acceptedAt: r.acceptedAt!,
      deadline: r.deadline!,
      sideA: sideOf(r.id, "A"),
      sideB: sideOf(r.id, "B"),
    }));
  },

  /** Whether a change from `from` onwards can reach a challenge's stake or series. */
  async hasLiveChallengeSince(seasonId: string, from: Date): Promise<boolean> {
    const [row] = await db
      .select({ id: challenges.id })
      .from(challenges)
      .where(
        and(eq(challenges.tournamentId, seasonId), eq(challenges.status, "accepted"), gte(challenges.deadline, from)),
      )
      .limit(1);
    return !!row;
  },

  /**
   * The finalized series matches played before `from`, oldest first, with their sides and
   * each player's match delta: what a partial replay keeps of the series under way.
   */
  async getSeriesHistoryBefore(challengeIds: string[], from: Date) {
    if (challengeIds.length === 0) return [];
    const rows = await db.query.matches.findMany({
      where: and(
        inArray(matches.challengeId, challengeIds),
        eq(matches.status, "finalized"),
        lt(matches.playedAt, from),
      ),
      orderBy: (m, { asc: up }) => [up(m.playedAt), up(m.id)],
      columns: { id: true, challengeId: true, playedAt: true, winnerSide: true },
      with: { sides: { with: { entry: { with: { players: true } } } } },
    });
    if (rows.length === 0) return [];
    const history = await db
      .select({
        matchId: mmrHistory.matchId,
        playerId: mmrHistory.playerId,
        // The match's own delta: what the challenge itself added is left out.
        delta: sql<number>`${mmrHistory.mmrDelta} - ${mmrHistory.challengeDelta} - ${mmrHistory.shieldDelta}`,
      })
      .from(mmrHistory)
      .where(
        inArray(
          mmrHistory.matchId,
          rows.map((r) => r.id),
        ),
      );
    return rows.map((row) => ({
      ...row,
      challengeId: row.challengeId!,
      deltas: new Map(history.filter((h) => h.matchId === row.id).map((h) => [h.playerId, Number(h.delta)])),
    }));
  },

  async getResults(challengeIds: string[]): Promise<ChallengeResultRow[]> {
    if (challengeIds.length === 0) return [];
    return await db.select().from(challengeResults).where(inArray(challengeResults.challengeId, challengeIds));
  },

  /** Lapses a still-pending challenge; false when an answer won the race. */
  async markLapsed(id: string, now: Date): Promise<boolean> {
    const rows = await db
      .update(challenges)
      .set({ status: "lapsed", closedAt: now })
      .where(and(eq(challenges.id, id), eq(challenges.status, "pending"), lte(challenges.respondBy, now)))
      .returning({ id: challenges.id });
    return rows.length > 0;
  },

  /** Pending challenges past their answer delay, for the sweep to close. */
  async listLapsed(now: Date): Promise<ChallengeRow[]> {
    return await db
      .select()
      .from(challenges)
      .where(and(eq(challenges.status, "pending"), lte(challenges.respondBy, now)));
  },

  /** Accepted challenges past their deadline, undecided, whose players were not told yet. */
  async listExpiredUnnotified(now: Date): Promise<ChallengeRow[]> {
    const rows = await db
      .select({ challenge: challenges })
      .from(challenges)
      .leftJoin(challengeResults, eq(challengeResults.challengeId, challenges.id))
      .where(
        and(
          eq(challenges.status, "accepted"),
          lte(challenges.deadline, now),
          isNull(challengeResults.winnerSide),
          isNull(challenges.expiryNotifiedAt),
          // A match played before the deadline may still decide the series once validated.
          not(awaitsResult),
        ),
      );
    return rows.map((r) => r.challenge);
  },

  /**
   * Matches linked to the challenge, oldest first, with their winner expressed as a challenge
   * side: the challenger's side is A whatever position it took in the match.
   */
  async getLinkedMatches(challengeId: string, challengerId: string, ex: Executor = db) {
    const rows = await ex
      .select({
        id: matches.id,
        playedAt: matches.playedAt,
        status: matches.status,
        winnerSide: matches.winnerSide,
        challengerPosition: matchSides.position,
      })
      .from(matches)
      .innerJoin(matchSides, eq(matchSides.matchId, matches.id))
      .innerJoin(
        tournamentEntryPlayers,
        and(eq(tournamentEntryPlayers.entryId, matchSides.entryId), eq(tournamentEntryPlayers.playerId, challengerId)),
      )
      .where(eq(matches.challengeId, challengeId))
      .orderBy(asc(matches.playedAt), asc(matches.id));
    return rows.map((r) => ({
      id: r.id,
      playedAt: r.playedAt,
      status: r.status,
      winnerSide: toChallengeSide(r.winnerSide, r.challengerPosition),
    }));
  },

  /**
   * For each of these matches that counts for a challenge the player is in: the series
   * score as it stands now, from the player's side. Matches can be entered out of order, so
   * every result known counts, later ones included, up to the match that decides the series.
   * Unvalidated results count too: a match just entered already shows where it leaves it.
   */
  async getSeriesSnapshots(matchIds: string[], playerId: string): Promise<Map<string, ChallengeSeriesSnapshot>> {
    const snapshots = new Map<string, ChallengeSeriesSnapshot>();
    if (matchIds.length === 0) return snapshots;
    const rows = await db
      .select({
        matchId: matches.id,
        challengeId: challenges.id,
        format: challenges.format,
        challengerId: challenges.challengerId,
        side: challengeParticipants.side,
      })
      .from(matches)
      .innerJoin(challenges, eq(challenges.id, matches.challengeId))
      .innerJoin(
        challengeParticipants,
        and(eq(challengeParticipants.challengeId, challenges.id), eq(challengeParticipants.playerId, playerId)),
      )
      .where(inArray(matches.id, matchIds));
    for (const row of rows) {
      const series = await this.getLinkedMatches(row.challengeId, row.challengerId);
      const winsToDecide = WINS_TO_DECIDE[row.format];
      const wins = { A: 0, B: 0 };
      for (const m of series) {
        if (m.status !== "cancelled" && m.winnerSide) wins[m.winnerSide]++;
        if (Math.max(wins.A, wins.B) >= winsToDecide) break;
      }
      snapshots.set(row.matchId, {
        challengeId: row.challengeId,
        format: row.format,
        myWins: wins[row.side],
        opponentWins: wins[row.side === "A" ? "B" : "A"],
        winsToDecide,
      });
    }
    return snapshots;
  },
};

/** Match winner ('A' = position 1) seen from the challenge: A is the challenger's side. */
export function toChallengeSide(matchWinner: string | null, challengerPosition: number): ChallengeSide | null {
  if (matchWinner !== "A" && matchWinner !== "B") return null;
  const winnerPosition = matchWinner === "A" ? 1 : 2;
  return winnerPosition === challengerPosition ? "A" : "B";
}

async function countByPlayer(ex: Executor, playerIds: string[], where: SQL | undefined): Promise<Map<string, number>> {
  if (playerIds.length === 0) return new Map();
  const rows = await ex
    .select({ playerId: challengeParticipants.playerId, n: sql<number>`count(*)` })
    .from(challengeParticipants)
    .innerJoin(challenges, eq(challenges.id, challengeParticipants.challengeId))
    .leftJoin(challengeResults, eq(challengeResults.challengeId, challenges.id))
    .where(and(inArray(challengeParticipants.playerId, playerIds), where))
    .groupBy(challengeParticipants.playerId);
  return new Map(rows.map((r) => [r.playerId, Number(r.n)]));
}

async function listWhere(where: SQL | undefined, orderBy: SQL[], limit?: number, offset?: number) {
  const query = db
    .select({ challenge: challenges, result: challengeResults, awaitsResult })
    .from(challenges)
    .leftJoin(challengeResults, eq(challengeResults.challengeId, challenges.id))
    .where(where)
    .orderBy(...orderBy);
  const rows = limit === undefined ? await query : await query.limit(limit).offset(offset ?? 0);
  return rows;
}
