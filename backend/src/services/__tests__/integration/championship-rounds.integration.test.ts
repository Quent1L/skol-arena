import { describe, it, expect, beforeAll, afterAll, afterEach } from "bun:test";
import { createTestDatabase, closeTestDatabase } from "../../../config/test-database";
import type { PgliteDatabase } from "drizzle-orm/pglite";
import * as schema from "../../../db/schema";

// Initialize the test database BEFORE any imports that use `db`.
const testDb: PgliteDatabase<typeof schema> = await createTestDatabase();

import { championshipRoundService } from "../../championship-round.service";
import { matchService } from "../../match.service";
import { standingsService } from "../../standings.service";
import { tournamentService } from "../../tournament.service";
import {
  tournaments,
  appUsers,
  user as betterAuthUser,
  tournamentParticipants,
  championshipConfigs,
  championshipRounds,
  matches,
} from "../../../db/schema";
import { eq } from "drizzle-orm";
import { insertTournamentConfigs } from "../helpers/tournament-config-test-helpers";
import { BadRequestError, ConflictError } from "../../../types/errors";
import type { ChampionshipConfig } from "@skol-arena/shared";

async function createUser(label: string, role: "player" | "super_admin" = "player") {
  const id = `${label}-${crypto.randomUUID()}`;
  await testDb.insert(betterAuthUser).values({ id, name: label, email: `${id}@example.com`, emailVerified: true });
  const [user] = await testDb
    .insert(appUsers)
    .values({ displayName: label, shortName: label.slice(0, 5), externalId: id, role })
    .returning();
  return user.id;
}

describe("Championship rounds", () => {
  let adminId: string;
  let players: string[];
  const created: string[] = [];

  async function createChampionship(
    championship: Partial<ChampionshipConfig>,
    playerCount: number,
    validationMode: "strict" | "none" = "strict",
  ) {
    const today = new Date().toISOString().split("T")[0];
    const nextMonth = new Date(Date.now() + 30 * 86_400_000).toISOString().split("T")[0];
    const [tournament] = await testDb
      .insert(tournaments)
      .values({
        name: `Rounds ${crypto.randomUUID()}`,
        mode: "championship",
        teamMode: "flex",
        minTeamSize: 1,
        maxTeamSize: 1,
        allowDraw: true,
        scoreEnabled: true,
        startDate: today,
        endDate: nextMonth,
        status: "ongoing",
        validationMode,
        createdBy: adminId,
      })
      .returning();
    created.push(tournament.id);
    await insertTournamentConfigs(testDb, tournament.id, { championship });
    await testDb
      .insert(tournamentParticipants)
      .values(players.slice(0, playerCount).map((userId) => ({ tournamentId: tournament.id, userId })));
    return tournament.id;
  }

  /** Side A reports a win in every match of the latest round, then the admin finalizes it. */
  async function playLatestRound(tournamentId: string) {
    const { rounds } = await championshipRoundService.list(tournamentId);
    for (const match of rounds[rounds.length - 1].matches) {
      const reporter = match.sides!.find((s) => s.position === 1)!.entry!.players[0].playerId;
      await matchService.reportMatchResult(match.id, { scoreA: 2, scoreB: 0 }, reporter);
      await matchService.finalizeMatch(match.id, { finalizationReason: "admin_override" }, adminId);
    }
  }

  beforeAll(async () => {
    adminId = await createUser("Admin", "super_admin");
    players = await Promise.all(["Alice", "Bob", "Carol", "Dan", "Eve"].map((n) => createUser(n)));
  });

  afterEach(async () => {
    for (const id of created.splice(0)) await testDb.delete(tournaments).where(eq(tournaments.id, id));
  });

  afterAll(async () => {
    await closeTestDatabase();
  });

  it("draws a whole round robin at once, every pair exactly once", async () => {
    const id = await createChampionship({ pairingFormat: "round_robin" }, 4);
    await championshipRoundService.generate(id, adminId);

    const { rounds, plannedRounds, canGenerate, canReset } = await championshipRoundService.list(id);
    expect(rounds).toHaveLength(3);
    expect(plannedRounds).toBe(3);
    expect(canGenerate).toBe(false);
    expect(canReset).toBe(true);
    const pairs = rounds.flatMap((r) =>
      r.matches.map((m) =>
        m
          .sides!.map((s) => s.entryId)
          .sort()
          .join("|"),
      ),
    );
    expect(new Set(pairs).size).toBe(6);
    await expect(championshipRoundService.generate(id, adminId)).rejects.toBeInstanceOf(ConflictError);
  });

  it("refuses a free match and a reset once a result is in", async () => {
    const id = await createChampionship({ pairingFormat: "round_robin" }, 4);
    await championshipRoundService.generate(id, adminId);

    const free = matchService.createMatch(
      {
        tournamentId: id,
        sides: [
          { position: 1, playerIds: [players[0]] },
          { position: 2, playerIds: [players[1]] },
        ],
      },
      adminId,
    );
    await expect(free).rejects.toBeInstanceOf(BadRequestError);

    await playLatestRound(id);
    await expect(championshipRoundService.reset(id, adminId)).rejects.toBeInstanceOf(ConflictError);
  });

  it("advances a Swiss system by itself and pays the bye a win's points", async () => {
    const id = await createChampionship({ pairingFormat: "swiss", swissRounds: 2, swissAutoAdvance: true }, 5);
    await championshipRoundService.generate(id, adminId);
    let state = await championshipRoundService.list(id);
    expect(state.rounds[0].matches).toHaveLength(2);
    expect(state.rounds[0].byeEntry).not.toBeNull();
    await expect(championshipRoundService.generate(id, adminId)).rejects.toBeInstanceOf(ConflictError);

    await playLatestRound(id);
    state = await championshipRoundService.list(id);
    expect(state.rounds).toHaveLength(2);
    const firstBye = state.rounds[0].byeEntry!.players[0].playerId;
    expect(state.rounds[1].byeEntry!.players[0].playerId).not.toBe(firstBye);

    const { standings } = await standingsService.getOfficialStandings(id);
    expect(standings.find((row) => row.id === firstBye)!.points).toBe(3);

    await playLatestRound(id);
    expect((await championshipRoundService.list(id)).canGenerate).toBe(false);
    await expect(championshipRoundService.generate(id, adminId)).rejects.toBeInstanceOf(ConflictError);
  });

  it("counts a drawn match the organizer completes at once when results need no validation", async () => {
    const id = await createChampionship({ pairingFormat: "swiss", swissRounds: 2, swissAutoAdvance: true }, 4, "none");
    await championshipRoundService.generate(id, adminId);

    const { rounds } = await championshipRoundService.list(id);
    for (const match of rounds[0].matches) {
      const playedAt = new Date().toISOString();
      await matchService.updateMatch(
        match.id,
        { playedAt, status: "reported", scoreA: 3, scoreB: 1, winnerPosition: 1 },
        adminId,
      );
      expect((await matchService.getMatchById(match.id)).status).toBe("finalized");
    }
    expect((await championshipRoundService.list(id)).rounds).toHaveLength(2);
  });

  it("waits for the admin when auto-advance is off", async () => {
    const id = await createChampionship({ pairingFormat: "swiss", swissRounds: 2 }, 4);
    await championshipRoundService.generate(id, adminId);
    await playLatestRound(id);
    expect(await testDb.select().from(championshipRounds).where(eq(championshipRounds.tournamentId, id))).toHaveLength(
      1,
    );
    expect((await championshipRoundService.list(id)).canGenerate).toBe(true);
  });

  it("wipes the rounds and their matches on reset", async () => {
    const id = await createChampionship({ pairingFormat: "swiss" }, 4);
    await championshipRoundService.generate(id, adminId);
    await championshipRoundService.reset(id, adminId);
    expect(await testDb.select().from(matches).where(eq(matches.tournamentId, id))).toHaveLength(0);
  });

  it("locks the format once rounds exist and refuses teams recomposed every match", async () => {
    const id = await createChampionship({ pairingFormat: "swiss" }, 4);
    await championshipRoundService.generate(id, adminId);
    const reshape = tournamentService.updateTournament(id, adminId, { championshipConfig: { pairingFormat: "free" } });
    await expect(reshape).rejects.toBeInstanceOf(ConflictError);

    await testDb
      .update(championshipConfigs)
      .set({ pairingFormat: "free" })
      .where(eq(championshipConfigs.tournamentId, id));
    await testDb.delete(championshipRounds).where(eq(championshipRounds.tournamentId, id));
    const widen = tournamentService.updateTournament(id, adminId, {
      maxTeamSize: 2,
      championshipConfig: { pairingFormat: "round_robin" },
    });
    await expect(widen).rejects.toBeInstanceOf(BadRequestError);
  });
});
