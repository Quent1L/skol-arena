import { db } from "../config/database";
import { eq, and, inArray, notInArray, gt, gte } from "drizzle-orm";
import { matches, matchSides, tournamentEntries, tournamentEntryPlayers } from "../db/schema";
import { playerMmrRepository } from "../repository/player-mmr.repository";
import type { CreateMmrHistoryData } from "../repository/player-mmr.repository";
import { mmrSeedRepository } from "../repository/mmr-seed.repository";
import { rankedSeasonRepository } from "../repository/ranked-season.repository";
import type { MmrAnimationEventReason, MmrHistoryOutcome } from "@skol-arena/shared";
import {
  indexRulesetOutcomes,
  resolveRulesetInteractionMode,
  resolveStoredRanks,
  sideOutcome,
  RULESET_OUTCOME_DEFAULTS,
  MIN_MMR,
  type RulesetOutcomeType,
  type TeamInteractionMode,
} from "@skol-arena/shared/types/index";
import { tournamentRulesetService } from "./tournament-ruleset.service";
import { ChallengeLedger } from "./challenge-ledger";
import type { PlayerSettlement } from "./challenge-settlement";
import { syncChallengeResults } from "./challenge-replay-sync";
import { challengeRepository } from "../repository/challenge.repository";
import { BadRequestError, ErrorCode, NotFoundError } from "../types/errors";
import {
  calculateMultiSideMmr,
  toEnginePlayers,
  type EnginePlayer,
  type EnginePlayerStanding,
  type RankedEngineSide,
} from "./mmr-engine";

/** One side of a match as the replay reads it: who played, how it scored and placed. */
interface SnapshotSide {
  position: number;
  rank: number;
  score: number;
  playerIds: string[];
}

/** A match seen from one player: every side, theirs included, and which one is theirs. */
interface MatchSideData {
  sides: SnapshotSide[];
  /** Null when the player is on no side — a match recorded without its line-up. */
  ownPosition: number | null;
}

const EMPTY_SIDE_DATA: MatchSideData = { sides: [], ownPosition: null };

/** win → true, loss → false, draw → null: the player's record from their side's rank. */
function playerWonFrom(sides: SnapshotSide[], ownPosition: number | null): boolean | null {
  if (ownPosition === null) return null;
  const outcome = sideOutcome(new Map(sides.map((s) => [s.position, s.rank])), ownPosition);
  if (outcome.isWin) return true;
  return outcome.isLoss ? false : null;
}

/** Every player of the match but the given one. */
function otherPlayerIds(data: MatchSideData, playerId: string): string[] {
  return data.sides.flatMap((s) => s.playerIds).filter((id) => id !== playerId);
}

interface CheckpointState {
  mmr: number;
  wins: number;
  losses: number;
  draws: number;
  winStreak: number;
  maxWinStreak: number;
  lossStreak: number;
  maxLossStreak: number;
}

interface MmrLookups {
  sidesMap: Map<string, MatchSideData>;
  historiesMap: Map<string, number>;
  currentMmrMap: Map<string, number>;
  /** Carried-over entry MMR per player, when the season inherits ranks. */
  entryMmrMap: Map<string, number>;
  /** Season ruleset, resolved once per replay rather than joined per match. */
  ruleset: SeasonRuleset;
}

/** The snapshot values this service needs, flattened for the replay loops. */
interface SeasonRuleset {
  outcomes: Map<string, RulesetOutcomeType>;
  interactionMode: TeamInteractionMode;
}

type ResolvableSide = {
  position: number;
  rank: number | null;
  score: number | null;
  entry?: { players: { playerId: string }[] } | null;
};

/** The sides of a stored match, ranked (stored rank, else the A/B letter). */
function snapshotSides(sides: ResolvableSide[], winnerSide: string | null): SnapshotSide[] {
  const ranks = resolveStoredRanks(sides, winnerSide);
  return sides.map((side) => ({
    position: side.position,
    rank: ranks.get(side.position) ?? 1,
    score: side.score ?? 0,
    playerIds: side.entry?.players.map((p) => p.playerId) ?? [],
  }));
}

function outcomeFromWin(playerWon: boolean | null): MmrHistoryOutcome {
  if (playerWon === true) return "win";
  if (playerWon === false) return "loss";
  return "draw";
}

/**
 * Season ruleset as the replay loops want it.
 *
 * Read once per replay from the competition's own snapshot, never joined off the
 * live discipline: editing a discipline must not change what an already-played
 * match was worth.
 */
async function loadSeasonRuleset(seasonId: string): Promise<SeasonRuleset> {
  const payload = await tournamentRulesetService.getForTournament(seasonId);
  return {
    outcomes: indexRulesetOutcomes(payload),
    interactionMode: resolveRulesetInteractionMode(payload),
  };
}

/**
 * Outcome a match was played under. An id the snapshot does not know — a match
 * orphaned before the restrict foreign keys landed — falls back to the neutral
 * defaults, which is exactly what the old inline fallback did.
 */
function outcomeOf(
  ruleset: SeasonRuleset,
  outcomeTypeId: string | null,
): {
  scoreCountsForMmr: boolean;
  mmrMultiplier: number;
} {
  return (outcomeTypeId ? ruleset.outcomes.get(outcomeTypeId) : undefined) ?? RULESET_OUTCOME_DEFAULTS;
}

function averageMmr(players: EnginePlayer[], fallback: number): number {
  if (players.length === 0) return fallback;
  return Math.round(players.reduce((sum, p) => sum + p.mmr, 0) / players.length);
}

type ReplayMatch = Awaited<ReturnType<typeof playerMmrRepository.getFinalizedMatchesPageForSeason>>[number];

/** What one global replay carries from match to match. */
interface ReplayContext {
  seasonId: string;
  config: { baseMmr: number; kFactor: number; placementMatches: number };
  stateMap: Map<string, CheckpointState>;
  entryMmrMap: Map<string, number>;
  ruleset: SeasonRuleset;
  ledger: ChallengeLedger;
}

/** A participant's standing at a past instant, as served to the match wizard. */
export interface MmrSnapshotEntry {
  playerId: string;
  mmr: number;
  isPlacement: boolean;
}

/** Ceiling on a snapshot request: one lookup per player, so it must stay bounded. */
const MMR_SNAPSHOT_MAX_PLAYERS = 32;

export class MmrCalculationService {
  /**
   * Each player's standing as it was just before `at`, without touching the
   * live records. Backs the match wizard's balance preview: a match can be
   * entered days late, so the line-up must be priced with the MMR the players
   * held on the day they played, not the MMR they hold now.
   *
   * A player with no earlier match in the season falls back to the same entry
   * MMR a replay would use — the carry-over seed, then the season's base.
   */
  async getMmrSnapshotAt(seasonId: string, playerIds: string[], at: Date): Promise<MmrSnapshotEntry[]> {
    const uniqueIds = [...new Set(playerIds)];
    if (uniqueIds.length === 0) return [];
    if (uniqueIds.length > MMR_SNAPSHOT_MAX_PLAYERS) {
      throw new BadRequestError(ErrorCode.VALIDATION_ERROR);
    }

    const config = await rankedSeasonRepository.getConfigByTournamentId(seasonId);
    if (!config) throw new NotFoundError(ErrorCode.SEASON_NOT_FOUND);

    const seedMap = await mmrSeedRepository.getMapBySeason(seasonId);

    return await Promise.all(
      uniqueIds.map(async (playerId) => {
        const checkpoint = await playerMmrRepository.getCheckpointState(seasonId, playerId, at);
        const entryMmr = seedMap.get(playerId) ?? config.baseMmr;
        const matchesPlayed = checkpoint ? checkpoint.wins + checkpoint.losses + checkpoint.draws : 0;
        return {
          playerId,
          mmr: checkpoint?.mmr ?? entryMmr,
          isPlacement: matchesPlayed < config.placementMatches,
        };
      }),
    );
  }

  async recalculatePlayerMmr(seasonId: string, playerId: string, fromPlayedAt?: Date): Promise<void> {
    const config = await rankedSeasonRepository.getConfigByTournamentId(seasonId);
    if (!config) return;

    // A season that carries the previous ranks over starts its players at their
    // seeded MMR, not at baseMmr. Reading it here is what makes the carry-over
    // survive every recalculation instead of being flattened by the first match.
    const entryMmrMap = await mmrSeedRepository.getMapBySeason(seasonId);
    const entryMmr = entryMmrMap.get(playerId) ?? config.baseMmr;

    let checkpoint: CheckpointState | null = null;
    let state: CheckpointState;
    if (fromPlayedAt) {
      checkpoint = await playerMmrRepository.getCheckpointState(seasonId, playerId, fromPlayedAt);
      state = checkpoint ?? {
        mmr: entryMmr,
        wins: 0,
        losses: 0,
        draws: 0,
        winStreak: 0,
        maxWinStreak: 0,
        lossStreak: 0,
        maxLossStreak: 0,
      };
    } else {
      state = {
        mmr: entryMmr,
        wins: 0,
        losses: 0,
        draws: 0,
        winStreak: 0,
        maxWinStreak: 0,
        lossStreak: 0,
        maxLossStreak: 0,
      };
    }

    await playerMmrRepository.deleteMmrHistoryForPlayer(seasonId, playerId, fromPlayedAt);

    const playerMatches = await this.getPlayerMatchesForSeason(seasonId, playerId, fromPlayedAt);

    if (playerMatches.length > 0) {
      const matchIds = playerMatches.map((m) => m.id);
      const sidesMap = await this.preloadMatchSides(matchIds, playerId);
      const allOtherPlayerIds = [...new Set([...sidesMap.values()].flatMap((s) => otherPlayerIds(s, playerId)))];
      const historiesMap = await playerMmrRepository.preloadOpponentHistories(seasonId, matchIds, allOtherPlayerIds);
      const currentMmrMap = await playerMmrRepository.getPlayerCurrentMmrs(seasonId, allOtherPlayerIds);
      const ruleset = await loadSeasonRuleset(seasonId);

      for (const match of playerMatches) {
        state = await this.processOneMatch(match, playerId, seasonId, config, state, {
          sidesMap,
          historiesMap,
          currentMmrMap,
          entryMmrMap,
          ruleset,
        });
      }
    }

    if (playerMatches.length === 0 && checkpoint === null) {
      await playerMmrRepository.deleteBySeasonAndPlayer(seasonId, playerId);
      return;
    }

    await playerMmrRepository.upsert({
      seasonId,
      playerId,
      currentMmr: state.mmr,
      matchesPlayed: state.wins + state.losses + state.draws,
      wins: state.wins,
      losses: state.losses,
      draws: state.draws,
      winStreak: state.winStreak,
      maxWinStreak: state.maxWinStreak,
      lossStreak: state.lossStreak,
      maxLossStreak: state.maxLossStreak,
    });
  }

  private async processOneMatch(
    match: Awaited<ReturnType<typeof this.getPlayerMatchesForSeason>>[number],
    playerId: string,
    seasonId: string,
    config: { baseMmr: number; kFactor: number; placementMatches: number },
    state: CheckpointState,
    lookups: MmrLookups,
  ): Promise<CheckpointState> {
    const { sidesMap, historiesMap, currentMmrMap, entryMmrMap, ruleset } = lookups;
    const isPlacement = state.wins + state.losses + state.draws < config.placementMatches;
    const data = sidesMap.get(match.id) ?? EMPTY_SIDE_DATA;
    const playerWon = playerWonFrom(data.sides, data.ownPosition);

    const getOtherPlayerMmr = (id: string) =>
      historiesMap.get(`${id}:${match.id}`) ?? currentMmrMap.get(id) ?? entryMmrMap.get(id) ?? config.baseMmr;

    // Only this player's placement status is known here — the other players'
    // deltas are discarded anyway, and placement is applied per player after the
    // split, so leaving them at false cannot alter the value we persist.
    const enginePlayer = (id: string): EnginePlayer =>
      id === playerId ? { id, mmr: state.mmr, isPlacement } : { id, mmr: getOtherPlayerMmr(id), isPlacement: false };
    const engineSides = this.playerEngineSides(data, playerId, enginePlayer);
    const opponents = engineSides
      .filter((side) => !side.players.some((p) => p.id === playerId))
      .flatMap((side) => side.players);

    const outcomeType = outcomeOf(ruleset, match.outcomeTypeId);

    const calcResults = calculateMultiSideMmr({
      sides: engineSides,
      kFactor: config.kFactor,
      scoreCountsForMmr: outcomeType.scoreCountsForMmr,
      mmrMultiplier: outcomeType.mmrMultiplier,
      teamInteractionMode: ruleset.interactionMode,
    });

    const playerResult = calcResults.find((r) => r.playerId === playerId);
    const delta = playerResult?.mmrDelta ?? 0;
    const mmrBefore = state.mmr;
    const mmrAfter = playerResult?.newMmr ?? Math.max(1, state.mmr + delta);
    const opponentAvgMmr = averageMmr(opponents, config.baseMmr);
    const kEffective = playerResult?.kEffective ?? 0;

    const newState = this.advanceState(state, playerWon, mmrAfter);

    await playerMmrRepository.createMmrHistory({
      seasonId,
      playerId,
      matchId: match.id,
      mmrBefore,
      mmrAfter,
      mmrDelta: delta,
      kEffective,
      opponentAvgMmr,
      isPlacement,
      outcome: outcomeFromWin(playerWon),
      winStreakAfter: newState.winStreak,
      lossStreakAfter: newState.lossStreak,
      matchesPlayedAfter: newState.wins + newState.losses + newState.draws,
    });

    return newState;
  }

  /**
   * The engine sides of a match priced for one player. A match recorded without
   * the player's side is a lone side against nobody: a draw worth nothing.
   */
  private playerEngineSides(
    data: MatchSideData,
    playerId: string,
    enginePlayer: (id: string) => EnginePlayer,
  ): RankedEngineSide[] {
    if (data.ownPosition === null) {
      return [
        { players: [enginePlayer(playerId)], score: 0, rank: 1 },
        { players: [], score: 0, rank: 1 },
      ];
    }
    return data.sides.map((side) => ({
      players: side.playerIds.map(enginePlayer),
      score: side.score,
      rank: side.rank,
    }));
  }

  private advanceState(state: CheckpointState, playerWon: boolean | null, mmrAfter: number): CheckpointState {
    const newState: CheckpointState = { ...state, mmr: mmrAfter };
    if (playerWon === true) {
      newState.wins = state.wins + 1;
      newState.winStreak = state.winStreak + 1;
      newState.maxWinStreak = Math.max(state.maxWinStreak, newState.winStreak);
      newState.lossStreak = 0;
    } else if (playerWon === false) {
      newState.losses = state.losses + 1;
      newState.winStreak = 0;
      newState.lossStreak = state.lossStreak + 1;
      newState.maxLossStreak = Math.max(state.maxLossStreak, newState.lossStreak);
    } else {
      newState.draws = state.draws + 1;
    }
    return newState;
  }

  async processMatchFinalization(
    matchId: string,
  ): Promise<Map<string, { mmrBefore: number; mmrAfter: number; reason: MmrAnimationEventReason }>> {
    const match = await db.query.matches.findFirst({
      where: eq(matches.id, matchId),
      with: {
        tournament: {
          with: {
            rankedConfig: true,
          },
        },
      },
    });

    if (!match || match.tournament?.mode !== "ranked") return new Map();

    const seasonId = match.tournamentId;
    const playerIds = await this.getMatchPlayerIds(matchId);

    for (const playerId of playerIds) {
      await this.ensurePlayerMmrExists(seasonId, match.tournament.rankedConfig?.baseMmr ?? 1000, playerId);
    }

    return this.cascadeRecalculateFromMatch(matchId, seasonId, match.playedAt, "match_finalized");
  }

  async cascadeRecalculateAfterCancellation(
    matchId: string,
    seasonId: string,
    cancelledMatchPlayedAt: Date,
  ): Promise<Map<string, { mmrBefore: number; mmrAfter: number; reason: MmrAnimationEventReason }>> {
    return this.cascadeRecalculateFromMatch(matchId, seasonId, cancelledMatchPlayedAt, "match_cancelled");
  }

  async cascadeRecalculateAfterCorrection(
    matchId: string,
    seasonId: string,
    playedAt: Date,
  ): Promise<Map<string, { mmrBefore: number; mmrAfter: number; reason: MmrAnimationEventReason }>> {
    return this.cascadeRecalculateFromMatch(matchId, seasonId, playedAt, "match_corrected");
  }

  /**
   * Generic wave-propagation recalc: recomputes the match's direct participants
   * from fromPlayedAt forward, then repeatedly finds third parties who share
   * later match history with anyone whose MMR just changed and recalculates
   * them too, until nothing changes anymore. Used both for cancellation (undo
   * a match) and normal finalization (a backdated match can change history for
   * players other than its own two direct participants) — the only difference
   * is the reason tag attached to the direct-participant wave.
   */
  private async cascadeRecalculateFromMatch(
    matchId: string,
    seasonId: string,
    fromPlayedAt: Date,
    initialReason: MmrAnimationEventReason,
  ): Promise<Map<string, { mmrBefore: number; mmrAfter: number; reason: MmrAnimationEventReason }>> {
    if (await challengeRepository.hasLiveChallengeSince(seasonId, fromPlayedAt)) {
      return await this.replayFromAndDiff(matchId, seasonId, fromPlayedAt, initialReason);
    }
    const result = new Map<string, { mmrBefore: number; mmrAfter: number; reason: MmrAnimationEventReason }>();
    const directPlayerIds = await this.getMatchPlayerIds(matchId);
    const processedIds = new Set<string>(directPlayerIds);

    let changedIds = await this.recalcWaveAndCollectChanges(
      seasonId,
      directPlayerIds,
      fromPlayedAt,
      initialReason,
      result,
    );

    while (changedIds.length > 0) {
      const nextWave = await this.findAffectedPlayers(seasonId, changedIds, fromPlayedAt, [...processedIds]);
      if (nextWave.length === 0) break;

      for (const playerId of nextWave) processedIds.add(playerId);

      changedIds = await this.recalcWaveAndCollectChanges(seasonId, nextWave, fromPlayedAt, "cascade", result);
    }

    return result;
  }

  /**
   * A challenge is settled from the whole series and from its sides' MMR at acceptance: the
   * per-player cascade cannot rebuild that without depending on the order it walks players.
   * While a challenge may be touched, the season is replayed globally from the match's date
   * instead, and the change map is read off the before/after MMR.
   */
  private async replayFromAndDiff(
    matchId: string,
    seasonId: string,
    from: Date,
    reason: MmrAnimationEventReason,
  ): Promise<Map<string, { mmrBefore: number; mmrAfter: number; reason: MmrAnimationEventReason }>> {
    const mmrOf = async () =>
      new Map((await playerMmrRepository.getAllPlayersBySeasonId(seasonId)).map((p) => [p.playerId, p.currentMmr]));
    const before = await mmrOf();
    await this.replaySeasonFrom(seasonId, from);
    const after = await mmrOf();

    const direct = new Set(await this.getMatchPlayerIds(matchId));
    const result = new Map<string, { mmrBefore: number; mmrAfter: number; reason: MmrAnimationEventReason }>();
    for (const playerId of new Set([...before.keys(), ...after.keys()])) {
      const change = { mmrBefore: before.get(playerId) ?? 0, mmrAfter: after.get(playerId) ?? 0 };
      if (direct.has(playerId)) result.set(playerId, { ...change, reason });
      else if (change.mmrBefore !== change.mmrAfter) result.set(playerId, { ...change, reason: "cascade" });
    }
    return result;
  }

  private async recalcWaveAndCollectChanges(
    seasonId: string,
    playerIds: string[],
    playedAt: Date,
    reason: MmrAnimationEventReason,
    result: Map<string, { mmrBefore: number; mmrAfter: number; reason: MmrAnimationEventReason }>,
  ): Promise<string[]> {
    const snapshots = new Map<string, number>();
    for (const playerId of playerIds) {
      const record = await playerMmrRepository.getBySeasonAndPlayer(seasonId, playerId);
      snapshots.set(playerId, record?.currentMmr ?? 0);
    }

    for (const playerId of playerIds) {
      await this.recalculatePlayerMmr(seasonId, playerId, playedAt);
    }

    const changedIds: string[] = [];
    for (const playerId of playerIds) {
      const record = await playerMmrRepository.getBySeasonAndPlayer(seasonId, playerId);
      const mmrAfter = record?.currentMmr ?? 0;
      const mmrBefore = snapshots.get(playerId) ?? 0;
      result.set(playerId, { mmrBefore, mmrAfter, reason });
      if (mmrAfter !== mmrBefore) changedIds.push(playerId);
    }
    return changedIds;
  }

  private async findAffectedPlayers(
    seasonId: string,
    changedPlayerIds: string[],
    afterPlayedAt: Date,
    excludePlayerIds: string[],
  ): Promise<string[]> {
    const matchRows = await db
      .selectDistinct({ matchId: matchSides.matchId })
      .from(matchSides)
      .innerJoin(tournamentEntries, eq(matchSides.entryId, tournamentEntries.id))
      .innerJoin(tournamentEntryPlayers, eq(tournamentEntries.id, tournamentEntryPlayers.entryId))
      .innerJoin(matches, eq(matchSides.matchId, matches.id))
      .where(
        and(
          eq(matches.tournamentId, seasonId),
          eq(matches.status, "finalized"),
          gt(matches.playedAt, afterPlayedAt),
          inArray(tournamentEntryPlayers.playerId, changedPlayerIds),
        ),
      );

    if (matchRows.length === 0) return [];

    const matchIds = matchRows.map((r) => r.matchId);
    const conditions = [inArray(matchSides.matchId, matchIds)];
    if (excludePlayerIds.length > 0) {
      conditions.push(notInArray(tournamentEntryPlayers.playerId, excludePlayerIds));
    }

    const playerRows = await db
      .selectDistinct({ playerId: tournamentEntryPlayers.playerId })
      .from(matchSides)
      .innerJoin(tournamentEntries, eq(matchSides.entryId, tournamentEntries.id))
      .innerJoin(tournamentEntryPlayers, eq(tournamentEntries.id, tournamentEntryPlayers.entryId))
      .where(and(...conditions));

    return playerRows.map((r) => r.playerId);
  }

  /**
   * Deterministic full-season MMR recalculation: every finalized match replayed exactly
   * once in a single global chronological pass (playedAt asc, id asc tiebreak). See
   * `replaySeasonFrom`.
   */
  async recalculateSeasonMmrDeterministic(seasonId: string, pageSize = 500): Promise<void> {
    await this.replaySeasonFrom(seasonId, null, pageSize);
  }

  /**
   * Global chronological replay of the season from `from` onwards (the whole season when
   * null). History before `from` is kept: each player restarts from their checkpoint at that
   * date, and challenge series already under way are rebuilt from the history they had.
   * Unlike a per-player loop, every participant of a match is priced against the same
   * in-memory snapshot, so the result does not depend on any walk order. Matches are streamed
   * page by page, so memory stays bounded by page size + player count.
   */
  async replaySeasonFrom(seasonId: string, from: Date | null, pageSize = 500): Promise<void> {
    const config = await rankedSeasonRepository.getConfigByTournamentId(seasonId);
    if (!config) return;

    const existingPlayerIds = (await playerMmrRepository.getAllPlayersBySeasonId(seasonId)).map((p) => p.playerId);
    // One read each for the whole replay: entry MMRs (carried-over seeds) and the ruleset.
    const entryMmrMap = await mmrSeedRepository.getMapBySeason(seasonId);
    const ruleset = await loadSeasonRuleset(seasonId);
    const ledger = await this.ledgerAt(seasonId, from);
    if (from && !ledger) return this.replaySeasonFrom(seasonId, null, pageSize);

    const stateMap = from ? await this.checkpointsAt(seasonId, existingPlayerIds, from) : new Map();
    const ctx: ReplayContext = { seasonId, config, stateMap, entryMmrMap, ruleset, ledger: ledger! };

    if (from) await playerMmrRepository.deleteMmrHistoryForSeasonFrom(seasonId, from);
    else await playerMmrRepository.deleteAllMmrHistoryForSeason(seasonId);
    await this.replayPages(ctx, from, pageSize);

    // Challenges accepted after the last match are priced on the final state, which is the
    // state they were accepted in.
    ctx.ledger.openUpTo(new Date(8.64e15), (id) => this.currentMmrOf(ctx, id));
    await syncChallengeResults(seasonId, ctx.ledger.results());
    await this.persistReplayedStates(seasonId, existingPlayerIds, stateMap);
  }

  private async replayPages(ctx: ReplayContext, from: Date | null, pageSize: number): Promise<void> {
    let cursor: { playedAt: Date; id: string } | undefined;
    for (;;) {
      const page = await playerMmrRepository.getFinalizedMatchesPageForSeason(ctx.seasonId, cursor, pageSize, from);
      if (page.length === 0) return;

      const historyBatch: CreateMmrHistoryData[] = [];
      for (const match of page) this.processMatchGlobal(match, ctx, historyBatch);
      await playerMmrRepository.createMmrHistoryBatch(historyBatch);

      const last = page.at(-1)!;
      cursor = { playedAt: last.playedAt, id: last.id };
      if (page.length < pageSize) return;
    }
  }

  /** Every player's state just before `from`, rebuilt from the history the replay keeps. */
  private async checkpointsAt(seasonId: string, playerIds: string[], from: Date) {
    const stateMap = new Map<string, CheckpointState>();
    for (const playerId of playerIds) {
      const checkpoint = await playerMmrRepository.getCheckpointState(seasonId, playerId, from);
      if (checkpoint) stateMap.set(playerId, checkpoint);
    }
    return stateMap;
  }

  /**
   * The challenge ledger as it stood just before `from`. Challenges accepted earlier keep the
   * terms they were priced at (their pricing depends only on the history kept) and replay the
   * series matches already played. Null when such a challenge has no cached terms: the caller
   * then replays the whole season, which prices it again.
   */
  private async ledgerAt(seasonId: string, from: Date | null): Promise<ChallengeLedger | null> {
    const challenges = await challengeRepository.listAcceptedForReplay(seasonId);
    if (!from) return new ChallengeLedger(challenges);

    const earlier = challenges.filter((c) => c.acceptedAt < from);
    const ledger = new ChallengeLedger(challenges.filter((c) => c.acceptedAt >= from));
    const cached = new Map(
      (await challengeRepository.getResults(earlier.map((c) => c.id))).map((r) => [r.challengeId, r]),
    );
    for (const challenge of earlier) {
      const terms = cached.get(challenge.id);
      if (!terms) return null;
      ledger.restore(challenge, terms);
    }
    for (const played of await this.seriesMatchesBefore(
      earlier.map((c) => c.id),
      from,
    )) {
      ledger.onMatch(played.match, played.deltas);
    }
    return ledger;
  }

  /** The finalized series matches played before `from`, with each player's match delta. */
  private async seriesMatchesBefore(challengeIds: string[], from: Date) {
    const rows = await challengeRepository.getSeriesHistoryBefore(challengeIds, from);
    return rows.map((row) => ({
      match: {
        id: row.id,
        challengeId: row.challengeId,
        playedAt: row.playedAt,
        sides: snapshotSides(row.sides, row.winnerSide),
      },
      deltas: row.deltas,
    }));
  }

  private async persistReplayedStates(
    seasonId: string,
    existingPlayerIds: string[],
    stateMap: Map<string, CheckpointState>,
  ): Promise<void> {
    for (const playerId of existingPlayerIds) {
      if (!stateMap.has(playerId)) await playerMmrRepository.deleteBySeasonAndPlayer(seasonId, playerId);
    }
    for (const [playerId, state] of stateMap) {
      await playerMmrRepository.upsert({
        seasonId,
        playerId,
        currentMmr: state.mmr,
        matchesPlayed: state.wins + state.losses + state.draws,
        wins: state.wins,
        losses: state.losses,
        draws: state.draws,
        winStreak: state.winStreak,
        maxWinStreak: state.maxWinStreak,
        lossStreak: state.lossStreak,
        maxLossStreak: state.maxLossStreak,
      });
    }
  }

  private currentMmrOf(ctx: ReplayContext, playerId: string): number {
    return ctx.stateMap.get(playerId)?.mmr ?? ctx.entryMmrMap.get(playerId) ?? ctx.config.baseMmr;
  }

  /**
   * One match of the global replay. Every participant is priced against the same pre-match
   * snapshot; the shared state map is only written once every delta of the match is known.
   */
  private processMatchGlobal(match: ReplayMatch, ctx: ReplayContext, historyBatch: CreateMmrHistoryData[]): void {
    if (!match.sides || match.sides.length < 2) return;
    const sides = snapshotSides(match.sides, match.winnerSide);
    const participantIds = [...new Set(sides.flatMap((s) => s.playerIds))];
    if (participantIds.length === 0) return;
    ctx.ledger.openUpTo(match.playedAt, (id) => this.currentMmrOf(ctx, id));

    const preState = this.buildPreState(participantIds, ctx.stateMap, ctx.entryMmrMap, ctx.config.baseMmr);
    const { engineSides, results } = this.priceMatch(sides, preState, ctx, match.outcomeTypeId);
    const settlement = ctx.ledger.onMatch(
      { id: match.id, challengeId: match.challengeId, playedAt: match.playedAt, sides },
      new Map(results.map((r) => [r.playerId, r.mmrDelta])),
    );

    for (const result of results) {
      const extra = settlement?.get(result.playerId) ?? { challengeDelta: 0, shieldDelta: 0 };
      const row = this.historyRow(match.id, sides, engineSides, preState, ctx, result, extra);
      historyBatch.push(row.history);
      ctx.stateMap.set(result.playerId, row.state);
    }
  }

  /** One engine call for the whole match, from the pre-match snapshot. */
  private priceMatch(
    sides: SnapshotSide[],
    preState: Map<string, CheckpointState>,
    ctx: ReplayContext,
    outcomeTypeId: string | null,
  ) {
    const outcomeType = outcomeOf(ctx.ruleset, outcomeTypeId);
    const standingOf = (playerId: string): EnginePlayerStanding => {
      const s = preState.get(playerId)!;
      return { mmr: s.mmr, matchesPlayed: s.wins + s.losses + s.draws };
    };
    const engineSides = sides.map((side) => ({
      players: toEnginePlayers(side.playerIds, ctx.config.placementMatches, standingOf),
      score: side.score,
      rank: side.rank,
    }));
    const results = calculateMultiSideMmr({
      sides: engineSides,
      kFactor: ctx.config.kFactor,
      scoreCountsForMmr: outcomeType.scoreCountsForMmr,
      mmrMultiplier: outcomeType.mmrMultiplier,
      teamInteractionMode: ctx.ruleset.interactionMode,
    });
    return { engineSides, results };
  }

  /** A player's history row for a match, challenge settlement included, and their new state. */
  private historyRow(
    matchId: string,
    sides: SnapshotSide[],
    engineSides: { players: EnginePlayer[] }[],
    preState: Map<string, CheckpointState>,
    ctx: ReplayContext,
    result: ReturnType<typeof calculateMultiSideMmr>[number],
    extra: PlayerSettlement,
  ): { history: CreateMmrHistoryData; state: CheckpointState } {
    const position = sides.find((s) => s.playerIds.includes(result.playerId))?.position ?? null;
    const playerWon = playerWonFrom(sides, position);
    const before = preState.get(result.playerId)!;
    // shortcut: the MMR floor clamps a loser without refunding the winners, so the challenge
    // stops being zero-sum for a player at MIN_MMR; refund like calculateMatchMmr if it ever matters.
    const newMmr = Math.max(MIN_MMR, result.newMmr + extra.challengeDelta + extra.shieldDelta);
    const state = this.advanceState(before, playerWon, newMmr);
    const opponents = engineSides.filter((_, i) => sides[i].position !== position).flatMap((s) => s.players);
    const history: CreateMmrHistoryData = {
      seasonId: ctx.seasonId,
      playerId: result.playerId,
      matchId,
      mmrBefore: before.mmr,
      mmrAfter: newMmr,
      mmrDelta: result.mmrDelta + (newMmr - result.newMmr),
      challengeDelta: extra.challengeDelta,
      shieldDelta: extra.shieldDelta,
      kEffective: result.kEffective,
      opponentAvgMmr: averageMmr(opponents, ctx.config.baseMmr),
      isPlacement: before.wins + before.losses + before.draws < ctx.config.placementMatches,
      outcome: outcomeFromWin(playerWon),
      winStreakAfter: state.winStreak,
      lossStreakAfter: state.lossStreak,
      matchesPlayedAfter: state.wins + state.losses + state.draws,
    };
    return { history, state };
  }

  private buildPreState(
    participantIds: string[],
    stateMap: Map<string, CheckpointState>,
    entryMmrMap: Map<string, number>,
    baseMmr: number,
  ): Map<string, CheckpointState> {
    const preState = new Map<string, CheckpointState>();
    for (const id of participantIds) {
      preState.set(
        id,
        stateMap.get(id) ?? {
          mmr: entryMmrMap.get(id) ?? baseMmr,
          wins: 0,
          losses: 0,
          draws: 0,
          winStreak: 0,
          maxWinStreak: 0,
          lossStreak: 0,
          maxLossStreak: 0,
        },
      );
    }
    return preState;
  }

  private async getPlayerMatchesForSeason(seasonId: string, playerId: string, fromPlayedAt?: Date) {
    const playerMatchIds = await db
      .select({ matchId: matchSides.matchId })
      .from(matchSides)
      .innerJoin(tournamentEntries, eq(matchSides.entryId, tournamentEntries.id))
      .innerJoin(tournamentEntryPlayers, eq(tournamentEntries.id, tournamentEntryPlayers.entryId))
      .where(eq(tournamentEntryPlayers.playerId, playerId));

    const ids = playerMatchIds.map((r) => r.matchId);
    if (ids.length === 0) return [];

    return await db.query.matches.findMany({
      where: and(
        eq(matches.tournamentId, seasonId),
        eq(matches.status, "finalized"),
        inArray(matches.id, ids),
        fromPlayedAt ? gte(matches.playedAt, fromPlayedAt) : undefined,
      ),
      // Only the id is needed: what the outcome was worth comes from the season
      // snapshot, not from a join onto the live outcome_types row.
      columns: { id: true, playedAt: true, winnerSide: true, outcomeTypeId: true },
      // Same order as the full replay, ties included, so both paths agree on simultaneous matches.
      orderBy: (m, { asc }) => [asc(m.playedAt), asc(m.id)],
    });
  }

  private async preloadMatchSides(matchIds: string[], playerId: string): Promise<Map<string, MatchSideData>> {
    if (matchIds.length === 0) return new Map();

    const allSides = await db.query.matchSides.findMany({
      where: inArray(matchSides.matchId, matchIds),
      orderBy: (s, { asc }) => [asc(s.position)],
      with: {
        entry: {
          with: {
            players: true,
          },
        },
      },
    });

    const matchRows = await db.query.matches.findMany({
      where: inArray(matches.id, matchIds),
      columns: { id: true, winnerSide: true },
    });
    const winnerSideMap = new Map(matchRows.map((m) => [m.id, m.winnerSide]));

    const sidesByMatch = new Map<string, typeof allSides>();
    for (const side of allSides) {
      const list = sidesByMatch.get(side.matchId) ?? [];
      list.push(side);
      sidesByMatch.set(side.matchId, list);
    }

    const result = new Map<string, MatchSideData>();
    for (const matchId of matchIds) {
      const sides = sidesByMatch.get(matchId);
      if (!sides || sides.length < 2) {
        result.set(matchId, EMPTY_SIDE_DATA);
        continue;
      }

      const winnerSide = winnerSideMap.get(matchId) ?? null;
      result.set(matchId, this.resolveSideData(sides, playerId, winnerSide));
    }

    return result;
  }

  private resolveSideData(sides: ResolvableSide[], playerId: string, winnerSide: string | null): MatchSideData {
    const snapshot = snapshotSides(sides, winnerSide);
    const own = snapshot.find((side) => side.playerIds.includes(playerId));
    return { sides: snapshot, ownPosition: own?.position ?? null };
  }

  private async getMatchPlayerIds(matchId: string): Promise<string[]> {
    const rows = await db
      .select({ playerId: tournamentEntryPlayers.playerId })
      .from(matchSides)
      .innerJoin(tournamentEntries, eq(matchSides.entryId, tournamentEntries.id))
      .innerJoin(tournamentEntryPlayers, eq(tournamentEntries.id, tournamentEntryPlayers.entryId))
      .where(eq(matchSides.matchId, matchId));

    return [...new Set(rows.map((r) => r.playerId))];
  }

  private async ensurePlayerMmrExists(seasonId: string, baseMmr: number, playerId: string): Promise<void> {
    const existing = await playerMmrRepository.getBySeasonAndPlayer(seasonId, playerId);
    if (!existing) {
      // A carried-over player enters the season at their seeded MMR: this is the
      // row the cascade recalculation starts from.
      const seedMmr = await mmrSeedRepository.getSeedMmr(seasonId, playerId);
      await playerMmrRepository.upsert({
        seasonId,
        playerId,
        currentMmr: seedMmr ?? baseMmr,
        matchesPlayed: 0,
        wins: 0,
        losses: 0,
        winStreak: 0,
        maxWinStreak: 0,
        lossStreak: 0,
        maxLossStreak: 0,
      });
    }
  }
}

export const mmrCalculationService = new MmrCalculationService();
