import { describe, it, expect, beforeAll } from "bun:test";
import { createTestDatabase } from "../../../config/test-database";
import type { PgliteDatabase } from "drizzle-orm/pglite";
import { eq } from "drizzle-orm";
import * as schema from "../../../db/schema";

// Initialize the test database BEFORE any imports that use `db`.
const testDb: PgliteDatabase<typeof schema> = await createTestDatabase();

import { ParticipantRepository } from "../../../repository/participant.repository";
import { MmrAnimationEventRepository } from "../../../repository/mmr-animation-event.repository";
import { tournamentHighlightsService } from "../../tournament-highlights.service";
import { bracketRepository } from "../../../repository/bracket.repository";
import { bracketService } from "../../bracket.service";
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

  it("gives the place of the player's team when teams are fixed", async () => {
    const admin = await seed.createUser("Admin");
    const [cid, dan, eve] = await Promise.all(["Cid", "Dan", "Eve"].map((n) => seed.createUser(n)));
    const cup = await seed.createTournament(admin, { teamMode: "static" });
    for (const id of [cid!, dan!, eve!]) await join(cup, id);
    const createTeam = async (name: string, userId: string) => {
      const [team] = await testDb
        .insert(schema.teams)
        .values({ tournamentId: cup, name, createdBy: admin })
        .returning();
      await testDb.insert(schema.teamMembers).values({ teamId: team!.id, userId });
      const [entry] = await testDb
        .insert(schema.tournamentEntries)
        .values({ tournamentId: cup, entryType: "TEAM", teamId: team!.id })
        .returning();
      return entry!.id;
    };
    const [red, blue] = [await createTeam("Red", cid!), await createTeam("Blue", dan!)];
    const match = await seed.createMatch({ tournamentId: cup, entryA: red, entryB: blue, scoreA: 1, scoreB: 5 });
    await testDb.update(schema.matches).set({ winnerSide: "B" }).where(eq(schema.matches.id, match));

    const [first] = await tournamentHighlightsService.getForPlayer(dan!);
    expect(first).toMatchObject({ tournamentId: cup, rank: 1, teamCount: 2, matchesPlayed: 1, losses: 0 });
    const [second] = await tournamentHighlightsService.getForPlayer(cid!);
    expect(second).toMatchObject({ rank: 2, teamCount: 2, losses: 1 });
    // Registered, but in no team yet: no place to show.
    expect((await tournamentHighlightsService.getForPlayer(eve!))[0]).toMatchObject({ rank: null, matchesPlayed: 0 });
  });

  it("follows a player through a bracket, up to their final place", async () => {
    const admin = await seed.createUser("Admin");
    const cup = await seed.createTournament(admin, { mode: "bracket" });
    const players = await Promise.all(["P1", "P2", "P3", "P4"].map((n) => seed.createUser(n)));
    for (const id of players) await join(cup, id);
    const at = async (playerId: string) => (await tournamentHighlightsService.getForPlayer(playerId))[0];
    expect(await at(players[0]!)).toBeUndefined();

    // Drawn by hand: generateBracket() reads outside its transaction, which the single
    // connection of the test database cannot serve.
    const config = await bracketRepository.createConfig({
      tournamentId: cup,
      bracketType: "single_elimination",
      seedingType: "random",
      totalParticipants: 4,
      roundsCount: 2,
      hasBronzeMatch: false,
    });
    const [semis, final] = await bracketRepository.createRounds(
      ["SEMI_FINALS", "FINAL"].map((key, i) => ({
        bracketConfigId: config!.id,
        roundNumber: i,
        roundName: key,
        roundNameKey: key,
        translationParams: null,
        bracketType: "winners" as const,
        matchesCount: 2 - i,
      })),
    );
    const addMatch = async (
      bracketRoundId: string,
      matchNumber: number,
      playerIds: string[],
      winnerToMatchId?: string,
    ) => {
      const [match] = await testDb
        .insert(schema.matches)
        .values({ tournamentId: cup, status: "scheduled", playedAt: new Date() })
        .returning();
      for (const [i, id] of playerIds.entries()) {
        const entryId = await seed.createEntry(cup, [id]);
        await testDb.insert(schema.matchSides).values({ matchId: match!.id, entryId, position: i + 1 });
      }
      await bracketRepository.createMatchMetadata({
        matchId: match!.id,
        bracketRoundId,
        matchNumber,
        winnerToMatchId,
        isByeMatch: false,
      });
      return match!.id;
    };
    const finalMatch = await addMatch(final!.id, 0, []);
    await addMatch(semis!.id, 0, players.slice(0, 2), finalMatch);
    await addMatch(semis!.id, 1, players.slice(2), finalMatch);

    expect(await at(players[0]!)).toMatchObject({
      rank: null,
      matchesPlayed: 0,
      bracketStage: { status: "playing", round: { roundNameKey: "SEMI_FINALS" } },
    });

    /** Plays every match of a round, side 1 winning; returns [winner, loser] of each. */
    const playRound = async (key: string) => {
      const data = await bracketService.getBracketData(cup);
      const results: [string, string][] = [];
      for (const { match } of data!.matches.filter((m) => m.round.roundNameKey === key)) {
        for (const side of match.sides) {
          await testDb.update(schema.matchSides).set({ rank: side.position }).where(eq(schema.matchSides.id, side.id));
        }
        await testDb
          .update(schema.matches)
          .set({ status: "finalized", winnerSide: "A" })
          .where(eq(schema.matches.id, match.id));
        await bracketService.advanceWinnerToNextRound(match.id);
        await bracketService.advanceLoserToNextRound(match.id);
        const idAt = (position: number) =>
          match.sides.find((s) => s.position === position)!.entry!.players[0]!.playerId;
        results.push([idAt(1), idAt(2)]);
      }
      return results;
    };

    const [[semiWinner, semiLoser]] = (await playRound("SEMI_FINALS")) as [[string, string]];
    expect((await at(semiWinner))?.bracketStage).toMatchObject({
      status: "playing",
      round: { roundNameKey: "FINAL" },
    });
    expect((await at(semiLoser))?.bracketStage).toMatchObject({
      status: "eliminated",
      round: { roundNameKey: "SEMI_FINALS" },
    });

    const [[winner, runnerUp]] = (await playRound("FINAL")) as [[string, string]];
    expect(await at(winner)).toMatchObject({ rank: 1, matchesPlayed: 2, losses: 0, bracketStage: null });
    expect(await at(runnerUp)).toMatchObject({ rank: 2, losses: 1, bracketStage: null });
  });

  it("counts per season the matches whose rating change is still unseen", async () => {
    const [seen] = await events.bulkUpsert([event(ann, matchA), event(ann, matchB), event(bob, matchA)]);
    expect((await events.countPendingMatchesBySeason(ann, [season])).get(season)).toBe(2);

    await events.markViewed([seen!.id], ann);
    expect((await events.countPendingMatchesBySeason(ann, [season])).get(season)).toBe(1);
    expect(await events.countPendingMatchesBySeason(ann, [])).toEqual(new Map());
  });
});
