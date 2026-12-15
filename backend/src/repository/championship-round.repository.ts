import { and, eq, inArray, notInArray } from "drizzle-orm";
import { db } from "../config/database";
import { championshipRoundMatches, championshipRounds, matches } from "../db/schema";
import { ENTERED_MATCH_STATUSES } from "@skol-arena/shared";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const ENTRY_WITH = { team: true, players: { with: { player: true } } } as const;

/** Statuses that close a match for the round: a result was kept, or the match was dropped. */
const CLOSED_STATUSES = ["finalized", "cancelled"] as const;

export class ChampionshipRoundRepository {
  /** Every round with its matches (sides, entries, result) and its bye, first round first. */
  async listWithMatches(tournamentId: string) {
    return await db.query.championshipRounds.findMany({
      where: eq(championshipRounds.tournamentId, tournamentId),
      orderBy: (r, { asc }) => [asc(r.roundNumber)],
      with: {
        byeEntry: { with: ENTRY_WITH },
        matches: {
          with: { match: { with: { sides: { with: { entry: { with: ENTRY_WITH } } }, result: true } } },
        },
      },
    });
  }

  /** Rounds and their bare match line-ups: what a Swiss draw needs to avoid rematches. */
  async listHistory(tournamentId: string, tx: Tx | typeof db = db) {
    return await tx.query.championshipRounds.findMany({
      where: eq(championshipRounds.tournamentId, tournamentId),
      orderBy: (r, { asc }) => [asc(r.roundNumber)],
      with: {
        matches: { with: { match: { columns: { status: true }, with: { sides: { columns: { entryId: true } } } } } },
      },
    });
  }

  async createRound(
    data: { tournamentId: string; roundNumber: number; byeEntryId: string | null; matchIds: string[] },
    tx: Tx,
  ): Promise<void> {
    const [round] = await tx
      .insert(championshipRounds)
      .values({ tournamentId: data.tournamentId, roundNumber: data.roundNumber, byeEntryId: data.byeEntryId })
      .returning();
    if (data.matchIds.length > 0) {
      await tx
        .insert(championshipRoundMatches)
        .values(data.matchIds.map((matchId) => ({ matchId, roundId: round.id })));
    }
  }

  /** Number of a round's matches still open: neither finalized nor cancelled. */
  async countOpenMatchesInRound(roundId: string, tx: Tx | typeof db = db): Promise<number> {
    const rows = await tx
      .select({ id: matches.id })
      .from(championshipRoundMatches)
      .innerJoin(matches, eq(matches.id, championshipRoundMatches.matchId))
      .where(and(eq(championshipRoundMatches.roundId, roundId), notInArray(matches.status, [...CLOSED_STATUSES])));
    return rows.length;
  }

  /** Whether any drawn match already carries a result (entered, disputed or finalized). */
  async hasEnteredResult(tournamentId: string, tx: Tx | typeof db = db): Promise<boolean> {
    const rows = await tx
      .select({ id: matches.id })
      .from(championshipRoundMatches)
      .innerJoin(championshipRounds, eq(championshipRounds.id, championshipRoundMatches.roundId))
      .innerJoin(matches, eq(matches.id, championshipRoundMatches.matchId))
      .where(
        and(eq(championshipRounds.tournamentId, tournamentId), inArray(matches.status, [...ENTERED_MATCH_STATUSES])),
      )
      .limit(1);
    return rows.length > 0;
  }

  async countRounds(tournamentId: string, tx: Tx | typeof db = db): Promise<number> {
    const rows = await tx
      .select({ id: championshipRounds.id })
      .from(championshipRounds)
      .where(eq(championshipRounds.tournamentId, tournamentId));
    return rows.length;
  }

  /** Entries that already sat a round out, once per bye. */
  async listByes(tournamentId: string): Promise<string[]> {
    const rows = await db
      .select({ byeEntryId: championshipRounds.byeEntryId })
      .from(championshipRounds)
      .where(eq(championshipRounds.tournamentId, tournamentId));
    return rows.map((r) => r.byeEntryId).filter((id): id is string => id !== null);
  }

  /** Entries that sat a round out, once per bye, with what identifies their standings row. */
  async listByeEntries(tournamentId: string): Promise<{ teamId: string | null; playerIds: string[] }[]> {
    const rounds = await db.query.championshipRounds.findMany({
      where: eq(championshipRounds.tournamentId, tournamentId),
      columns: {},
      with: { byeEntry: { columns: { teamId: true }, with: { players: { columns: { playerId: true } } } } },
    });
    return rounds.flatMap((r) =>
      r.byeEntry ? [{ teamId: r.byeEntry.teamId, playerIds: r.byeEntry.players.map((p) => p.playerId) }] : [],
    );
  }

  /** Drops every round with its matches (the round links go with the matches). */
  async deleteAll(tournamentId: string, tx: Tx): Promise<void> {
    const linked = await tx
      .select({ matchId: championshipRoundMatches.matchId })
      .from(championshipRoundMatches)
      .innerJoin(championshipRounds, eq(championshipRounds.id, championshipRoundMatches.roundId))
      .where(eq(championshipRounds.tournamentId, tournamentId));
    const matchIds = linked.map((r) => r.matchId);
    if (matchIds.length > 0) await tx.delete(matches).where(inArray(matches.id, matchIds));
    await tx.delete(championshipRounds).where(eq(championshipRounds.tournamentId, tournamentId));
  }
}

export const championshipRoundRepository = new ChampionshipRoundRepository();
