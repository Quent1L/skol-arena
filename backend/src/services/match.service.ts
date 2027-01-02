import { matchRepository, type CreateMatchData, type UpdateMatchData } from "../repository/match.repository";
import { matchConfirmationRepository } from "../repository/match-confirmation.repository";
import { userRepository } from "../repository/user.repository";
import { visibleOrganizationIdsFor } from "./visibility";
import { entryRepository } from "../repository/entry.repository";
import {
  type CreateMatchRequestData as CreateMatchInput,
  type UpdateMatchRequestData as UpdateMatchInput,
  type ReportMatchResultRequestData as ReportMatchResultInput,
  type ConfirmMatchRequestData as ConfirmMatchInput,
  type ContestMatchRequestData as ContestMatchInput,
  type FinalizeMatchRequestData as FinalizeMatchInput,
  type RespondToMatchRequestData as RespondToMatchInput,
  type MatchStatus,
  type ListMatchCardsQuery,
  type ClientMatchCard,
  type PaginatedMatchCards,
  type FinalizedAmendRights,
  type FinalizedAmendDenial,
  POST_FINALIZATION_DISPUTE_DAYS,
  type MatchSideInput,
  type MatchSideResultInput,
  getFinalizedAmendRights,
  hasOpposingPostDispute,
  resolveStoredRanks,
  sideOutcome,
  isSelfValidatedReason,
  isGeneratedPairing,
} from "@skol-arena/shared/types/index";
import { ErrorCode, NotFoundError, BadRequestError, ForbiddenError, ConflictError, AppError } from "../types/errors";
import { t } from "../utils/i18n-context";
import { matchSidesRepository } from "../repository/match-sides.repository";
import { notificationService } from "./notification.service";
import { matchInputValidator } from "./validators/match-input.validator";
import { logger } from "../utils/logger";
import { matchRuleValidator } from "./validators/match-rule.validator";
import { matchPermissionValidator } from "./validators/match-permission.validator";
import { matchStatusValidator } from "./validators/match-status.validator";
import { standingsService } from "./standings.service";
import { playerComputedDataRepository } from "../repository/player-computed-data.repository";
import { participantRepository } from "../repository/participant.repository";
import { rankedSeasonRepository } from "../repository/ranked-season.repository";
import { rankedSeasonService } from "./ranked-season.service";
import { teamRepository } from "../repository/team.repository";
import { matchNotificationBuilder } from "./match-notification.builder";
import { matchFinalizationOrchestrator } from "./match-finalization.orchestrator";
import { matchMessageService } from "./match-message.service";
import { matchRealtimeService } from "./match-realtime.service";
import { voteService } from "./vote.service";
import { challengeNotifier } from "./challenge-notifier";
import { challengeService } from "./challenge.service";

type TournamentFromRepository = Awaited<ReturnType<typeof matchRepository.getTournament>>;
type MatchDetail = NonNullable<Awaited<ReturnType<typeof matchRepository.getById>>>;

interface FinalizedAmendment {
  rights: FinalizedAmendRights;
  /** The other side was contesting the result when it was amended. */
  hadOpenPostDispute: boolean;
}

const DEFAULT_AUTO_VALIDATION_HOURS = 24;
const TRUST_SCORE_THRESHOLD = 10;

/** The result fields shared by an update and a report. */
type SideResultsPayload = {
  sideResults?: MatchSideResultInput[];
  scoreA?: number | null;
  scoreB?: number | null;
  winnerPosition?: number | null;
};

/**
 * Whether a created match reports its result side by side (rank and/or score on each side)
 * rather than through the two-side scoreA/scoreB/winnerPosition fields. Always the case
 * from three sides on.
 */
function usesSideResults(sides: MatchSideInput[] | undefined): boolean {
  if (!sides) return false;
  return sides.length > 2 || sides.some((s) => s.rank != null || s.score != null);
}

/**
 * Fills the scores a revision left out with the ones already stored, so a ranking-only
 * change is validated against the scores the match keeps. A competition without scores
 * stores none.
 */
function mergeStoredScores(
  results: MatchSideResultInput[],
  stored: { position: number; score: number | null }[],
  scoreEnabled: boolean,
): MatchSideResultInput[] {
  return results.map((r) => {
    if (!scoreEnabled) return { ...r, score: null };
    if (r.score !== undefined) return r;
    return { ...r, score: stored.find((s) => s.position === r.position)?.score ?? null };
  });
}

type StoredMatch = NonNullable<Awaited<ReturnType<typeof matchRepository.getById>>>;

/** Whether a line-up differs from the stored one: a team, or a set of players, per position. */
/** Players of each side, in position order. Ranked seasons are flex: sides carry player ids. */
function sidePlayers(sides: MatchSideInput[] | undefined): string[][] {
  return [...(sides ?? [])].sort((a, b) => a.position - b.position).map((s) => s.playerIds ?? []);
}

export function lineupChanged(stored: StoredMatch["sides"], sides: MatchSideInput[]): boolean {
  const key = (teamId: string | null | undefined, playerIds: string[]) =>
    teamId ? `t:${teamId}` : `p:${[...playerIds].sort().join(",")}`;
  const before = new Map(
    stored.map((s) => [
      s.position,
      key(
        s.teamId,
        s.players.map((p) => p.id),
      ),
    ]),
  );
  return (
    sides.length !== stored.length || sides.some((s) => before.get(s.position) !== key(s.teamId, s.playerIds ?? []))
  );
}

/** The match as its result will be validated after a line-up change: new sides, no scores yet. */
function withNewLineup(match: StoredMatch, sides: MatchSideInput[]): StoredMatch {
  return { ...match, sides: sides.map((s) => ({ ...match.sides[0]!, position: s.position, score: null })) };
}

/**
 * A competition that draws its own matches (bracket, round robin, Swiss): its line-ups
 * are fixed by the draw, so nobody adds, recomposes or cancels a match of it.
 */
function drawsItsMatches(tournament: TournamentFromRepository | null | undefined): boolean {
  if (tournament?.mode === "bracket") return true;
  return tournament?.mode === "championship" && isGeneratedPairing(tournament.championshipConfig);
}

/**
 * The player's gain on a match card, for the one scale the competition ranks by: MMR in
 * ranked, points in championship. Points are recorded for every mode (the standings are
 * recomputed whatever the format), so passing them through unfiltered showed a
 * championship star next to the MMR of a ranked match.
 */
export function playerDeltasForMode(row: {
  tournamentMode: string;
  mmrDelta: number | null;
  pointsDelta: number | null;
}): { mmrDelta: number | null; pointsDelta: number | null } {
  return {
    mmrDelta: row.tournamentMode === "ranked" ? (row.mmrDelta ?? null) : null,
    pointsDelta: row.tournamentMode === "championship" ? (row.pointsDelta ?? null) : null,
  };
}

export class MatchService {
  async canManageMatches(tournamentId: string, userId: string): Promise<boolean> {
    return await matchPermissionValidator.canManageMatches(tournamentId, userId);
  }

  async createMatch(input: CreateMatchInput, createdBy: string) {
    const tournament = await this.getAndValidateTournament(input.tournamentId);
    await this.runCreateValidations(input, createdBy, tournament);

    const matchId = await this.createMatchRecord(input, createdBy, tournament);

    if (input.status === "reported") {
      return await this.handleReportedCreation(matchId, input, createdBy, tournament);
    }

    await matchNotificationBuilder.notifyMatchCreated(matchId, createdBy, tournament.name);
    return await matchRepository.getById(matchId);
  }

  private async runCreateValidations(
    input: CreateMatchInput,
    createdBy: string,
    tournament: NonNullable<TournamentFromRepository>,
  ): Promise<void> {
    if (tournament.mode === "championship" && isGeneratedPairing(tournament.championshipConfig)) {
      throw new BadRequestError(ErrorCode.PAIRING_MATCHES_ARE_GENERATED);
    }
    await this.checkCreatePermissions(input, createdBy, tournament);
    await this.validateMatchInput(input, tournament);
    await this.validateMatchRules(input, tournament);
    if (input.status === "reported") {
      await matchInputValidator.validateOutcomeType(tournament.id, input.outcomeTypeId);
    }

    if (tournament.mode === "ranked") {
      matchInputValidator.validateRankedPlayedAt(input.playedAt);
      await this.autoRegisterRankedPlayers(input);
    }

    if (input.status === "reported" && usesSideResults(input.sides)) {
      // Any number of sides: each one carries its rank and/or its score.
      if (!tournament.scoreEnabled) input.sides = input.sides?.map((s) => ({ ...s, score: null }));
      matchInputValidator.validateSideResults(input.sides ?? [], tournament);
    } else if (!tournament.scoreEnabled && input.status === "reported") {
      matchInputValidator.validateWinnerRequired(input.winnerPosition, tournament.allowDraw ?? false);
      input.scoreA = null;
      input.scoreB = null;
    } else if (input.status === "reported" && input.scoreA != null && input.scoreB != null) {
      matchInputValidator.validateScores(input.scoreA, input.scoreB);
      matchInputValidator.validateScoreRange(input.scoreA, input.scoreB, tournament.minScore, tournament.maxScore);
      await matchInputValidator.validateDrawAllowed(
        input.tournamentId,
        input.scoreA,
        input.scoreB,
        input.winnerPosition,
      );
    }

    if (input.playedAt) {
      const playerIds = await this.resolvePlayerIds(input, tournament);
      await this.validateNoPlayerConflict(playerIds, input.playedAt, input.tournamentId);
    }

    if (input.challengeId) {
      await challengeService.assertMatchLinkable(input.challengeId, input.tournamentId, sidePlayers(input.sides), {
        playedAt: input.playedAt ? new Date(input.playedAt) : new Date(),
        requireActive: true,
      });
    }
  }

  private async handleReportedCreation(
    matchId: string,
    input: CreateMatchInput,
    createdBy: string,
    tournament: NonNullable<TournamentFromRepository>,
  ) {
    const creator = await userRepository.getById(createdBy);
    if (creator?.role !== "kiosk") {
      await matchConfirmationRepository.upsert({
        matchId,
        playerId: createdBy,
        isConfirmed: true,
        isContested: false,
      });

      if (tournament.validationMode === "none") {
        await this.finalizeMatch(matchId, { finalizationReason: "auto_validation" }, createdBy);
        await this.triggerStandingsRecalcIfNeeded(input.tournamentId, matchId);
        await matchNotificationBuilder.notifyMatchCreated(matchId, createdBy, tournament.name);
        return await matchRepository.getById(matchId);
      }

      if (tournament.validationMode === "auto" && (creator?.trustScoreCount ?? 0) >= TRUST_SCORE_THRESHOLD) {
        await this.finalizeMatch(matchId, { finalizationReason: "trust_score" }, createdBy);
        await this.triggerStandingsRecalcIfNeeded(input.tournamentId, matchId);
        await matchNotificationBuilder.notifyMatchCreated(matchId, createdBy, tournament.name);
        return await matchRepository.getById(matchId);
      }
    }

    await this.checkAndFinalizeMatch(matchId);
    await this.triggerStandingsRecalcIfNeeded(input.tournamentId, matchId);

    const refreshed = await matchRepository.getById(matchId);
    if (refreshed?.status === "reported") {
      await matchNotificationBuilder.notifyMatchValidationRequired(matchId, createdBy);
      this.scheduleProvisionalRecompute(input.tournamentId);
    } else {
      await matchNotificationBuilder.notifyMatchCreated(matchId, createdBy, tournament.name);
    }

    return await matchRepository.getById(matchId);
  }

  private async triggerStandingsRecalcIfNeeded(tournamentId: string, matchId?: string): Promise<void> {
    const tournament = await matchRepository.getTournament(tournamentId);
    if (tournament?.mode === "championship") {
      if (tournament.teamMode === "flex" && tournament.championshipConfig) {
        await standingsService.recalculatePointsInternal(tournamentId);
      } else {
        await standingsService.invalidateCache(tournamentId);
      }
    }
    if (matchId) {
      const playerIds = await matchRepository.getPlayerIdsForMatch(matchId);
      if (playerIds.length > 0) {
        await playerComputedDataRepository.deleteMany(playerIds);
      }
    }
  }

  private async autoRegisterRankedPlayers(input: CreateMatchInput): Promise<void> {
    const allPlayerIds = (input.sides ?? []).flatMap((s) => s.playerIds ?? []);
    for (const playerId of allPlayerIds) {
      const existing = await participantRepository.findParticipationAnyStatus(playerId, input.tournamentId);
      // A player who left comes back by playing; one an organizer removed does not
      if (existing?.status === "active" || existing?.status === "removed") continue;
      await participantRepository.createParticipation(playerId, input.tournamentId);
    }
  }

  private async getAndValidateTournament(tournamentId: string) {
    const tournament = await matchRepository.getTournament(tournamentId);
    if (!tournament) {
      throw new NotFoundError(ErrorCode.TOURNAMENT_NOT_FOUND);
    }

    if (!["open", "ongoing"].includes(tournament.status)) {
      throw new BadRequestError(ErrorCode.TOURNAMENT_INVALID_STATUS);
    }

    return tournament;
  }

  private async checkCreatePermissions(
    input: CreateMatchInput,
    createdBy: string,
    tournament: NonNullable<TournamentFromRepository>,
  ) {
    await matchPermissionValidator.checkCreatePermissions(input, createdBy, tournament);
  }

  private async validateMatchInput(input: CreateMatchInput, tournament: NonNullable<TournamentFromRepository>) {
    await matchInputValidator.validateMatchInput(input, tournament);
  }

  private async createMatchRecord(input: CreateMatchInput, createdBy: string, tournament?: TournamentFromRepository) {
    const matchData: CreateMatchData = {
      tournamentId: input.tournamentId,
      sides: input.sides ?? [],
      status: input.status ?? ("scheduled" as const),
      createdBy,
      playedAt: input.playedAt ? new Date(input.playedAt) : undefined,
      challengeId: input.challengeId ?? null,
    };

    if (input.status === "reported" && input.scoreA !== undefined && input.scoreB !== undefined) {
      matchData.scoreA = input.scoreA;
      matchData.scoreB = input.scoreB;
      matchData.reportProof = input.reportProof;
      matchData.outcomeTypeId = input.outcomeTypeId;
      matchData.outcomeReasonId = input.outcomeReasonId;
      matchData.reportedBy = createdBy;
      matchData.confirmationDeadline = this.getDeadlineForTournament(tournament) ?? undefined;
      const winnerPosition = this.deriveWinnerFromScores(input.scoreA, input.scoreB, input.winnerPosition);
      if (winnerPosition !== undefined) matchData.winnerPosition = winnerPosition;
    }

    const carriesResult = usesSideResults(input.sides) || (input.scoreA !== undefined && input.scoreB !== undefined);
    if (input.status === "reported" && carriesResult) {
      if (input.scoreA !== undefined) matchData.scoreA = input.scoreA;
      if (input.scoreB !== undefined) matchData.scoreB = input.scoreB;
      matchData.reportProof = input.reportProof;
      matchData.outcomeTypeId = input.outcomeTypeId;
      matchData.outcomeReasonId = input.outcomeReasonId;
      matchData.reportedBy = createdBy;
      matchData.confirmationDeadline = this.getDeadlineForTournament(tournament) ?? undefined;
      const winnerPosition = usesSideResults(input.sides)
        ? undefined
        : this.deriveWinnerFromScores(input.scoreA ?? null, input.scoreB ?? null, input.winnerPosition);
      if (winnerPosition !== undefined) matchData.winnerPosition = winnerPosition;
    }

    return await matchRepository.create(matchData);
  }

  private async validateMatchRules(
    input: CreateMatchInput & { matchId?: string },
    tournament: NonNullable<TournamentFromRepository>,
  ) {
    await matchRuleValidator.validateMatchRules(input, tournament);
  }

  async getMatchById(id: string) {
    const match = await matchRepository.getById(id);
    if (!match) {
      throw new NotFoundError(ErrorCode.MATCH_NOT_FOUND);
    }
    return match;
  }

  async listMatches(filters?: { tournamentId?: string; status?: MatchStatus; round?: number; playerId?: string }) {
    return await matchRepository.list(filters);
  }

  /**
   * `viewerId` narrows the page to the competitions that caller may see — null for
   * an anonymous request, which leaves only the ones attached to no organization.
   */
  async listMatchCards(filters: ListMatchCardsQuery, viewerId: string | null): Promise<PaginatedMatchCards> {
    const visibleOrganizationIds = await visibleOrganizationIdsFor(viewerId);
    const { data: rows, total } = await matchRepository.listMatchCards(filters, visibleOrganizationIds, viewerId);
    if (rows.length === 0) return { data: [], total: 0, hasMore: false };

    const matchIds = rows.map((r) => r.matchId);
    const sidesData = await matchSidesRepository.getByMatchIds(matchIds);

    const sidesByMatch = new Map<string, typeof sidesData>();
    for (const side of sidesData) {
      if (!sidesByMatch.has(side.matchId)) sidesByMatch.set(side.matchId, []);
      sidesByMatch.get(side.matchId)!.push(side);
    }

    const mvpByMatch = await voteService.mvpOfMatches(
      rows.map((r) => ({ id: r.matchId, tournamentId: r.tournamentId })),
    );

    const data: ClientMatchCard[] = rows.map((row) => ({
      id: row.matchId,
      playedAt: row.playedAt ?? new Date(),
      status: row.status,
      tournament: {
        id: row.tournamentId,
        name: row.tournamentName,
        mode: row.tournamentMode,
        scoreEnabled: row.tournamentScoreEnabled,
      },
      sides: this.buildCardSides(sidesByMatch.get(row.matchId) ?? [], row.winnerSide, mvpByMatch.get(row.matchId)),
      outcomeType: row.outcomeTypeId ? { id: row.outcomeTypeId, name: row.outcomeTypeName ?? "" } : null,
      challengeId: row.challengeId,
      ...(filters.playerIds && {
        playerId: filters.playerIds.split(",")[0],
        ...playerDeltasForMode(row),
      }),
    }));

    return {
      data,
      total,
      hasMore: filters.offset + filters.limit < total,
    };
  }

  /** Card sides in position order; a side wins when it stands alone in first place. */
  private buildCardSides(
    sides: Awaited<ReturnType<typeof matchSidesRepository.getByMatchIds>>,
    winnerSide: string | null,
    mvpIds: string[] | undefined,
  ): ClientMatchCard["sides"] {
    const ordered = [...sides].sort((a, b) => a.position - b.position);
    const ranks = resolveStoredRanks(ordered, winnerSide);
    return ordered.map((s) => ({
      position: s.position,
      score: s.score,
      rank: s.rank ?? null,
      isWinner: sideOutcome(ranks, s.position).isWin,
      teamName: s.entry.team?.name ?? null,
      players: s.entry.players.map((p) => ({
        id: p.player.id,
        displayName: p.player.displayName,
        shortName: p.player.shortName ?? p.player.displayName.slice(0, 8),
        ...(mvpIds?.includes(p.player.id) && { isMvp: true }),
      })),
    }));
  }

  async updateMatch(id: string, input: UpdateMatchInput, updatedBy: string) {
    const match = await this.getMatchById(id);
    if (match.status === "finalized") {
      // A correction only touches the result: the line-up of a finalized match is settled.
      if (input.sides && lineupChanged(match.sides, input.sides))
        matchStatusValidator.validateNotFinalized(match.status);
      return await this.correctFinalizedMatch(id, match, input, updatedBy);
    }
    const tournament = await matchRepository.getTournament(match.tournamentId);

    await this.runUpdateValidations(id, match, updatedBy, tournament);
    const lineup = await this.resolveLineupChange(id, match, input, updatedBy, tournament);
    // Played outside the series window, the match goes on as an ordinary one.
    const leavesChallenge =
      !!match.challengeId && !(await challengeService.isInWindow(match.challengeId, new Date(input.playedAt)));
    if (match.challengeId && !leavesChallenge) {
      // A challenge match keeps its sides.
      const sides = lineup
        ? sidePlayers(lineup.sides)
        : [...match.sides].sort((x, y) => x.position - y.position).map((s) => s.players.map((p) => p.id));
      await challengeService.assertMatchLinkable(match.challengeId, match.tournamentId, sides, {
        playedAt: new Date(input.playedAt),
        requireActive: false,
      });
    }

    const isRevision = (!!lineup && match.status !== "scheduled") || this.isResultRevision(match, input);
    const updateData = await this.buildUpdateMatchData(id, input, match, tournament, updatedBy, isRevision, lineup);
    if (leavesChallenge) updateData.challengeId = null;
    const result = await matchRepository.update(id, updateData);
    await notificationService.deleteActionsByMatchId(id);
    if (lineup) await this.dropLeftPlayers(id, match, lineup.playerIds);
    if (leavesChallenge) challengeNotifier.broadcast(match.tournamentId);

    if (isRevision) {
      await this.handleResultRevision(id, match, updatedBy);
    } else if (input.status === "reported") {
      await this.handleReportedUpdate(id, updatedBy);
    }

    await matchRealtimeService.notifyMatchUpdated(id);
    return result;
  }

  /**
   * A revision is a change to the result of a match that already carries one. It is the
   * replacement for the score counter-proposal: rather than an opponent submitting a
   * rival score, the author fixes their own entry and the opponents vote again.
   */
  private isResultRevision(
    match: NonNullable<Awaited<ReturnType<typeof matchRepository.getById>>>,
    input: UpdateMatchInput,
  ): boolean {
    if (match.status !== "reported" && match.status !== "disputed") return false;

    return (
      input.sideResults !== undefined ||
      input.scoreA !== undefined ||
      input.scoreB !== undefined ||
      input.winnerPosition !== undefined ||
      input.outcomeTypeId !== undefined ||
      input.outcomeReasonId !== undefined
    );
  }

  /**
   * The new line-up when an update changes it, checked like a new match: team sizes,
   * side cap, partner and opponent caps, schedule clashes. Undefined when unchanged. A
   * player who is not an organizer can only fix a line-up they still play in.
   */
  private async resolveLineupChange(
    id: string,
    match: NonNullable<Awaited<ReturnType<typeof matchRepository.getById>>>,
    input: UpdateMatchInput,
    updatedBy: string,
    tournament: TournamentFromRepository,
  ): Promise<{ sides: MatchSideInput[]; playerIds: string[] } | undefined> {
    if (!input.sides || !tournament || !lineupChanged(match.sides, input.sides)) return undefined;
    // A drawn match keeps its line-up; a match with a result needs the result of the new sides.
    if (drawsItsMatches(tournament)) throw new ForbiddenError(ErrorCode.INSUFFICIENT_PERMISSIONS);
    const sendsResult =
      input.sideResults !== undefined ||
      input.scoreA !== undefined ||
      input.scoreB !== undefined ||
      input.winnerPosition !== undefined;
    if (match.status !== "scheduled" && !sendsResult) throw new BadRequestError(ErrorCode.MATCH_RANKING_REQUIRED);
    const sides = input.sides.map(({ position, playerIds, teamId }) => ({ position, playerIds, teamId }));
    const lineupInput = { tournamentId: match.tournamentId, sides, matchId: id } as CreateMatchInput & {
      matchId: string;
    };
    await this.validateMatchInput(lineupInput, tournament);
    await this.validateMatchRules(lineupInput, tournament);

    const playerIds = await this.resolvePlayerIds(lineupInput, tournament);
    if (!playerIds.includes(updatedBy) && !(await this.canManageMatches(match.tournamentId, updatedBy))) {
      throw new ForbiddenError(ErrorCode.INSUFFICIENT_PERMISSIONS);
    }
    await this.validateNoPlayerConflict(playerIds, input.playedAt ?? match.playedAt, match.tournamentId, id);
    if (tournament.mode === "ranked") await this.autoRegisterRankedPlayers(lineupInput);
    return { sides, playerIds };
  }

  /** Players taken off the line-up leave their confirmation and the votes they cast or got. */
  private async dropLeftPlayers(
    id: string,
    previous: NonNullable<Awaited<ReturnType<typeof matchRepository.getById>>>,
    playerIds: string[],
  ): Promise<void> {
    const kept = new Set(playerIds);
    const left = previous.sides.flatMap((s) => s.players.map((p) => p.id)).filter((pid) => !kept.has(pid));
    for (const playerId of left) await matchConfirmationRepository.delete(id, playerId);
    await voteService.onLineupChanged(id, playerIds);
  }

  private async runUpdateValidations(
    id: string,
    match: NonNullable<Awaited<ReturnType<typeof matchRepository.getById>>>,
    updatedBy: string,
    tournament: TournamentFromRepository,
  ): Promise<void> {
    const canManage = await this.canManageMatches(match.tournamentId, updatedBy);
    if (!canManage) {
      const isParticipant = await matchRepository.isUserInMatch(id, updatedBy);
      const isAuthor = match.result?.reportedBy === updatedBy || match.createdBy === updatedBy;
      const isEditableByAuthor = ["reported", "disputed"].includes(match.status);

      const allowed = isParticipant && (match.status === "scheduled" || (isAuthor && isEditableByAuthor));
      if (!allowed) {
        throw new ForbiddenError(ErrorCode.INSUFFICIENT_PERMISSIONS);
      }
    }

    if (match.status === "confirmed") {
      throw new BadRequestError(ErrorCode.MATCH_ALREADY_CONFIRMED);
    }

    matchStatusValidator.validateNotFinalized(match.status);

    if (tournament?.mode === "bracket") {
      const sides = (match as { sides?: { entryId: string }[] }).sides ?? [];
      if (sides.length < 2) {
        throw new BadRequestError(ErrorCode.BRACKET_MATCH_TEAMS_NOT_READY);
      }
    }
  }

  private async buildUpdateMatchData(
    id: string,
    input: UpdateMatchInput,
    match: NonNullable<Awaited<ReturnType<typeof matchRepository.getById>>>,
    tournament: TournamentFromRepository,
    updatedBy: string,
    isRevision = false,
    lineup?: { sides: MatchSideInput[]; playerIds: string[] },
  ): Promise<UpdateMatchData> {
    // The status is never copied from the input: the only transition a client may ask
    // for here is "reported", applied below once the result passes validation. Result
    // fields only travel with it, so rescheduling a match never settles a 0-0 draw.
    const writesResult = input.status === "reported" || isRevision;
    const updateData: UpdateMatchData = writesResult ? this.pickResultFields(input) : {};
    if (input.playedAt !== undefined) {
      updateData.playedAt = new Date(input.playedAt);
      // A new line-up was already checked against the new date.
      if (!lineup) {
        const playerIds = await matchRepository.getPlayerIdsForMatch(id);
        await this.validateNoPlayerConflict(playerIds, input.playedAt, match.tournamentId, id);
      }
    }
    if (lineup) updateData.sides = lineup.sides;

    if (writesResult) {
      await this.validateUpdatedResult(input, lineup ? withNewLineup(match, lineup.sides) : match, tournament);

      // A corrected entry re-opens the validation round, including on a contested match.
      updateData.status = "reported";
      updateData.reportedBy = updatedBy;
      updateData.confirmationDeadline = this.getDeadlineForTournament(tournament);
    }
    return updateData;
  }

  private pickResultFields(input: UpdateMatchInput): UpdateMatchData {
    const data: UpdateMatchData = {};
    if (input.scoreA !== undefined) data.scoreA = input.scoreA;
    if (input.scoreB !== undefined) data.scoreB = input.scoreB;
    if (input.reportProof !== undefined) data.reportProof = input.reportProof;
    if (input.outcomeTypeId !== undefined) data.outcomeTypeId = input.outcomeTypeId;
    if (input.outcomeReasonId !== undefined) data.outcomeReasonId = input.outcomeReasonId;
    if (input.winnerPosition !== undefined) data.winnerPosition = input.winnerPosition;
    if (input.sideResults !== undefined) data.sideResults = input.sideResults;
    return data;
  }

  /**
   * Runs the same checks as a report on the result an update is about to store. A
   * scheduled match carries no result yet, so its first one must be complete: without
   * this, `{ status: "reported" }` alone would record a 0-0 nobody entered.
   */
  private async validateUpdatedResult(
    input: UpdateMatchInput,
    match: NonNullable<Awaited<ReturnType<typeof matchRepository.getById>>>,
    tournament: TournamentFromRepository,
  ): Promise<void> {
    const isFirstResult = match.status === "scheduled";
    await matchInputValidator.validateOutcomeType(match.tournamentId, input.outcomeTypeId, match.outcomeTypeId ?? null);

    if (input.sideResults !== undefined || (match.sides?.length ?? 0) > 2) {
      this.validateUpdatedSideResults(input, match, tournament);
      return;
    }

    if (tournament?.scoreEnabled === false) {
      if (isFirstResult || input.winnerPosition !== undefined) {
        matchInputValidator.validateWinnerRequired(input.winnerPosition, tournament.allowDraw ?? false);
      }
      return;
    }

    if (isFirstResult && (input.scoreA == null || input.scoreB == null)) {
      throw new BadRequestError(ErrorCode.MATCH_INVALID_SCORE);
    }

    // A revision can carry only an outcome change: the untouched side keeps the
    // score already stored, never 0, or the range and draw checks below would
    // validate a result the match never had.
    const scoreA = input.scoreA ?? match.sides[0]?.score ?? 0;
    const scoreB = input.scoreB ?? match.sides[1]?.score ?? 0;
    matchInputValidator.validateScores(scoreA, scoreB);
    matchInputValidator.validateScoreRange(scoreA, scoreB, tournament?.minScore, tournament?.maxScore);
    await matchInputValidator.validateDrawAllowed(match.tournamentId, scoreA, scoreB, input.winnerPosition);
  }

  /**
   * The per-side counterpart of `validateUpdatedResult`. A match of 3+ sides can only take
   * a ranking: the two-side fields would name a winner among two sides out of N. A
   * revision may still carry an outcome change alone, keeping the stored ranking.
   */
  private validateUpdatedSideResults(
    input: SideResultsPayload,
    match: NonNullable<Awaited<ReturnType<typeof matchRepository.getById>>>,
    tournament: TournamentFromRepository,
  ): void {
    const sendsLegacyResult =
      input.scoreA !== undefined || input.scoreB !== undefined || input.winnerPosition !== undefined;
    if (!input.sideResults) {
      if (match.status === "scheduled" || sendsLegacyResult) {
        throw new BadRequestError(ErrorCode.MATCH_RANKING_REQUIRED);
      }
      return;
    }
    if (input.sideResults.length !== match.sides.length || !tournament) {
      throw new BadRequestError(ErrorCode.MATCH_RANKING_REQUIRED);
    }
    input.sideResults = mergeStoredScores(input.sideResults, match.sides, tournament.scoreEnabled);
    matchInputValidator.validateSideResults(input.sideResults, tournament);
  }

  /**
   * Every confirmation collected on the previous score is dropped: opponents validated a
   * result that no longer exists. Without this reset an organizer could finalize a
   * corrected score on a stale approval.
   */
  private async handleResultRevision(
    matchId: string,
    previous: NonNullable<Awaited<ReturnType<typeof matchRepository.getById>>>,
    updatedBy: string,
  ): Promise<void> {
    await matchConfirmationRepository.resetConfirmationsExcept(matchId, updatedBy);

    const isParticipant = await matchRepository.isUserInMatch(matchId, updatedBy);
    const updater = await userRepository.getById(updatedBy);
    if (isParticipant && updater?.role !== "kiosk") {
      await matchConfirmationRepository.upsert({
        matchId,
        playerId: updatedBy,
        isConfirmed: true,
        isContested: false,
      });
    }

    const refreshed = await matchRepository.getById(matchId);
    await matchMessageService.postSystem(matchId, "matchMessages.RESULT_REVISED", {
      authorName: updater?.displayName ?? null,
      previousScore: this.formatScore(previous),
      newScore: this.formatScore(refreshed),
    });

    await this.checkAndFinalizeMatch(matchId);

    const afterCheck = await matchRepository.getById(matchId);
    if (afterCheck?.status === "reported") {
      await matchNotificationBuilder.notifyMatchValidationRequired(matchId, updatedBy);
      this.scheduleProvisionalRecompute(previous.tournamentId);
    }
  }

  /** "3 - 1", or "3 - 1 - 0" for three sides: every side's score in position order. */
  private formatScore(match: Awaited<ReturnType<typeof matchRepository.getById>>): string {
    const sides = [...(match?.sides ?? [])].sort((a, b) => a.position - b.position);
    if (sides.length === 0) return "0 - 0";
    return sides.map((s) => s.score ?? 0).join(" - ");
  }

  /**
   * The score, or the winning side's names when the tournament keeps no score: a
   * correction can then only change who won, and "0 - 0" twice would say nothing.
   */
  private formatResult(
    match: Awaited<ReturnType<typeof matchRepository.getById>>,
    tournament: TournamentFromRepository,
  ): string {
    if (tournament?.scoreEnabled !== false) return this.formatScore(match);
    if ((match?.sides.length ?? 0) > 2) return this.formatRanking(match);

    const winner = match?.sides?.find((s) => s.isWinner);
    if (!winner) return "=";
    return winner.players.map((p) => p.displayName).join(" / ");
  }

  /** "1. Alice · 2. Bob / Carol · 2. Dan": the placement of every side, best first. */
  private formatRanking(match: Awaited<ReturnType<typeof matchRepository.getById>>): string {
    const sides = [...(match?.sides ?? [])].sort(
      (a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity) || a.position - b.position,
    );
    return sides.map((s) => `${s.rank ?? "?"}. ${s.players.map((p) => p.displayName).join(" / ")}`).join(" · ");
  }

  private async handleReportedUpdate(matchId: string, updatedBy: string): Promise<void> {
    const isParticipant = await matchRepository.isUserInMatch(matchId, updatedBy);
    if (isParticipant) {
      const updater = await userRepository.getById(updatedBy);
      if (updater?.role !== "kiosk") {
        await matchConfirmationRepository.upsert({
          matchId,
          playerId: updatedBy,
          isConfirmed: true,
          isContested: false,
        });
      }
    }
    await this.checkAndFinalizeMatch(matchId);
    const refreshed = await matchRepository.getById(matchId);
    if (refreshed?.status === "reported") {
      await matchNotificationBuilder.notifyMatchValidationRequired(matchId, updatedBy);
    }
  }

  async deleteMatch(id: string, deletedBy: string) {
    const match = await this.getMatchById(id);

    const canManage = await this.canManageMatches(match.tournamentId, deletedBy);
    if (!canManage) {
      throw new ForbiddenError(ErrorCode.INSUFFICIENT_PERMISSIONS);
    }

    matchStatusValidator.validateCanDelete(match.status);

    // matches.id is cleared from the notifications rather than cascading, so anything
    // still pointing at this match has to go before the match itself does.
    await notificationService.deleteActionsByMatchId(id);
    await matchRepository.delete(id);

    return { success: true, message: t("messages.MATCH_DELETED") };
  }

  async reportMatchResult(id: string, input: ReportMatchResultInput, reportedBy: string) {
    const match = await this.getMatchById(id);
    await this.validateReportPermissions(id, reportedBy);
    this.validateReportStatus(match.status);
    const tournament = await matchRepository.getTournament(match.tournamentId);
    await this.validateReportedResult(match, input, tournament);
    await matchInputValidator.validateOutcomeType(match.tournamentId, input.outcomeTypeId, match.outcomeTypeId ?? null);

    const updateData = this.buildReportUpdateData(input, match, reportedBy);
    updateData.confirmationDeadline = this.getDeadlineForTournament(tournament);

    const updatedMatch = await matchRepository.update(id, updateData);

    await matchConfirmationRepository.upsert({
      matchId: id,
      playerId: reportedBy,
      isConfirmed: true,
      isContested: false,
    });

    // A re-report on a contested match is a correction: opponents vote again.
    if (match.status === "disputed") {
      await matchConfirmationRepository.resetConfirmationsExcept(id, reportedBy);
    }

    const reporterUser = await userRepository.getById(reportedBy);
    await matchMessageService.postSystem(id, "matchMessages.RESULT_REPORTED", {
      authorName: reporterUser?.displayName ?? null,
      score: this.formatScore(await matchRepository.getById(id)),
    });

    if (tournament?.validationMode === "none") {
      await this.finalizeMatch(id, { finalizationReason: "auto_validation" }, reportedBy);
      return await matchRepository.getById(id);
    }

    if (tournament?.validationMode === "auto") {
      const reporter = await userRepository.getById(reportedBy);
      if ((reporter?.trustScoreCount ?? 0) >= TRUST_SCORE_THRESHOLD) {
        await this.finalizeMatch(id, { finalizationReason: "trust_score" }, reportedBy);
        return await matchRepository.getById(id);
      }
    }

    await this.checkAndFinalizeMatch(id);

    const refreshed = await matchRepository.getById(id);
    if (refreshed?.status === "reported") {
      await matchNotificationBuilder.notifyMatchValidationRequired(id, reportedBy);
    }

    if (refreshed?.status === "reported") {
      this.scheduleProvisionalRecompute(match.tournamentId);
    }

    await matchRealtimeService.notifyMatchUpdated(id);
    return updatedMatch;
  }

  private async validateReportPermissions(matchId: string, userId: string) {
    await matchPermissionValidator.validateReportPermissions(matchId, userId);
  }

  private validateReportStatus(status: MatchStatus): void {
    matchStatusValidator.validateReportStatus(status);
  }

  private async validateReportedResult(
    match: NonNullable<Awaited<ReturnType<typeof matchRepository.getById>>>,
    input: ReportMatchResultInput,
    tournament: TournamentFromRepository,
  ) {
    if (input.sideResults !== undefined || (match.sides?.length ?? 0) > 2) {
      this.validateUpdatedSideResults(input, { ...match, status: "scheduled" }, tournament);
      return;
    }
    if (input.scoreA == null || input.scoreB == null) {
      throw new BadRequestError(ErrorCode.MATCH_INVALID_SCORE);
    }
    matchInputValidator.validateScores(input.scoreA, input.scoreB);
    matchInputValidator.validateScoreRange(input.scoreA, input.scoreB, tournament?.minScore, tournament?.maxScore);
    await matchInputValidator.validateDrawAllowed(match.tournamentId, input.scoreA, input.scoreB, input.winnerPosition);
  }

  private buildReportUpdateData(
    input: ReportMatchResultInput,
    _match: Awaited<ReturnType<typeof matchRepository.getById>>,
    reportedBy: string,
  ): UpdateMatchData {
    const base: UpdateMatchData = {
      status: "reported",
      reportProof: input.reportProof,
      outcomeTypeId: input.outcomeTypeId,
      outcomeReasonId: input.outcomeReasonId,
      reportedBy,
    };
    if (input.sideResults) return { ...base, sideResults: input.sideResults };
    return {
      ...base,
      scoreA: input.scoreA,
      scoreB: input.scoreB,
      winnerPosition:
        this.deriveWinnerFromScores(input.scoreA ?? null, input.scoreB ?? null, input.winnerPosition) ?? null,
    };
  }

  async confirmMatch(id: string, _input: ConfirmMatchInput, confirmedBy: string) {
    const match = await this.getMatchById(id);

    const confirmer = await userRepository.getById(confirmedBy);
    if (confirmer?.role === "kiosk") {
      throw new ForbiddenError(ErrorCode.INSUFFICIENT_PERMISSIONS);
    }

    const isParticipant = await matchRepository.isUserInMatch(id, confirmedBy);
    if (!isParticipant) {
      throw new ForbiddenError(ErrorCode.NOT_A_PARTICIPANT);
    }

    if (!["reported", "disputed"].includes(match.status)) {
      throw new BadRequestError(ErrorCode.MATCH_INVALID_STATUS);
    }

    await this.recordAgreement(id, match, confirmedBy);

    return await matchRepository.getById(id);
  }

  async contestMatch(id: string, input: ContestMatchInput, contestedBy: string) {
    const match = await this.getMatchById(id);

    const contester = await userRepository.getById(contestedBy);
    if (contester?.role === "kiosk") {
      throw new ForbiddenError(ErrorCode.INSUFFICIENT_PERMISSIONS);
    }

    const isParticipant = await matchRepository.isUserInMatch(id, contestedBy);
    if (!isParticipant) {
      throw new ForbiddenError(ErrorCode.NOT_A_PARTICIPANT);
    }

    if (!["reported", "disputed"].includes(match.status)) {
      throw new BadRequestError(ErrorCode.MATCH_INVALID_STATUS);
    }

    await matchConfirmationRepository.upsert({
      matchId: id,
      playerId: contestedBy,
      isConfirmed: false,
      isContested: true,
    });

    const originalReporter = match.result?.reportedBy;
    if (originalReporter) {
      await userRepository.resetTrustScore(originalReporter);
    }

    await this.applyDisputeOutcome(id, match.tournamentId, contestedBy, input.contestationReason);

    return await matchRepository.getById(id);
  }

  async respondToMatch(id: string, input: RespondToMatchInput, respondedBy: string) {
    const match = await this.getMatchById(id);

    const responder = await userRepository.getById(respondedBy);
    if (responder?.role === "kiosk") {
      throw new ForbiddenError(ErrorCode.INSUFFICIENT_PERMISSIONS);
    }

    const isParticipant = await matchRepository.isUserInMatch(id, respondedBy);
    if (!isParticipant) {
      throw new ForbiddenError(ErrorCode.NOT_A_PARTICIPANT);
    }

    if (match.status === "finalized") {
      return this.handlePostFinalizationResponse(id, match, input, respondedBy);
    }

    return this.handlePreFinalizationResponse(id, match, input, respondedBy);
  }

  /**
   * Mirror of handlePreFinalizationResponse for a result that is already settled. A
   * player may contest it during the dispute window, and change their mind as often as
   * they like: the conversation is what settles it, not the order in which the buttons
   * were pressed. Only filing a contestation is time-boxed — withdrawing one is not.
   */
  private async handlePostFinalizationResponse(
    id: string,
    match: NonNullable<Awaited<ReturnType<typeof matchRepository.getById>>>,
    input: RespondToMatchInput,
    respondedBy: string,
  ) {
    if (input.type === "agree") {
      // Taking a contestation back de-escalates: it stays possible once the window has
      // closed, otherwise an expired dispute would keep the organizers on the hook with
      // an arbitration request nobody can ever settle.
      await this.withdrawPostFinalizationDispute(id, respondedBy);
    } else {
      await this.assertPostDisputeAllowed(match);
      await this.recordPostFinalizationDispute(id, input, respondedBy);
      // Same sanction as a contestation before finalization: a result someone else
      // disputes no longer vouches for its author.
      const reporter = match.result?.reportedBy;
      if (reporter && reporter !== respondedBy) {
        await userRepository.resetTrustScore(reporter);
      }
    }

    return await matchRepository.getById(id);
  }

  /**
   * A finalized result is only contestable when nobody has already had the last word on
   * it: the timer or the trust score settled it, in a tournament whose mode leaves that
   * door open, and the window has not closed.
   */
  private async assertPostDisputeAllowed(
    match: NonNullable<Awaited<ReturnType<typeof matchRepository.getById>>>,
  ): Promise<void> {
    const tournament = await matchRepository.getTournament(match.tournamentId);
    if (tournament?.validationMode !== "auto" && tournament?.validationMode !== "none") {
      throw new BadRequestError(ErrorCode.DISPUTE_NOT_ALLOWED_FOR_VALIDATION_MODE);
    }

    // A consensus is everyone's own signature, an override is an organizer's decision:
    // neither is reopened by contesting it again.
    const finalizationReason = match.result?.finalizationReason;
    if (finalizationReason !== "auto_validation" && finalizationReason !== "trust_score") {
      throw new BadRequestError(ErrorCode.DISPUTE_NOT_ALLOWED_FOR_VALIDATION_MODE);
    }

    const finalizedAt = match.result?.finalizedAt;
    if (!finalizedAt) {
      throw new BadRequestError(ErrorCode.MATCH_NOT_FOUND);
    }

    const daysSinceFinalization = (Date.now() - new Date(finalizedAt).getTime()) / (1000 * 60 * 60 * 24);
    if (daysSinceFinalization > POST_FINALIZATION_DISPUTE_DAYS) {
      throw new BadRequestError(ErrorCode.DISPUTE_WINDOW_EXPIRED);
    }
  }

  /**
   * Files a contestation against a settled result. Like a contestation of a live entry,
   * it lands in the thread — the system note says who disagrees, the reason follows as
   * their own message, where the others can answer it.
   */
  private async recordPostFinalizationDispute(
    id: string,
    input: RespondToMatchInput,
    respondedBy: string,
  ): Promise<void> {
    const alreadyDisputed = await matchConfirmationRepository.hasPlayerDisputedPostFinalization(id, respondedBy);
    if (alreadyDisputed) {
      throw new BadRequestError(ErrorCode.ALREADY_DISPUTED);
    }

    const sidePosition = await this.resolveSidePosition(id, respondedBy);

    await matchConfirmationRepository.upsert({
      matchId: id,
      playerId: respondedBy,
      isConfirmed: false,
      isContested: true,
      contestationReason: input.reason,
      sidePosition,
      isPostFinalization: true,
    });

    const disputer = await userRepository.getById(respondedBy);
    await matchMessageService.postSystem(id, "matchMessages.RESULT_DISPUTED_POST", {
      authorName: disputer?.displayName ?? null,
    });
    await matchMessageService.postUserNote(id, respondedBy, input.reason);

    await matchNotificationBuilder.notifyPostFinalizationDispute(id, respondedBy);
    await matchRealtimeService.notifyMatchUpdated(id);
  }

  /**
   * The contester accepts the result after all. Unlike a withdrawal before finalization
   * there is no validation round to re-open: the match was and stays finalized, so only
   * the contestation and the arbitration request the organizers received are dropped.
   */
  private async withdrawPostFinalizationDispute(id: string, respondedBy: string): Promise<void> {
    const hasDisputed = await matchConfirmationRepository.hasPlayerDisputedPostFinalization(id, respondedBy);
    if (!hasDisputed) {
      throw new BadRequestError(ErrorCode.CANNOT_AGREE_AFTER_FINALIZATION);
    }

    await matchConfirmationRepository.delete(id, respondedBy, true);
    await notificationService.deleteActionsByMatchIdAndType(id, "MATCH_POST_DISPUTE");

    const withdrawer = await userRepository.getById(respondedBy);
    await matchMessageService.postSystem(id, "matchMessages.POST_DISPUTE_WITHDRAWN", {
      authorName: withdrawer?.displayName ?? null,
    });

    await matchRealtimeService.notifyMatchUpdated(id);
  }

  private async handlePreFinalizationResponse(
    id: string,
    match: NonNullable<Awaited<ReturnType<typeof matchRepository.getById>>>,
    input: RespondToMatchInput,
    respondedBy: string,
  ) {
    if (!["reported", "disputed"].includes(match.status)) {
      throw new BadRequestError(ErrorCode.MATCH_INVALID_STATUS);
    }

    if (input.type === "agree") {
      await this.recordAgreement(id, match, respondedBy);

      return await matchRepository.getById(id);
    }

    // dispute
    const sidePosition = await this.resolveSidePosition(id, respondedBy);
    await matchConfirmationRepository.upsert({
      matchId: id,
      playerId: respondedBy,
      isConfirmed: false,
      isContested: true,
      sidePosition,
      isPostFinalization: false,
    });

    const originalReporter = match.result?.reportedBy;
    if (originalReporter) {
      await userRepository.resetTrustScore(originalReporter);
    }

    await this.applyDisputeOutcome(id, match.tournamentId, respondedBy, input.reason);

    return await matchRepository.getById(id);
  }

  /**
   * Record a player's approval of the current entry. Agreeing is also how a contester
   * changes their mind after the discussion: their contestation is wiped, and once the
   * last one is gone the match goes back to a normal validation round.
   */
  private async recordAgreement(
    id: string,
    match: NonNullable<Awaited<ReturnType<typeof matchRepository.getById>>>,
    playerId: string,
  ): Promise<void> {
    const side = await this.resolveSidePosition(id, playerId);

    await matchConfirmationRepository.upsert({
      matchId: id,
      playerId,
      isConfirmed: true,
      isContested: false,
      contestationReason: null,
      sidePosition: side,
      isPostFinalization: false,
    });

    if (match.status === "disputed") {
      const confirmations = await matchConfirmationRepository.getByMatchId(id);
      if (!this.detectContestation(confirmations)) {
        await this.applyDisputeWithdrawal(id, match.tournamentId, playerId);
      }
    }

    await notificationService.deleteActionsByMatchIdForUser(id, playerId);
    await this.checkAndFinalizeMatch(id);
    await matchRealtimeService.notifyMatchUpdated(id);
  }

  async validateMatch(input: CreateMatchInput & { matchId?: string; allPlayerIds?: string[] }) {
    const errors: string[] = [];
    const warnings: string[] = [];

    try {
      const tournament = await this.getTournamentForValidation(input);
      if (!tournament) {
        errors.push(t("errors.TOURNAMENT_NOT_FOUND"));
        return { valid: false, errors, warnings };
      }

      if (!this.isTournamentOpenForMatches(tournament)) {
        errors.push(t("errors.TOURNAMENT_INVALID_STATUS"));
        return { valid: false, errors, warnings };
      }

      await this.validateMatchInputForValidation(input, tournament, errors);
      await this.validateTournamentRulesForValidation(input, tournament, errors);
      if (tournament.mode === "ranked") {
        matchInputValidator.collectRankedPlayedAt(input.playedAt, errors);
      }
      await this.collectPlayedAtConflict(input, tournament, errors);
      await this.checkSimilarMatch(input, warnings, input.matchId);

      return {
        valid: errors.length === 0,
        errors,
        warnings,
        tournament: {
          id: tournament.id,
          name: tournament.name,
          teamMode: tournament.teamMode,
          status: tournament.status,
        },
      };
    } catch (error) {
      // A raw error message can carry internals (SQL, ids): log it, answer generically.
      logger.error({ err: error }, "Match validation failed");
      errors.push(t("errors.UNKNOWN"));
      return { valid: false, errors, warnings };
    }
  }

  private async getTournamentForValidation(input: CreateMatchInput) {
    return await matchRepository.getTournament(input.tournamentId);
  }

  private async collectPlayedAtConflict(
    input: CreateMatchInput & { matchId?: string; allPlayerIds?: string[] },
    tournament: NonNullable<TournamentFromRepository>,
    errors: string[],
  ): Promise<void> {
    if (!input.playedAt) return;

    const playerIds = input.allPlayerIds?.length ? input.allPlayerIds : await this.resolvePlayerIds(input, tournament);
    const conflict = await matchRepository.findPlayerConflictAtTime(
      playerIds,
      new Date(input.playedAt),
      input.tournamentId,
      input.matchId,
    );
    if (conflict) {
      errors.push(t("errors.PLAYER_SCHEDULE_CONFLICT", { playerName: conflict.playerName }));
    }
  }

  private isTournamentOpenForMatches(tournament: TournamentFromRepository): boolean {
    return tournament ? ["open", "ongoing"].includes(tournament.status) : false;
  }

  private async validateMatchInputForValidation(
    input: CreateMatchInput & { allPlayerIds?: string[] },
    tournament: NonNullable<TournamentFromRepository>,
    errors: string[],
  ) {
    await matchInputValidator.validateMatchInputForValidation(input, tournament, errors);
  }

  private async validateTournamentRulesForValidation(
    input: CreateMatchInput & { allPlayerIds?: string[] },
    tournament: NonNullable<TournamentFromRepository>,
    errors: string[],
  ) {
    let sides = input.sides ?? [];
    const hasFullComposition =
      sides.length >= 2 &&
      sides.every((s) => (tournament.teamMode === "static" ? !!s.teamId : (s.playerIds?.length ?? 0) > 0));

    if (!hasFullComposition) {
      // A 2-player flex match can only mean 1v1 — no need to wait for the
      // composition step to know the split, so rule checks (opponent/partner
      // limits) can run right away instead of only failing at match creation.
      if (tournament.teamMode !== "flex" || input.allPlayerIds?.length !== 2) return;
      sides = [
        { position: 1, playerIds: [input.allPlayerIds[0]] },
        { position: 2, playerIds: [input.allPlayerIds[1]] },
      ];
    }

    try {
      await this.validateMatchRules({ ...input, sides }, tournament);
    } catch (error) {
      if (error instanceof AppError) {
        const translatedMessage = t(`errors.${error.code}`, error.details || {});
        errors.push(translatedMessage);
      } else {
        const fallbackMessage = t("errors.UNKNOWN");
        errors.push(error instanceof Error ? error.message : fallbackMessage);
      }
    }
  }

  private async checkSimilarMatch(
    input: CreateMatchInput & { matchId?: string },
    warnings: string[],
    excludeMatchId?: string,
  ) {
    const sides = input.sides ?? [];
    if (sides.length < 2) return;

    try {
      const entryIds = await Promise.all(
        sides.map((side) =>
          entryRepository.findExistingEntry(input.tournamentId, side.teamId, side.playerIds).then((e) => e?.id),
        ),
      );

      if (entryIds.some((id) => !id)) return;

      const duplicates = await matchRepository.findMatchesWithSameEntries(
        input.tournamentId,
        entryIds as string[],
        excludeMatchId,
      );

      if (duplicates.length > 0) {
        warnings.push("Un match similaire existe déjà");
      }
    } catch (error) {
      logger.error({ err: error }, "Error checking for duplicate matches");
    }
  }

  private async checkAndFinalizeMatch(matchId: string) {
    const match = await matchRepository.getById(matchId);
    if (!match) return;

    if (match.status !== "reported") return;

    const participants = await matchRepository.getParticipationsByMatchId(matchId);
    if (participants.length === 0) return;

    const confirmations = await matchConfirmationRepository.getByMatchId(matchId);

    if (this.detectContestation(confirmations)) {
      await matchRepository.update(matchId, { status: "disputed" });
      return;
    }

    const tournament = await matchRepository.getTournament(match.tournamentId);
    if (tournament?.validationMode === "admin") return;
    // A scheduled match (bracket, drawn round) completed in a tournament without validation
    // counts at once, like a match created or reported there.
    const reason = tournament?.validationMode === "none" ? "auto_validation" : "consensus";

    if (
      reason === "auto_validation" ||
      this.hasMajorityAgreement(participants, confirmations, match.result?.reportedBy)
    ) {
      // A simultaneous confirmation may have finalized it first: nothing left to do.
      await this.finalizeMatch(matchId, { finalizationReason: reason }).catch((err) => {
        if (!(err instanceof AppError && err.code === ErrorCode.MATCH_ALREADY_FINALIZED)) throw err;
      });
    }
  }

  /**
   * A result stands once a strict majority of the sides agrees with it. The reporter's
   * side agrees by reporting, but never alone: with two sides that means the other side
   * confirms, exactly as before N-way matches. One entered by an outsider (kiosk, admin)
   * speaks for no side, so the majority has to come from confirmations: with two sides,
   * both — otherwise the winners alone could validate it.
   */
  private hasMajorityAgreement(
    participants: Awaited<ReturnType<typeof matchRepository.getParticipationsByMatchId>>,
    confirmations: Awaited<ReturnType<typeof matchConfirmationRepository.getByMatchId>>,
    reporter: string | null | undefined,
  ): boolean {
    const sideOf = (playerId: string | null | undefined) =>
      participants.find((p) => p.playerId === playerId)?.sidePosition;
    const agreeing = new Set(
      [reporter, ...confirmations.filter((c) => c.isConfirmed && !c.isContested).map((c) => c.playerId)]
        .map(sideOf)
        .filter((side) => side !== undefined),
    );
    const sideCount = new Set(participants.map((p) => p.sidePosition)).size;
    return agreeing.size > sideCount / 2 && agreeing.size >= 2;
  }

  async cancelMatch(id: string, cancelledBy: string) {
    const match = await this.getMatchById(id);

    const canceller = await userRepository.getById(cancelledBy);
    if (canceller?.role === "kiosk") {
      if (match.createdBy !== cancelledBy) {
        throw new ForbiddenError(ErrorCode.INSUFFICIENT_PERMISSIONS);
      }
    } else {
      await this.checkCancelPermissions(match, cancelledBy);
    }

    if (match.status === "finalized") {
      await this.cancelFinalizedMatch(id, match, cancelledBy);
      await voteService.onMatchCancelled(id);
      await challengeService.onMatchStatusChanged(match.challengeId, cancelledBy, "MATCH_CANCELLED");
      return await matchRepository.getById(id);
    }

    matchStatusValidator.validateCanCancel(match.status);

    const wasUnfinalized = ["reported", "disputed"].includes(match.status);
    await matchRepository.update(id, { status: "cancelled" });
    await voteService.onMatchCancelled(id);
    await notificationService.deleteActionsByMatchId(id);
    await challengeService.onMatchStatusChanged(match.challengeId, cancelledBy, "MATCH_CANCELLED");
    if (wasUnfinalized) {
      this.scheduleProvisionalRecompute(match.tournamentId);
    }

    await matchRealtimeService.notifyMatchUpdated(id);
    return await matchRepository.getById(id);
  }

  /**
   * A participant may withdraw a match they are part of, but not erase the result the
   * other side entered: that one is contested, not cancelled. Bracket matches belong to
   * the draw, so only its managers may cancel them.
   */
  private async checkCancelPermissions(
    match: NonNullable<Awaited<ReturnType<typeof matchRepository.getById>>>,
    cancelledBy: string,
  ): Promise<void> {
    if (await this.canManageMatches(match.tournamentId, cancelledBy)) return;

    const isParticipant = await matchRepository.isUserInMatch(match.id, cancelledBy);
    if (!isParticipant) {
      throw new ForbiddenError(ErrorCode.INSUFFICIENT_PERMISSIONS);
    }

    const tournament = await matchRepository.getTournament(match.tournamentId);
    if (drawsItsMatches(tournament)) {
      throw new ForbiddenError(ErrorCode.INSUFFICIENT_PERMISSIONS);
    }

    const hasResult = match.status === "reported" || match.status === "disputed";
    if (hasResult && match.result?.reportedBy !== cancelledBy) {
      throw new ForbiddenError(ErrorCode.INSUFFICIENT_PERMISSIONS);
    }
  }

  /**
   * Undoes the cancellation of a match that had been finalized: it is finalized again and
   * replayed from its date. Brackets are left out, their tree moved on without the match.
   */
  async restoreMatch(id: string, restoredBy: string) {
    const match = await this.getMatchById(id);
    if (!(await this.canManageMatches(match.tournamentId, restoredBy))) {
      throw new ForbiddenError(ErrorCode.INSUFFICIENT_PERMISSIONS);
    }
    const restorable =
      match.status === "cancelled" && !!match.result?.finalizedAt && match.tournament?.mode !== "bracket";
    if (!restorable) throw new ConflictError(ErrorCode.MATCH_NOT_RESTORABLE);

    await matchRepository.update(id, { status: "finalized" });
    const restorer = await userRepository.getById(restoredBy);
    await matchMessageService.postSystem(id, "matchMessages.MATCH_RESTORED", {
      authorName: restorer?.displayName ?? null,
    });
    await matchFinalizationOrchestrator.runPostFinalizationEffects(id, match.tournamentId);
    await challengeService.onMatchStatusChanged(match.challengeId, restoredBy, "MATCH_RESTORED");
    await matchRealtimeService.notifyMatchUpdated(id);
    return await matchRepository.getById(id);
  }

  private async cancelFinalizedMatch(id: string, match: MatchDetail, cancelledBy: string): Promise<void> {
    const tournament = await matchRepository.getTournament(match.tournamentId);
    const amend = await this.assertFinalizedAmendAllowed(match, tournament, cancelledBy, "cancel");

    await matchRepository.update(id, { status: "cancelled" });
    await this.settleFinalizedAmendment(match, amend, "cancel");
    await notificationService.deleteActionsByMatchId(id);

    const canceller = await userRepository.getById(cancelledBy);
    await matchMessageService.postSystem(id, "matchMessages.MATCH_CANCELLED", {
      authorName: canceller?.displayName ?? null,
    });
    await matchFinalizationOrchestrator.runPostCancellationEffects(
      id,
      match.tournamentId,
      match.playedAt ?? new Date(),
    );
    await matchRealtimeService.notifyMatchUpdated(id);
  }

  /**
   * Fixes the result of a finalized match. It stays finalized: an organizer's fix
   * becomes their decision (admin override), the author's own keeps its reason and
   * its finalization date, so the window it was granted does not restart. A kiosk
   * never corrects one: whoever stands at the shared device is not the author.
   */
  private async correctFinalizedMatch(id: string, match: MatchDetail, input: UpdateMatchInput, correctedBy: string) {
    const corrector = await userRepository.getById(correctedBy);
    if (!corrector || corrector.role === "kiosk") throw new ForbiddenError(ErrorCode.INSUFFICIENT_PERMISSIONS);

    const tournament = await matchRepository.getTournament(match.tournamentId);
    const amend = await this.assertFinalizedAmendAllowed(match, tournament, correctedBy, "correct");
    this.assertCorrectionFields(input, match);
    this.assertResultChanged(input, match);
    await this.validateUpdatedResult(input, match, tournament);

    const updateData = this.pickResultFields(input);
    if (amend.rights.isArbitration) {
      updateData.finalizationReason = "admin_override";
      updateData.finalizedBy = correctedBy;
    }
    const result = await matchRepository.update(id, updateData);
    await this.settleFinalizedAmendment(match, amend, "correct");
    await this.announceCorrection(match, tournament, corrector, amend.rights.isArbitration);

    await matchFinalizationOrchestrator.runPostCorrectionEffects(id, match.tournamentId);
    await matchRealtimeService.notifyMatchUpdated(id);
    return result;
  }

  /**
   * Only the result screen can be corrected. The date and the round shaped what came
   * after the match (MMR replay order, schedule): moving them is a cancellation.
   * The edit form always sends the date back, so an unchanged one is accepted.
   */
  private assertCorrectionFields(input: UpdateMatchInput, match: MatchDetail): void {
    const movesDate =
      input.playedAt !== undefined &&
      (!match.playedAt || new Date(input.playedAt).getTime() !== new Date(match.playedAt).getTime());
    const changesStatus = input.status !== undefined && input.status !== "reported";
    if (movesDate || changesStatus || input.round !== undefined) {
      throw new BadRequestError(ErrorCode.MATCH_CORRECTION_FIELDS_ONLY);
    }
  }

  /**
   * A correction that changes nothing would still lift the contestations, notify
   * every player and, from an organizer, settle the match as theirs: refused.
   */
  private assertResultChanged(input: UpdateMatchInput, match: MatchDetail): void {
    const score = (position: number) => match.sides.find((s) => s.position === position)?.score ?? null;
    const winner = match.sides.find((s) => s.isWinner)?.position ?? null;
    const differs = <T>(sent: T | undefined, stored: T | null) => sent !== undefined && (sent ?? null) !== stored;

    const changed =
      this.sideResultsDiffer(input.sideResults, match) ||
      differs(input.scoreA, score(1)) ||
      differs(input.scoreB, score(2)) ||
      differs(input.winnerPosition, winner) ||
      differs(input.outcomeTypeId, match.outcomeTypeId ?? null) ||
      differs(input.outcomeReasonId, match.outcomeReasonId ?? null);
    if (!changed) throw new BadRequestError(ErrorCode.MATCH_RESULT_UNCHANGED);
  }

  private sideResultsDiffer(results: MatchSideResultInput[] | undefined, match: MatchDetail): boolean {
    if (!results) return false;
    return results.some((result) => {
      const stored = match.sides.find((s) => s.position === result.position);
      if (!stored) return true;
      const scoreChanged = result.score !== undefined && (result.score ?? null) !== stored.score;
      return result.rank !== stored.rank || scoreChanged;
    });
  }

  /** Resolves who may amend a finalized match, through the rule the client shows too. */
  private async assertFinalizedAmendAllowed(
    match: MatchDetail,
    tournament: TournamentFromRepository,
    userId: string,
    kind: "correct" | "cancel",
  ): Promise<FinalizedAmendment> {
    const reportedBy = match.result?.reportedBy;
    const hadOpenPostDispute = hasOpposingPostDispute(match.confirmations, match.sides, reportedBy);
    const canManage = await this.canManageMatches(match.tournamentId, userId);
    const rights = getFinalizedAmendRights(
      {
        status: match.status,
        mode: tournament?.mode,
        finalizationReason: match.result?.finalizationReason,
        finalizedAt: match.result?.finalizedAt,
        reportedBy,
        hasOpenPostDispute: hadOpenPostDispute,
      },
      { userId, canManage },
    );
    if (rights.denial) throw this.amendDeniedError(rights.denial, kind);
    return { rights, hadOpenPostDispute };
  }

  private amendDeniedError(denial: FinalizedAmendDenial, kind: "correct" | "cancel"): AppError {
    if (denial === "not_author") return new ForbiddenError(ErrorCode.INSUFFICIENT_PERMISSIONS);
    if (denial === "window_expired") {
      return new BadRequestError(
        kind === "cancel" ? ErrorCode.CANCEL_WINDOW_EXPIRED : ErrorCode.CORRECTION_WINDOW_EXPIRED,
      );
    }
    return new BadRequestError(
      kind === "cancel" ? ErrorCode.MATCH_CANNOT_BE_CANCELLED : ErrorCode.MATCH_ALREADY_FINALIZED,
    );
  }

  /**
   * What any amendment of a finalized match settles. The contestations are answered
   * by it, so they are lifted with the arbitration requests they raised. The author
   * pays a trust point when their result is withdrawn, or when an organizer has to fix
   * a result they validated alone or one the other side contested — never for fixing
   * their own.
   */
  private async settleFinalizedAmendment(
    match: MatchDetail,
    amend: FinalizedAmendment,
    kind: "correct" | "cancel",
  ): Promise<void> {
    if ((match.confirmations ?? []).some((c) => c.isPostFinalization)) {
      await matchConfirmationRepository.deletePostFinalizationByMatchId(match.id);
      await notificationService.deleteActionsByMatchIdAndType(match.id, "MATCH_POST_DISPUTE");
    }

    const reportedBy = match.result?.reportedBy;
    const penalize = amend.rights.isArbitration
      ? amend.hadOpenPostDispute || isSelfValidatedReason(match.result?.finalizationReason)
      : kind === "cancel";
    if (penalize && reportedBy) await userRepository.decrementTrustScore(reportedBy);
  }

  private async announceCorrection(
    previous: MatchDetail,
    tournament: TournamentFromRepository,
    corrector: { id: string; displayName: string | null },
    byOrganizer: boolean,
  ): Promise<void> {
    const refreshed = await matchRepository.getById(previous.id);
    const key = byOrganizer ? "matchMessages.RESULT_CORRECTED_BY_ADMIN" : "matchMessages.RESULT_CORRECTED";
    await matchMessageService.postSystem(previous.id, key, {
      authorName: corrector.displayName ?? null,
      previousScore: this.formatResult(previous, tournament),
      newScore: this.formatResult(refreshed, tournament),
    });
    await matchNotificationBuilder.notifyResultCorrected(previous, tournament?.name ?? "", corrector);
  }

  async finalizeMatch(id: string, input: FinalizeMatchInput, finalizedBy?: string, backgroundTasks?: Promise<void>[]) {
    const match = await this.getMatchById(id);

    if (match.status === "finalized") {
      throw new BadRequestError(ErrorCode.MATCH_ALREADY_FINALIZED);
    }
    // Only a result can be finalized: a scheduled match would settle a 0-0 nobody
    // entered, and a cancelled one would come back from the dead.
    matchStatusValidator.validateCanFinalize(match.status);

    const updateData: UpdateMatchData = {
      status: "finalized",
      finalizedAt: new Date(),
      finalizationReason: input.finalizationReason,
    };
    if (finalizedBy) {
      updateData.finalizedBy = finalizedBy;
    }

    const result = await matchRepository.update(id, updateData);
    await matchFinalizationOrchestrator.runPostFinalizationEffects(id, match.tournamentId, backgroundTasks);

    if (["consensus", "auto_validation", "trust_score"].includes(input.finalizationReason)) {
      const reportedBy = match.result?.reportedBy;
      if (reportedBy) {
        await userRepository.incrementTrustScore(reportedBy);
      }
    }

    await matchMessageService.postSystem(id, "matchMessages.MATCH_FINALIZED", {
      reason: input.finalizationReason,
    });
    await matchRealtimeService.notifyMatchUpdated(id);

    return result;
  }

  async autoFinalizeExpiredMatches() {
    const now = new Date();
    const expiredMatches = await matchRepository.getMatchesPendingFinalization();

    const finalized: string[] = [];
    const disputed: string[] = [];
    const backgroundTasks: Promise<void>[] = [];

    for (const match of expiredMatches) {
      if (!match.confirmationDeadline) continue;
      if (new Date(match.confirmationDeadline) > now) continue;

      const confirmations = await matchConfirmationRepository.getByMatchId(match.id);

      if (this.detectContestation(confirmations)) {
        disputed.push(match.id);
        continue;
      }

      // One match failing (a player confirming it at the same instant) must not stall the batch.
      try {
        await this.finalizeMatch(match.id, { finalizationReason: "auto_validation" }, undefined, backgroundTasks);
        finalized.push(match.id);
      } catch (err) {
        if (!(err instanceof AppError && err.code === ErrorCode.MATCH_ALREADY_FINALIZED)) {
          logger.error({ err, matchId: match.id }, "Auto-finalization failed");
        }
      }
    }

    // Wait for all background tasks to complete before returning
    if (backgroundTasks.length > 0) {
      await Promise.allSettled(backgroundTasks);
    }

    return {
      finalized,
      disputed,
      total: finalized.length + disputed.length,
    };
  }

  private detectContestation(
    confirmations: Awaited<ReturnType<typeof matchConfirmationRepository.getByMatchId>>,
  ): boolean {
    return confirmations.some((c) => c.isContested && !c.isPostFinalization);
  }

  private deriveWinnerFromScores(
    scoreA: number | null | undefined,
    scoreB: number | null | undefined,
    explicitWinnerPosition: number | null | undefined,
  ): number | null | undefined {
    if (explicitWinnerPosition !== undefined) return explicitWinnerPosition;
    if (scoreA == null || scoreB == null) return undefined;
    if (scoreA > scoreB) return 1;
    if (scoreB > scoreA) return 2;
    return null;
  }

  private buildConfirmationDeadline(hours: number): Date {
    const deadline = new Date();
    deadline.setHours(deadline.getHours() + hours);
    return deadline;
  }

  private getDeadlineForTournament(tournament: TournamentFromRepository): Date | null {
    if (tournament?.validationMode !== "auto") return null;
    return this.buildConfirmationDeadline(tournament.validationTimerHours ?? DEFAULT_AUTO_VALIDATION_HOURS);
  }

  private async recomputeProvisionalIfRanked(tournamentId: string): Promise<void> {
    const rankedConfig = await rankedSeasonRepository.getConfigByTournamentId(tournamentId);
    if (rankedConfig) {
      rankedSeasonService
        .computeAndCacheProvisional(tournamentId)
        .catch((err) => logger.error({ err }, "[Ranked] background cache update failed"));
    }
  }

  private scheduleProvisionalRecompute(tournamentId: string): void {
    this.recomputeProvisionalIfRanked(tournamentId).catch((err) =>
      logger.error({ err }, "[Ranked] background cache update failed"),
    );
  }

  /**
   * A contested match stops moving on its own: the timer never settles a disagreement.
   * It waits for the author to correct the entry or for an organizer to arbitrate, and
   * both of them are told about it — the organizers through an actionable notification,
   * everyone through the match thread.
   */
  private async applyDisputeOutcome(
    id: string,
    tournamentId: string,
    disputerId: string,
    reason?: string,
  ): Promise<void> {
    await notificationService.deleteActionsByMatchIdForUser(id, disputerId);
    await matchRepository.update(id, {
      status: "disputed",
      confirmationDeadline: null,
    });

    const disputer = await userRepository.getById(disputerId);
    await matchMessageService.postSystem(id, "matchMessages.RESULT_DISPUTED", {
      authorName: disputer?.displayName ?? null,
    });
    // The reason belongs to the conversation, where it can be answered
    await matchMessageService.postUserNote(id, disputerId, reason);

    this.scheduleProvisionalRecompute(tournamentId);
    await matchNotificationBuilder.notifyDisputeEscalation(id, disputerId);
    await matchRealtimeService.notifyMatchUpdated(id);
  }

  /**
   * Mirror of applyDisputeOutcome: the last contestation is gone, so the match rejoins a
   * normal validation round. The organizers' arbitration request is dropped — narrowly,
   * because the other players may still owe a validation.
   */
  private async applyDisputeWithdrawal(id: string, tournamentId: string, withdrawerId: string): Promise<void> {
    const tournament = await matchRepository.getTournament(tournamentId);
    await matchRepository.update(id, {
      status: "reported",
      confirmationDeadline: this.getDeadlineForTournament(tournament),
    });

    await notificationService.deleteActionsByMatchIdAndType(id, "MATCH_DISPUTE_ESCALATED");

    const withdrawer = await userRepository.getById(withdrawerId);
    await matchMessageService.postSystem(id, "matchMessages.DISPUTE_WITHDRAWN", {
      authorName: withdrawer?.displayName ?? null,
    });

    this.scheduleProvisionalRecompute(tournamentId);
    await matchRealtimeService.notifyMatchUpdated(id);
  }

  private async resolveSidePosition(matchId: string, playerId: string): Promise<number> {
    const participants = await matchRepository.getParticipationsByMatchId(matchId);
    return participants.find((p) => p.playerId === playerId)?.sidePosition ?? 2;
  }

  private async resolvePlayerIds(
    input: CreateMatchInput,
    tournament: NonNullable<TournamentFromRepository>,
  ): Promise<string[]> {
    const sides = input.sides ?? [];
    if (tournament.teamMode === "flex") {
      return sides.flatMap((s) => s.playerIds ?? []);
    }
    const ids: string[] = [];
    for (const side of sides) {
      if (side.teamId) {
        const team = await teamRepository.getById(side.teamId);
        if (team) ids.push(...team.members.map((m) => m.userId));
      }
    }
    return ids;
  }

  private async validateNoPlayerConflict(
    playerIds: string[],
    playedAt: Date | string,
    tournamentId: string,
    excludeMatchId?: string,
  ): Promise<void> {
    if (playerIds.length === 0) return;
    const conflict = await matchRepository.findPlayerConflictAtTime(
      playerIds,
      new Date(playedAt),
      tournamentId,
      excludeMatchId,
    );
    if (conflict) {
      throw new ConflictError(ErrorCode.PLAYER_SCHEDULE_CONFLICT, {
        playerName: conflict.playerName,
      });
    }
  }
}

export const matchService = new MatchService();
