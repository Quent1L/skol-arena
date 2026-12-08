import type { TournamentHighlight } from "@skol-arena/shared";
import { participantRepository } from "../repository/participant.repository";
import { mmrAnimationEventRepository } from "../repository/mmr-animation-event.repository";
import { standingsService } from "./standings.service";
import { rankedSeasonService } from "./ranked-season.service";

type StandingRow = { matchesPlayed: number; losses: number; inactive?: boolean };

/** The player's row and position, active players only: a player who left takes no rank. */
export function placeOf<T extends StandingRow>(rows: readonly T[], isMine: (row: T) => boolean) {
  const index = rows.findIndex(isMine);
  const row = rows[index];
  if (!row) return { rank: null, matchesPlayed: 0, losses: 0 };
  const rank = row.inactive || row.matchesPlayed === 0 ? null : index + 1;
  return { rank, matchesPlayed: row.matchesPlayed, losses: row.losses };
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
    if (t.mode === "ranked") {
      const rows = await rankedSeasonService.getLeaderboard(t.id, "official");
      return placeOf(rows, (row) => row.playerId === playerId);
    }
    // shortcut: static-team standings rank teams, not players; no highlight until a
    // card has a use for the team's place.
    if (t.teamMode !== "flex") return { rank: null, matchesPlayed: 0, losses: 0 };
    const { standings } = await standingsService.getOfficialStandings(t.id);
    return placeOf(standings, (row) => row.id === playerId);
  }
}

export const tournamentHighlightsService = new TournamentHighlightsService();
