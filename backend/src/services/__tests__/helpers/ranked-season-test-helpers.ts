import type { PgliteDatabase } from "drizzle-orm/pglite";
import * as schema from "../../../db/schema";

type TestDb = PgliteDatabase<typeof schema>;
type Role = (typeof schema.userRoleEnum.enumValues)[number];

const unique = () => `${Date.now()}-${Math.random().toString(16).slice(2)}`;

export async function seedPlayer(db: TestDb, name: string, role: Role = "player"): Promise<string> {
  const suffix = `${name}-${unique()}`;
  const [authUser] = await db
    .insert(schema.user)
    .values({ id: `auth-${suffix}`, name, email: `${suffix}@example.com`, emailVerified: true })
    .returning();
  const [appUser] = await db
    .insert(schema.appUsers)
    .values({
      displayName: `${name} Fullname`,
      shortName: name.slice(0, 3).toUpperCase(),
      externalId: authUser.id,
      role,
    })
    .returning();
  return appUser.id;
}

interface SeasonOptions {
  createdBy: string;
  startDate?: string;
  disciplineId?: string;
  organizationId?: string;
}

/**
 * A finished 1v1 ranked season, with `play` recording finalized duels one hour apart
 * and the MMR history the rules facts are read from.
 */
export async function seedRankedSeason(db: TestDb, options: SeasonOptions) {
  const startDate = options.startDate ?? "2026-01-01";
  const [season] = await db
    .insert(schema.tournaments)
    .values({
      name: `Season ${startDate} ${unique()}`,
      mode: "ranked",
      teamMode: "flex",
      minTeamSize: 1,
      maxTeamSize: 1,
      startDate,
      endDate: "2026-12-31",
      status: "finished",
      createdBy: options.createdBy,
      disciplineId: options.disciplineId,
      organizationId: options.organizationId,
    })
    .returning();
  await db.insert(schema.rankedSeasonConfigs).values({ tournamentId: season.id });

  let cursor = new Date(`${startDate}T10:00:00Z`).getTime();
  const states = new Map<string, { mmr: number; wins: number; losses: number; played: number }>();

  async function addSide(matchId: string, playerId: string, opponentId: string, won: boolean) {
    const [entry] = await db
      .insert(schema.tournamentEntries)
      .values({ tournamentId: season.id, entryType: "PLAYER" })
      .returning();
    await db.insert(schema.tournamentEntryPlayers).values({ entryId: entry.id, playerId });
    await db
      .insert(schema.matchSides)
      .values({ matchId, entryId: entry.id, position: won ? 1 : 2, score: won ? 10 : 6 });

    const before = states.get(playerId) ?? { mmr: 1000, wins: 0, losses: 0, played: 0 };
    const delta = won ? 20 : -20;
    const after = {
      mmr: before.mmr + delta,
      wins: won ? before.wins + 1 : 0,
      losses: won ? 0 : before.losses + 1,
      played: before.played + 1,
    };
    states.set(playerId, after);
    await db.insert(schema.mmrHistory).values({
      seasonId: season.id,
      playerId,
      matchId,
      mmrBefore: before.mmr,
      mmrAfter: after.mmr,
      mmrDelta: delta,
      kEffective: 32,
      opponentAvgMmr: states.get(opponentId)?.mmr ?? 1000,
      outcome: won ? "win" : "loss",
      winStreakAfter: after.wins,
      lossStreakAfter: after.losses,
      matchesPlayedAfter: after.played,
    });
  }

  /** `winner` beats `loser` 10-6. */
  async function play(winner: string, loser: string): Promise<string> {
    cursor += 3_600_000;
    const [match] = await db
      .insert(schema.matches)
      .values({
        tournamentId: season.id,
        status: "finalized",
        winnerSide: "A",
        playedAt: new Date(cursor),
        createdBy: options.createdBy,
      })
      .returning();
    await addSide(match.id, winner, loser, true);
    await addSide(match.id, loser, winner, false);
    return match.id;
  }

  return { id: season.id, name: season.name, play };
}
