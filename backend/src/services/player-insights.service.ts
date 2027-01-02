import { pairwiseResult, type MatchSubmittedContext } from "@skol-arena/shared";
import type { MatchPlayerFactsRow } from "../repository/match-player-facts.repository";
import { userRepository } from "../repository/user.repository";
import { compareCodeUnits } from "../utils/compare";
import { rankedSeasonService } from "./ranked-season.service";
import { rulesMatchHistoryService } from "./rules-match-history.service";

const RELATIONS = 5;

type Row = Omit<MatchPlayerFactsRow, "facts"> & { facts: MatchSubmittedContext };
type Result = "win" | "draw" | "loss";

interface Count {
  value: number;
  count: number;
}

/** A player as an AI may know them: an id and a short name, never the full one. */
export interface NamedPlayer {
  playerId: string;
  shortName: string;
}

export interface LeaderboardRow extends NamedPlayer {
  position: number | null;
  mmr: number;
  matches: number;
}

export interface PlayerSeasonInsights {
  seasonId: string;
  matches: number;
  wins: number;
  draws: number;
  losses: number;
  currentWinStreak: number;
  longestWinStreak: number;
  longestLossStreak: number;
  currentMmr: number | null;
  bestMmr: number | null;
  currentRank: string | null;
  matchesByHour: Count[];
  matchesByWeekday: Count[];
}

export interface HeadToHead {
  matches: number;
  winsA: number;
  winsB: number;
  draws: number;
  together: number;
  /** Latest first. */
  lastMeetings: { date: string; score: string; winner: "A" | "B" | null }[];
}

function tally(values: number[]): Count[] {
  const counts = new Map<number, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts].map(([value, count]) => ({ value, count })).sort((a, b) => a.value - b.value);
}

/** Sharing the first place is a draw, as everywhere else in the app. */
function resultOf(facts: MatchSubmittedContext): Result {
  if (facts.isWinner) return "win";
  return facts.rank === 1 ? "draw" : "loss";
}

function summarize(seasonId: string, own: Row[]): PlayerSeasonInsights {
  const facts = own.map((r) => r.facts);
  const last = facts.at(-1);
  const results = facts.map(resultOf);
  const times = (result: Result) => results.filter((r) => r === result).length;
  const highest = (pick: (f: MatchSubmittedContext) => number) => Math.max(0, ...facts.map(pick));
  return {
    seasonId,
    matches: facts.length,
    wins: times("win"),
    draws: times("draw"),
    losses: times("loss"),
    currentWinStreak: last?.winStreak ?? 0,
    longestWinStreak: highest((f) => f.winStreak),
    longestLossStreak: highest((f) => f.lossStreak),
    currentMmr: last?.newMmr ?? null,
    bestMmr: last ? highest((f) => f.newMmr) : null,
    currentRank: last?.newRank || null,
    matchesByHour: tally(facts.map((f) => f.matchHour)),
    matchesByWeekday: tally(facts.map((f) => f.matchDayOfWeek)),
  };
}

/** The ids met most often, the order staying the same from one call to the next. */
function mostFrequent(ids: string[]): { playerId: string; matches: number }[] {
  const counts = new Map<string, number>();
  for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1);
  return [...counts]
    .map(([playerId, matches]) => ({ playerId, matches }))
    .sort((a, b) => b.matches - a.matches || compareCodeUnits(a.playerId, b.playerId))
    .slice(0, RELATIONS);
}

/**
 * Figures on players, read from the match facts of ranked seasons. Those hold ids only,
 * so no name leaves here but the short ones this service looks up on purpose. The
 * caller checks which seasons the viewer may see.
 */
export class PlayerInsightsService {
  async getSeasons(playerId: string, seasonIds: string[]): Promise<PlayerSeasonInsights[]> {
    const rows = await this.load(seasonIds);
    return this.perSeason(playerId, seasonIds, rows);
  }

  async getProfile(playerId: string, seasonIds: string[]) {
    const rows = await this.load(seasonIds);
    const own = rows.filter((r) => r.playerId === playerId);
    const partners = mostFrequent(own.flatMap((r) => r.facts.teammateIds));
    const opponents = mostFrequent(own.flatMap((r) => r.facts.opponentIds));
    const names = await userRepository.getShortNames([...partners, ...opponents].map((p) => p.playerId));
    const named = (list: typeof partners) => list.map((p) => ({ ...p, shortName: names.get(p.playerId) ?? "" }));
    return {
      seasons: this.perSeason(playerId, seasonIds, rows),
      frequentPartners: named(partners),
      frequentOpponents: named(opponents),
    };
  }

  async getHeadToHead(playerA: string, playerB: string, seasonIds: string[]): Promise<HeadToHead> {
    const rows = await this.load(seasonIds);
    const rankOfB = new Map(rows.filter((r) => r.playerId === playerB).map((r) => [r.matchId, r.facts.rank]));
    const own = rows.filter((r) => r.playerId === playerA);
    const duels = own.filter((r) => r.facts.opponentIds.includes(playerB));
    const meetings = duels.map(({ matchId, facts }) => {
      // Between sides of a match of three or more, whoever placed better won the duel.
      const result = pairwiseResult(facts.rank, rankOfB.get(matchId) ?? facts.rank);
      const winner = result === 1 ? ("A" as const) : result === 0 ? ("B" as const) : null;
      return { date: facts.matchDate, score: facts.matchScore, winner };
    });
    const won = (side: "A" | "B" | null) => meetings.filter((m) => m.winner === side).length;
    return {
      matches: meetings.length,
      winsA: won("A"),
      winsB: won("B"),
      draws: won(null),
      together: own.filter((r) => r.facts.teammateIds.includes(playerB)).length,
      lastMeetings: meetings.reverse().slice(0, RELATIONS),
    };
  }

  async getLeaderboard(seasonId: string): Promise<LeaderboardRow[]> {
    const rows = await rankedSeasonService.getLeaderboard(seasonId, "official");
    // Players who left the season come last and hold no position.
    return rows.map((row, i) => ({
      position: row.inactive ? null : i + 1,
      playerId: row.playerId,
      shortName: row.player?.shortName ?? "",
      mmr: row.currentMmr,
      matches: row.matchesPlayed,
    }));
  }

  private perSeason(playerId: string, seasonIds: string[], rows: Row[]): PlayerSeasonInsights[] {
    const own = Map.groupBy(
      rows.filter((r) => r.playerId === playerId),
      (r) => r.seasonId,
    );
    return seasonIds.map((id) => summarize(id, own.get(id) ?? []));
  }

  private async load(seasonIds: string[]): Promise<Row[]> {
    return (await rulesMatchHistoryService.loadSeasons(seasonIds)) as unknown as Row[];
  }
}

export const playerInsightsService = new PlayerInsightsService();
