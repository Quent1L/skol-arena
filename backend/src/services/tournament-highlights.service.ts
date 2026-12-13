import type { TournamentHighlight } from "@skol-arena/shared";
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

export class TournamentHighlightsService {
  /**
   * One line per live championship or ranked season the player is in. Brackets have no
   * table to stand in, so they are left out.
   */
  async getForPlayer(playerId: string): Promise<TournamentHighlight[]> {
    const live = (await participantRepository.findLiveParticipations(playerId)).filter(
      (t) => t.mode === "championship" || t.mode === "ranked",
    );
    const rankedIds = live.filter((t) => t.mode === "ranked").map((t) => t.id);
    const unseen = await mmrAnimationEventRepository.countPendingMatchesBySeason(playerId, rankedIds);

    return Promise.all(
      live.map(async (t) => ({
        tournamentId: t.id,
        unseenMatches: unseen.get(t.id) ?? 0,
        ...(await this.place(t, playerId)),
      })),
    );
  }

  private async place(t: { id: string; mode: string; teamMode: string }, playerId: string) {
    if (t.mode === "ranked") return this.rankedPlace(t.id, playerId);
    const { standings } = await standingsService.getOfficialStandings(t.id);
    // Static teams: the standings rank teams, so the player stands where their team does.
    const isTeams = t.teamMode === "static";
    const mine = isTeams ? (await teamRepository.getUserTeamInTournament(t.id, playerId))?.id : playerId;
    return {
      ...placeOf(standings, (row) => row.id === mine),
      teamCount: isTeams ? standings.length : null,
      mmr: null,
      tiers: [],
    };
  }

  private async rankedPlace(seasonId: string, playerId: string) {
    const [rows, tiers, config] = await Promise.all([
      rankedSeasonService.getLeaderboard(seasonId, "official"),
      rankedSeasonRepository.getRankTiers(seasonId),
      rankedSeasonRepository.getConfigByTournamentId(seasonId),
    ]);
    const place = rankedPlaceOf(rows, config?.placementMatches ?? 0, playerId);
    return { ...place, teamCount: null, tiers: place.mmr === null ? [] : tiers };
  }
}

export const tournamentHighlightsService = new TournamentHighlightsService();
