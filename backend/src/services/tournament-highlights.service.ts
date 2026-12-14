import type { BracketStage, TournamentHighlight } from "@skol-arena/shared";
import { bracketRepository } from "../repository/bracket.repository";
import { participantRepository } from "../repository/participant.repository";
import { mmrAnimationEventRepository } from "../repository/mmr-animation-event.repository";
import { teamRepository } from "../repository/team.repository";
import { standingsService } from "./standings.service";
import { rankedSeasonService } from "./ranked-season.service";
import { rankedSeasonRepository } from "../repository/ranked-season.repository";

type StandingRow = { matchesPlayed: number; losses: number; inactive?: boolean };

/** The player's row and position, active players only: a player who left takes no rank. */
export function placeOf<T extends StandingRow>(rows: readonly T[], isMine: (row: T) => boolean) {
  const index = rows.findIndex(isMine);
  const row = rows[index];
  if (!row) return { rank: null, matchesPlayed: 0, losses: 0 };
  const rank = row.inactive || row.matchesPlayed === 0 ? null : index + 1;
  return { rank, matchesPlayed: row.matchesPlayed, losses: row.losses };
}

type RankedRow = StandingRow & { playerId: string; currentMmr: number };

/**
 * The place the season leaderboard shows: active players past placement only, and a
 * competition rank on MMR, so two players on the same MMR are both Nth.
 */
export function rankedPlaceOf(rows: readonly RankedRow[], placementMatches: number, playerId: string) {
  const placed = rows.filter((row) => !row.inactive && row.matchesPlayed >= placementMatches);
  const mine = placed.find((row) => row.playerId === playerId);
  if (!mine) return { rank: null, matchesPlayed: 0, losses: 0, mmr: null };
  const rank = 1 + placed.filter((row) => row.currentMmr > mine.currentMmr).length;
  return { rank, matchesPlayed: mine.matchesPlayed, losses: mine.losses, mmr: mine.currentMmr };
}

type BracketMatch = Awaited<ReturnType<typeof bracketRepository.getPlayerPath>>[number];

/**
 * Where a player stands in a bracket, from their own matches in round order: the winner and
 * the loser are placed in their next match as soon as a result is final, so a match left
 * to play is where they are, and none left means their run is over.
 */
export function bracketPlaceOf(path: readonly BracketMatch[]) {
  const played = path.filter((match) => match.status === "finalized");
  const record = { matchesPlayed: played.length, losses: played.filter((match) => match.rank !== 1).length };
  const toPlay = path.filter((match) => match.status !== "finalized").at(-1);
  const last = toPlay ?? path.at(-1);
  if (!last) return null;

  // Nothing follows the final and the bronze match: they give the places.
  if (!toPlay && !last.winnerToMatchId) {
    const best = last.bracketType === "bronze" ? 3 : 1;
    return { ...record, rank: last.rank === 1 ? best : best + 1, bracketStage: null };
  }
  const { roundName, roundNameKey } = last;
  const bracketStage: BracketStage = {
    status: toPlay || last.rank === 1 ? "playing" : "eliminated",
    round: { roundName, roundNameKey, translationParams: last.translationParams as Record<string, number> | null },
  };
  return { ...record, rank: null, bracketStage };
}

export class TournamentHighlightsService {
  /** One line per live tournament the player is in. A bracket not drawn yet has none. */
  async getForPlayer(playerId: string): Promise<TournamentHighlight[]> {
    const live = await participantRepository.findLiveParticipations(playerId);
    const rankedIds = live.filter((t) => t.mode === "ranked").map((t) => t.id);
    const unseen = await mmrAnimationEventRepository.countPendingMatchesBySeason(playerId, rankedIds);

    const highlights = await Promise.all(
      live.map(async (t) => {
        const place = await this.place(t, playerId);
        return place && { tournamentId: t.id, unseenMatches: unseen.get(t.id) ?? 0, ...place };
      }),
    );
    return highlights.filter((highlight) => highlight !== null);
  }

  private async place(t: { id: string; mode: string; teamMode: string }, playerId: string) {
    if (t.mode === "ranked") return this.rankedPlace(t.id, playerId);
    if (t.mode === "bracket") return this.bracketPlace(t, playerId);
    const { standings } = await standingsService.getOfficialStandings(t.id);
    // Static teams: the standings rank teams, so the player stands where their team does.
    const isTeams = t.teamMode === "static";
    const mine = isTeams ? (await teamRepository.getUserTeamInTournament(t.id, playerId))?.id : playerId;
    return {
      ...placeOf(standings, (row) => row.id === mine),
      teamCount: isTeams ? standings.length : null,
      mmr: null,
      tiers: [],
      bracketStage: null,
    };
  }

  private async bracketPlace(t: { id: string; teamMode: string }, playerId: string) {
    const [path, config] = await Promise.all([
      bracketRepository.getPlayerPath(t.id, playerId),
      bracketRepository.getConfigByTournamentId(t.id),
    ]);
    const place = bracketPlaceOf(path);
    if (!place) return null;
    const teamCount = t.teamMode === "static" ? (config?.totalParticipants ?? null) : null;
    return { ...place, teamCount, mmr: null, tiers: [] };
  }

  private async rankedPlace(seasonId: string, playerId: string) {
    const [rows, tiers, config] = await Promise.all([
      rankedSeasonService.getLeaderboard(seasonId, "official"),
      rankedSeasonRepository.getRankTiers(seasonId),
      rankedSeasonRepository.getConfigByTournamentId(seasonId),
    ]);
    const place = rankedPlaceOf(rows, config?.placementMatches ?? 0, playerId);
    return { ...place, teamCount: null, tiers: place.mmr === null ? [] : tiers, bracketStage: null };
  }
}

export const tournamentHighlightsService = new TournamentHighlightsService();
