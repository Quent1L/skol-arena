import { describe, it, expect, beforeAll, afterAll } from "bun:test";
import { createTestDatabase, closeTestDatabase } from "../../../config/test-database";
import type { PgliteDatabase } from "drizzle-orm/pglite";
import * as schema from "../../../db/schema";

// Initialize the test database BEFORE any imports that use `db`.
const testDb: PgliteDatabase<typeof schema> = await createTestDatabase();

import { mmrCalculationService } from "../../mmr-calculation.service";
import { challengeRepository } from "../../../repository/challenge.repository";
import {
  appUsers,
  challengeParticipants,
  challengeResults,
  challenges,
  matches,
  matchSides,
  mmrHistory,
  notifications,
  playerMmr,
  rankedSeasonConfigs,
  tournamentEntries,
  tournamentEntryPlayers,
  tournaments,
  user as betterAuthUser,
} from "../../../db/schema";
import { eq } from "drizzle-orm";

const ACCEPTED = new Date("2026-06-01T10:00:00Z");
const hoursAfter = (h: number) => new Date(ACCEPTED.getTime() + h * 3_600_000);

describe("Challenges in the MMR replay (integration)", () => {
  let seasonId: string;
  let challengeId: string;
  let [ann, bob] = ["", ""];
  const matchIds: string[] = [];

  async function createPlayer(name: string) {
    const suffix = `${name}-${crypto.randomUUID()}`;
    const [authUser] = await testDb
      .insert(betterAuthUser)
      .values({ id: `auth-${suffix}`, name, email: `${suffix}@example.com`, emailVerified: true })
      .returning();
    const [appUser] = await testDb
      .insert(appUsers)
      .values({ displayName: name, shortName: name.slice(0, 3), externalId: authUser.id })
      .returning();
    return appUser.id;
  }

  async function entryOf(playerId: string) {
    const [entry] = await testDb
      .insert(tournamentEntries)
      .values({ tournamentId: seasonId, entryType: "PLAYER" })
      .returning();
    await testDb.insert(tournamentEntryPlayers).values({ entryId: entry.id, playerId });
    return entry.id;
  }

  /** A finalized 1v1 of the series, Bob on position 1 to check sides are matched by player. */
  async function playGame(hours: number, annWins: boolean) {
    const [match] = await testDb
      .insert(matches)
      .values({
        tournamentId: seasonId,
        status: "finalized",
        winnerSide: annWins ? "B" : "A",
        playedAt: hoursAfter(hours),
        challengeId,
      })
      .returning();
    await testDb.insert(matchSides).values([
      { matchId: match.id, entryId: await entryOf(bob), position: 1, rank: annWins ? 2 : 1 },
      { matchId: match.id, entryId: await entryOf(ann), position: 2, rank: annWins ? 1 : 2 },
    ]);
    matchIds.push(match.id);
    await mmrCalculationService.processMatchFinalization(match.id);
    return match.id;
  }

  const historyOf = async (matchId: string) =>
    await testDb.select().from(mmrHistory).where(eq(mmrHistory.matchId, matchId));
  const mmrs = async () => {
    const rows = await testDb.select().from(playerMmr).where(eq(playerMmr.seasonId, seasonId));
    return {
      ann: rows.find((r) => r.playerId === ann)!.currentMmr,
      bob: rows.find((r) => r.playerId === bob)!.currentMmr,
    };
  };
  const cache = async () =>
    (await testDb.select().from(challengeResults).where(eq(challengeResults.challengeId, challengeId)))[0];

  beforeAll(async () => {
    [ann, bob] = [await createPlayer("Ann"), await createPlayer("Bob")];
    const [season] = await testDb
      .insert(tournaments)
      .values({
        name: `Challenge replay ${crypto.randomUUID()}`,
        mode: "ranked",
        teamMode: "flex",
        minTeamSize: 1,
        maxTeamSize: 1,
        startDate: "2026-01-01",
        endDate: "2026-12-31",
        status: "ongoing",
        createdBy: ann,
      })
      .returning();
    seasonId = season.id;
    await testDb
      .insert(rankedSeasonConfigs)
      .values({ tournamentId: seasonId, kFactor: 32, placementMatches: 0, challengeEnabled: true });
    const [challenge] = await testDb
      .insert(challenges)
      .values({
        tournamentId: seasonId,
        challengerId: ann,
        format: "bo3",
        stake: 40,
        shieldMinGain: 5,
        // Frozen when sent, between equal sides.
        stakeA: 20,
        stakeB: 20,
        winProbabilityA: 0.5,
        status: "accepted",
        respondBy: hoursAfter(48),
        acceptedAt: ACCEPTED,
        deadline: hoursAfter(24 * 14),
        quotaWeek: "2026-06-01",
      })
      .returning();
    challengeId = challenge.id;
    await testDb.insert(challengeParticipants).values([
      { challengeId, playerId: ann, side: "A", response: "accepted" },
      { challengeId, playerId: bob, side: "B", response: "accepted" },
    ]);
  });

  afterAll(async () => {
    await closeTestDatabase();
  });

  it("settles the stake on the deciding match and stays zero-sum", async () => {
    const seriesScore = async (matchId: string) => {
      const snapshot = (await challengeRepository.getSeriesSnapshots([matchId], ann)).get(matchId)!;
      return [snapshot.myWins, snapshot.opponentWins];
    };
    // Entered out of order: the earlier match still shows the score with the later one in.
    await playGame(2, false);
    expect(await seriesScore(await playGame(1, true))).toEqual([1, 1]);
    expect((await cache()).winnerSide).toBeNull();
    const decider = await playGame(3, true);

    const rows = await historyOf(decider);
    const annRow = rows.find((r) => r.playerId === ann)!;
    // Frozen when sent, between equal sides: the stake splits 20 / 20.
    expect(annRow.challengeDelta).toBe(20);
    expect(rows.find((r) => r.playerId === bob)!.challengeDelta).toBe(-20);
    const { ann: a, bob: b } = await mmrs();
    expect(a + b).toBe(2000);
    expect(await cache()).toMatchObject({ winsA: 2, winsB: 1, winnerSide: "A", deciderMatchId: decider, stakeA: 20 });

    // What the MMR animation shows under each match: the series score as it stands.
    for (const id of matchIds) expect(await seriesScore(id)).toEqual([2, 1]);
    expect((await challengeRepository.getSeriesSnapshots([decider], bob)).get(decider)).toMatchObject({
      myWins: 1,
      opponentWins: 2,
      winsToDecide: 2,
      format: "bo3",
    });

    // Both players hear the series is over, once: a replay that settles nothing new is silent.
    const completed = async () =>
      (await testDb.select().from(notifications).where(eq(notifications.challengeId, challengeId)))
        .filter((n) => n.titleKey === "notifications.CHALLENGE_COMPLETED_TITLE")
        .map((n) => n.userId)
        .sort();
    expect(await completed()).toEqual([ann, bob].sort());
    await mmrCalculationService.recalculateSeasonMmrDeterministic(seasonId);
    expect(await completed()).toHaveLength(2);
  });

  it("reopens the series when the decider is cancelled, and settles again once restored", async () => {
    const decider = matchIds[2];
    const settled = await mmrs();
    await testDb.update(matches).set({ status: "cancelled" }).where(eq(matches.id, decider));
    await mmrCalculationService.cascadeRecalculateAfterCancellation(decider, seasonId, hoursAfter(3));
    expect(await cache()).toMatchObject({ winsA: 1, winsB: 1, winnerSide: null });
    expect((await mmrs()).ann).toBeLessThan(settled.ann);

    await testDb.update(matches).set({ status: "finalized" }).where(eq(matches.id, decider));
    await mmrCalculationService.processMatchFinalization(decider);
    expect(await cache()).toMatchObject({ winnerSide: "A", deciderMatchId: decider });
    expect(await mmrs()).toEqual(settled);
  });

  it("keeps the frozen stake through a backdated match, and replays it as a full replay would", async () => {
    const cid = await createPlayer("Cid");
    // Played before the challenge was accepted: Ann's MMR moves, the stake she was shown does not.
    const [early] = await testDb
      .insert(matches)
      .values({ tournamentId: seasonId, status: "finalized", winnerSide: "A", playedAt: hoursAfter(-5) })
      .returning();
    await testDb.insert(matchSides).values([
      { matchId: early.id, entryId: await entryOf(cid), position: 1, rank: 1 },
      { matchId: early.id, entryId: await entryOf(ann), position: 2, rank: 2 },
    ]);
    await mmrCalculationService.processMatchFinalization(early.id);

    const snapshot = async () =>
      (await testDb.select().from(mmrHistory).where(eq(mmrHistory.seasonId, seasonId)))
        .map((h) => `${h.playerId}:${h.matchId}:${h.mmrAfter}:${h.challengeDelta}:${h.shieldDelta}`)
        .sort();
    const partial = { history: await snapshot(), cache: await cache(), mmrs: await mmrs() };
    expect(partial.cache.stakeA).toBe(20);

    await mmrCalculationService.recalculateSeasonMmrDeterministic(seasonId);
    expect(await snapshot()).toEqual(partial.history);
    expect(await mmrs()).toEqual(partial.mmrs);
    expect((await cache()).stakeA).toBe(partial.cache.stakeA);
  });

  it("lands on the same MMR through the deterministic season replay", async () => {
    const before = await mmrs();
    await mmrCalculationService.recalculateSeasonMmrDeterministic(seasonId);
    expect(await mmrs()).toEqual(before);
  });
});
