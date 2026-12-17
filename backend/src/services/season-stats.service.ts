import { rulesMatchHistoryService } from "./rules-match-history.service";
import {
  SMALL_SAMPLE_PLAYERS,
  type MatchSubmittedContext,
  type SeasonStats,
  type StatSpread,
} from "@skol-arena/shared";

type Facts = Pick<
  MatchSubmittedContext,
  "winStreak" | "lossStreak" | "mmrDelta" | "scoreWinner" | "scoreLoser" | "matchHour" | "matchDayOfWeek"
>;

interface Row {
  matchId: string;
  playerId: string;
  facts: Facts;
}

/** Nearest-rank percentiles: each one is a value that really occurred. */
export function spread(values: number[]): StatSpread {
  const sorted = [...values].sort((a, b) => a - b);
  const at = (p: number) => sorted[Math.max(0, Math.ceil((p / 100) * sorted.length) - 1)] ?? 0;
  return { min: sorted[0] ?? 0, p50: at(50), p75: at(75), p90: at(90), max: sorted.at(-1) ?? 0 };
}

function countBy(values: number[]): { value: number; count: number }[] {
  const counts = new Map<number, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts].map(([value, count]) => ({ value, count })).sort((a, b) => a.value - b.value);
}

/** Aggregates of one season: no player is named or identifiable by id. */
function summarize(rows: Row[]): Omit<SeasonStats, "seasonId"> {
  const byPlayer = [...Map.groupBy(rows, (r) => r.playerId).values()];
  // Score and time belong to the match, not to each of its players.
  const perMatch = [...new Map(rows.map((r) => [r.matchId, r.facts])).values()];
  const longest = (key: "winStreak" | "lossStreak") =>
    spread(byPlayer.map((own) => Math.max(...own.map((r) => r.facts[key]))));
  return {
    players: byPlayer.length,
    matches: perMatch.length,
    matchesPerPlayer: spread(byPlayer.map((own) => own.length)),
    longestWinStreak: longest("winStreak"),
    longestLossStreak: longest("lossStreak"),
    mmrDelta: spread(rows.map((r) => r.facts.mmrDelta)),
    scoreGap: spread(perMatch.map((f) => f.scoreWinner - f.scoreLoser)),
    matchesByHour: countBy(perMatch.map((f) => f.matchHour)),
    matchesByWeekday: countBy(perMatch.map((f) => f.matchDayOfWeek)),
    smallSample: byPlayer.length < SMALL_SAMPLE_PLAYERS,
  };
}

export class SeasonStatsService {
  /** One entry per season, in the order given. The caller checks who may see them. */
  async getSeasonStats(seasonIds: string[]): Promise<SeasonStats[]> {
    const bySeason = Map.groupBy(await rulesMatchHistoryService.loadSeasons(seasonIds), (row) => row.seasonId);
    return seasonIds.map((seasonId) => ({
      seasonId,
      ...summarize((bySeason.get(seasonId) ?? []) as unknown as Row[]),
    }));
  }
}

export const seasonStatsService = new SeasonStatsService();
