import { describe, it, expect, beforeAll } from "bun:test";
import { createTestDatabase } from "../../../config/test-database";
import type { PgliteDatabase } from "drizzle-orm/pglite";
import * as schema from "../../../db/schema";

// Initialize the test database BEFORE any imports that use `db`.
const testDb: PgliteDatabase<typeof schema> = await createTestDatabase();

import { ParticipantRepository } from "../../../repository/participant.repository";
import { MmrAnimationEventRepository } from "../../../repository/mmr-animation-event.repository";
import { makeSeeder } from "../helpers/db-seed";

const participants = new ParticipantRepository();
const events = new MmrAnimationEventRepository();
const seed = makeSeeder(testDb);

describe("tournament highlights queries (integration)", () => {
  let ann: string;
  let bob: string;
  let live: string;
  let season: string;
  let finished: string;
  let left: string;
  let matchA: string;
  let matchB: string;

  const join = (tournamentId: string, userId: string, status: "active" | "withdrawn" = "active") =>
    testDb.insert(schema.tournamentParticipants).values({ tournamentId, userId, status });

  const event = (playerId: string, matchId: string) => ({
    playerId,
    seasonId: season,
    matchId,
    eventType: "official" as const,
    reason: "match_finalized" as const,
    mmrBefore: 1000,
    mmrAfter: 1020,
    mmrDelta: 20,
    displayDelta: 20,
    tierBeforeLevel: 1,
    tierAfterLevel: 1,
    tierBeforeName: "Bronze",
    tierAfterName: "Bronze",
    rankChanged: false,
  });

  beforeAll(async () => {
    const admin = await seed.createUser("Admin");
    ann = await seed.createUser("Ann");
    bob = await seed.createUser("Bob");
    live = await seed.createTournament(admin);
    season = await seed.createTournament(admin, { mode: "ranked" });
    finished = await seed.createTournament(admin, { status: "finished" });
    left = await seed.createTournament(admin);
    await join(live, ann);
    await join(season, ann);
    await join(finished, ann);
    await join(left, ann, "withdrawn");
    const [eA, eB] = await Promise.all([seed.createEntry(season, [ann]), seed.createEntry(season, [bob])]);
    matchA = await seed.createMatch({ tournamentId: season, entryA: eA, entryB: eB });
    matchB = await seed.createMatch({ tournamentId: season, entryA: eA, entryB: eB });
  });

  it("lists only the running tournaments the player is still in", async () => {
    const rows = await participants.findLiveParticipations(ann);
    expect(rows.map((r) => r.id).sort()).toEqual([live, season].sort());
  });

  it("counts per season the matches whose rating change is still unseen", async () => {
    const [seen] = await events.bulkUpsert([event(ann, matchA), event(ann, matchB), event(bob, matchA)]);
    expect((await events.countPendingMatchesBySeason(ann, [season])).get(season)).toBe(2);

    await events.markViewed([seen!.id], ann);
    expect((await events.countPendingMatchesBySeason(ann, [season])).get(season)).toBe(1);
    expect(await events.countPendingMatchesBySeason(ann, [])).toEqual(new Map());
  });
});
