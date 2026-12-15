import { db } from "../config/database";
import { championshipRoundRepository } from "../repository/championship-round.repository";
import { matchRepository } from "../repository/match.repository";
import { entryRepository } from "../repository/entry.repository";
import { participantRepository } from "../repository/participant.repository";
import { teamRepository } from "../repository/team.repository";
import { tournamentService } from "./tournament.service";
import { standingsService } from "./standings.service";
import { notificationService } from "./notification.service";
import { logger } from "../utils/logger";
import { shuffled } from "../utils/random";
import {
  defaultSwissRounds,
  pairKey,
  roundRobinSchedule,
  swissPairings,
  type DrawnRound,
} from "./championship-pairing";
import { BadRequestError, ConflictError, ErrorCode, ForbiddenError, NotFoundError } from "../types/errors";
import {
  resolveChampionshipConfig,
  type ChampionshipConfig,
  type ChampionshipRoundsResponse,
} from "@skol-arena/shared";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Tournament = NonNullable<Awaited<ReturnType<typeof matchRepository.getTournament>>>;

interface PairedTournament {
  tournament: Tournament;
  config: ChampionshipConfig;
}

const DAY_MS = 24 * 60 * 60 * 1000;

interface EntryKey {
  /** Id of the entry's standings row: the player in flex, the team in static. */
  key: string;
  entryId: string;
}

/**
 * Rounds of a championship that draws its matches: the whole schedule at once for a
 * round robin, one round at a time for a Swiss system. The matches are ordinary
 * scheduled matches; only their line-ups come from here.
 */
export class ChampionshipRoundService {
  async list(tournamentId: string): Promise<ChampionshipRoundsResponse> {
    const { tournament, config } = await this.loadPaired(tournamentId);
    const rounds = await championshipRoundRepository.listWithMatches(tournamentId);
    const entryCount = await this.countEntries(tournament);
    const hasResult = await championshipRoundRepository.hasEnteredResult(tournamentId);
    return {
      rounds: rounds.map((r) => ({
        id: r.id,
        roundNumber: r.roundNumber,
        byeEntry: r.byeEntry ?? null,
        matches: r.matches.map((m) => m.match),
      })) as unknown as ChampionshipRoundsResponse["rounds"],
      plannedRounds: this.plannedRounds(config, entryCount),
      canGenerate: await this.canGenerate(tournament, config, rounds.length, entryCount),
      canReset: rounds.length > 0 && !hasResult,
    };
  }

  /** Draws the schedule (round robin) or the next round (Swiss). */
  async generate(tournamentId: string, userId: string): Promise<void> {
    await this.checkCanManage(tournamentId, userId);
    const paired = await this.loadPaired(tournamentId);
    if (!["open", "ongoing"].includes(paired.tournament.status)) {
      throw new BadRequestError(ErrorCode.TOURNAMENT_INVALID_STATUS);
    }
    await this.drawNext(paired);
  }

  /** Wipes every round and its matches, as long as no result was entered. */
  async reset(tournamentId: string, userId: string): Promise<void> {
    await this.checkCanManage(tournamentId, userId);
    await this.loadPaired(tournamentId);
    if (await championshipRoundRepository.hasEnteredResult(tournamentId)) {
      throw new ConflictError(ErrorCode.PAIRING_ROUNDS_ALREADY_PLAYED);
    }
    const rounds = await championshipRoundRepository.listWithMatches(tournamentId);
    for (const match of rounds.flatMap((r) => r.matches)) {
      await notificationService.deleteActionsByMatchId(match.matchId);
    }
    await db.transaction((tx) => championshipRoundRepository.deleteAll(tournamentId, tx));
  }

  /**
   * Swiss with auto-advance: the last result of a round draws the next one. A failure
   * here must not undo the finalization that triggered it, so it is only logged; two
   * finalizations racing collide on the (tournament, round) unique key and one loses.
   */
  async onMatchFinalized(tournamentId: string): Promise<void> {
    const tournament = await matchRepository.getTournament(tournamentId);
    const config = tournament?.championshipConfig;
    if (tournament?.mode !== "championship" || config?.pairingFormat !== "swiss" || !config.swissAutoAdvance) return;
    const paired = { tournament, config: resolveChampionshipConfig(config) };
    const roundCount = await championshipRoundRepository.countRounds(tournamentId);
    const entryCount = await this.countEntries(tournament);
    if (roundCount === 0 || !(await this.canGenerate(tournament, paired.config, roundCount, entryCount))) return;
    try {
      await this.drawNext(paired);
    } catch (error) {
      logger.warn({ err: error, tournamentId }, "Swiss auto-advance skipped");
    }
  }

  // ── Drawing ──────────────────────────────────────────────────────────

  /**
   * Reads happen before the transaction, writes inside: the repositories read through
   * the shared pool, which a transaction holding the only connection would starve.
   */
  private async drawNext({ tournament, config }: PairedTournament): Promise<void> {
    const entries = await this.resolveEntries(tournament);
    if (entries.length < 2) {
      throw new BadRequestError(ErrorCode.INSUFFICIENT_PARTICIPANTS, { min: 2, current: entries.length });
    }
    const entryIds = entries.map((e) => e.entryId);

    if (config.pairingFormat === "round_robin") {
      if ((await championshipRoundRepository.countRounds(tournament.id)) > 0) {
        throw new ConflictError(ErrorCode.PAIRING_ROUNDS_ALREADY_DRAWN);
      }
      const schedule = roundRobinSchedule(shuffled(entryIds), config.doubleRoundRobin);
      await db.transaction(async (tx) => {
        for (const [i, round] of schedule.entries()) {
          await this.storeRound(tournament, round, i + 1, this.spreadDate(tournament, i, schedule.length), tx);
        }
      });
      return;
    }

    const roundCount = await this.checkSwissCanAdvance(tournament.id, config, entries.length);
    const round = await this.drawSwissRound(tournament, entries, roundCount);
    await db.transaction((tx) =>
      this.storeRound(tournament, round, roundCount + 1, this.clampDate(tournament, new Date()), tx),
    );
  }

  /** The number of rounds already drawn, once it is clear another one may follow. */
  private async checkSwissCanAdvance(
    tournamentId: string,
    config: ChampionshipConfig,
    entryCount: number,
  ): Promise<number> {
    const history = await championshipRoundRepository.listHistory(tournamentId);
    if (history.length >= this.plannedRounds(config, entryCount)) {
      throw new ConflictError(ErrorCode.PAIRING_ROUNDS_EXHAUSTED);
    }
    const current = history[history.length - 1];
    if (current && (await championshipRoundRepository.countOpenMatchesInRound(current.id)) > 0) {
      throw new ConflictError(ErrorCode.PAIRING_ROUND_NOT_COMPLETE);
    }
    return history.length;
  }

  /** Round 1 is drawn at random; later rounds pair entries on equal records, no rematch. */
  private async drawSwissRound(tournament: Tournament, entries: EntryKey[], roundCount: number): Promise<DrawnRound> {
    const entryIds = entries.map((e) => e.entryId);
    if (roundCount === 0) return swissPairings(shuffled(entryIds), new Set(), new Set());

    const history = await championshipRoundRepository.listHistory(tournament.id);
    const played = new Set<string>();
    for (const { match } of history.flatMap((r) => r.matches)) {
      if (match.status === "cancelled" || match.sides.length < 2) continue;
      played.add(pairKey(match.sides[0].entryId, match.sides[1].entryId));
    }
    const hadBye = new Set(history.map((r) => r.byeEntryId).filter((id): id is string => id !== null));
    return swissPairings(await this.rankEntries(tournament, entries), played, hadBye);
  }

  /** Entry ids best first, by the official standings (rows are players in flex, teams in static). */
  private async rankEntries(tournament: Tournament, entries: EntryKey[]): Promise<string[]> {
    const entryByKey = new Map(entries.map((e) => [e.key, e.entryId]));
    const { standings } = await standingsService.getOfficialStandings(tournament.id);
    const ranked = standings.map((row) => entryByKey.get(row.id)).filter((id): id is string => !!id);
    const rankedSet = new Set(ranked);
    return [...ranked, ...entries.map((e) => e.entryId).filter((id) => !rankedSet.has(id))];
  }

  private async storeRound(tournament: Tournament, round: DrawnRound, roundNumber: number, playedAt: Date, tx: Tx) {
    const matchIds: string[] = [];
    for (const pair of round.pairs) {
      matchIds.push(await matchRepository.insertScheduled(tournament.id, playedAt, pair, tx));
    }
    await championshipRoundRepository.createRound(
      { tournamentId: tournament.id, roundNumber, byeEntryId: round.bye, matchIds },
      tx,
    );
  }

  // ── Entries ──────────────────────────────────────────────────────────

  /**
   * The fixed entries of the competition, created on the fly like a bracket does: a
   * static team with members, or an active player when every team is a single player.
   * `key` is what identifies the entry's standings row.
   */
  private async resolveEntries(tournament: Tournament): Promise<EntryKey[]> {
    const entries: EntryKey[] = [];
    if (tournament.teamMode === "static") {
      for (const team of await teamRepository.getByTournament(tournament.id)) {
        if (team.members.length === 0) continue;
        const entry = await entryRepository.getOrCreateForMatch(tournament.id, team.id);
        entries.push({ key: team.id, entryId: entry!.id });
      }
      return entries;
    }
    for (const participant of await participantRepository.findTournamentParticipants(tournament.id)) {
      const entry = await entryRepository.getOrCreateForMatch(tournament.id, undefined, [participant.userId]);
      entries.push({ key: participant.userId, entryId: entry!.id });
    }
    return entries;
  }

  /** How many entries a draw would pair, without creating any. */
  private async countEntries(tournament: Tournament): Promise<number> {
    if (tournament.teamMode !== "static") return await participantRepository.countActiveParticipants(tournament.id);
    const teams = await teamRepository.getByTournament(tournament.id);
    return teams.filter((team) => team.members.length > 0).length;
  }

  // ── Rules ────────────────────────────────────────────────────────────

  private plannedRounds(config: ChampionshipConfig, entryCount: number): number {
    if (config.pairingFormat === "swiss") return config.swissRounds ?? defaultSwissRounds(entryCount);
    const legs = config.doubleRoundRobin ? 2 : 1;
    const perLeg = entryCount < 2 ? 0 : entryCount % 2 === 0 ? entryCount - 1 : entryCount;
    return perLeg * legs;
  }

  private async canGenerate(
    tournament: Tournament,
    config: ChampionshipConfig,
    roundCount: number,
    entryCount: number,
  ): Promise<boolean> {
    if (!["open", "ongoing"].includes(tournament.status) || entryCount < 2) return false;
    if (config.pairingFormat === "round_robin") return roundCount === 0;
    if (roundCount >= this.plannedRounds(config, entryCount)) return false;
    if (roundCount === 0) return true;
    const history = await championshipRoundRepository.listHistory(tournament.id);
    return (await championshipRoundRepository.countOpenMatchesInRound(history[history.length - 1].id)) === 0;
  }

  private async loadPaired(tournamentId: string): Promise<PairedTournament> {
    const tournament = await matchRepository.getTournament(tournamentId);
    if (!tournament) throw new NotFoundError(ErrorCode.TOURNAMENT_NOT_FOUND);
    const config = resolveChampionshipConfig(tournament.championshipConfig);
    if (tournament.mode !== "championship" || config.pairingFormat === "free") {
      throw new BadRequestError(ErrorCode.PAIRING_FORMAT_FREE);
    }
    return { tournament, config };
  }

  private async checkCanManage(tournamentId: string, userId: string): Promise<void> {
    if (!(await tournamentService.canManageTournament(tournamentId, userId))) {
      throw new ForbiddenError(ErrorCode.INSUFFICIENT_PERMISSIONS);
    }
  }

  /** Round `index` of `total`, spread evenly from the start date to the end date. */
  private spreadDate(tournament: Tournament, index: number, total: number): Date {
    const start = new Date(tournament.startDate).getTime();
    const end = new Date(tournament.endDate).getTime();
    const step = total > 1 ? (end - start) / (total - 1) : 0;
    return this.clampDate(tournament, new Date(start + Math.max(step, 0) * index));
  }

  /** Inside the competition's dates, the end day included. */
  private clampDate(tournament: Tournament, date: Date): Date {
    const start = new Date(tournament.startDate);
    const end = new Date(new Date(tournament.endDate).getTime() + DAY_MS - 1);
    if (date < start) return start;
    return date > end ? end : date;
  }
}

export const championshipRoundService = new ChampionshipRoundService();
