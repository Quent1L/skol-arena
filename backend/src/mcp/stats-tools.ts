import { z } from "zod";
import { userRepository } from "../repository/user.repository";
import { playerInsightsService } from "../services/player-insights.service";
import { rulesService } from "../services/rules.service";
import { seasonStatsService } from "../services/season-stats.service";
import { assertPlayerVisible, visibleOrganizationIdsFor } from "../services/visibility";
import { ErrorCode, NotFoundError } from "../types/errors";
import { disciplineIdInput, pickSeasons, seasonIdsInput } from "./seasons";
import { defineTool } from "./tool";

const MAX_PLAYERS = 20;
const playerId = z.uuid().describe("A player id, from list_players or get_leaderboard.");

/** The player under the only name an AI is given. One the viewer may not see does not exist. */
async function nameOf(id: string, viewerId: string) {
  await assertPlayerVisible(id, viewerId);
  const shortName = (await userRepository.getShortNames([id])).get(id);
  if (shortName === undefined) throw new NotFoundError(ErrorCode.USER_NOT_FOUND);
  return { playerId: id, shortName };
}

/** The user's badges, without the match or the players behind them. */
async function badgesOf(userId: string) {
  const badges = await rulesService.getPlayerBadges(userId, userId);
  return badges.map(({ label, description, seasonName, awardedAt }) => ({ label, description, seasonName, awardedAt }));
}

const getMyStats = defineTool({
  name: "get_my_stats",
  title: "My stats",
  description:
    "The connected user's own ranked figures per season: record, streaks, MMR, hours and weekdays played " +
    "(1 = Monday), and the badges they won. With three sides or more, only the first place is a win. Opponents are " +
    "never named here.",
  permission: "me:read",
  input: z.object({ seasonIds: seasonIdsInput }),
  run: async ({ seasonIds }, { userId }) => {
    const { ids, available } = await pickSeasons(userId, { seasonIds });
    const [seasons, badges] = await Promise.all([playerInsightsService.getSeasons(userId, ids), badgesOf(userId)]);
    return { playerId: userId, seasons, badges, availableSeasons: available };
  },
});

const getSeasonStats = defineTool({
  name: "get_season_stats",
  title: "Season stats",
  description:
    "Aggregates over ranked seasons, naming nobody: players and matches, then the p50, p75, p90 and maximum " +
    "per player of matches played and longest win and loss streaks, and the spread per match of MMR change, " +
    "score gap, hour and weekday (1 = Monday). smallSample warns that too few players took part to conclude. " +
    "Start here to learn which seasons and disciplines exist and their ids.",
  permission: "stats:read",
  input: z.object({ disciplineId: disciplineIdInput, seasonIds: seasonIdsInput }),
  run: async (input, { userId }) => {
    const { ids, available } = await pickSeasons(userId, input);
    return { seasons: await seasonStatsService.getSeasonStats(ids), availableSeasons: available };
  },
});

const listPlayers = defineTool({
  name: "list_players",
  title: "Find players",
  description:
    "Players whose short name contains the search, with the id other tools ask for. Two players can share a " +
    "short name: ask the user which one they mean rather than guess.",
  permission: "players:read",
  input: z.object({ search: z.string().trim().max(50).default("").describe("Part of the short name.") }),
  run: async ({ search }, { userId }) => {
    const visibleOrganizationIds = await visibleOrganizationIdsFor(userId);
    const players = await userRepository.searchByShortName(search, userId, visibleOrganizationIds, MAX_PLAYERS + 1);
    return {
      players: players.slice(0, MAX_PLAYERS).map(({ id, shortName }) => ({ playerId: id, shortName })),
      more: players.length > MAX_PLAYERS,
    };
  },
});

const getLeaderboard = defineTool({
  name: "get_leaderboard",
  title: "Season leaderboard",
  description:
    "The ranking of one ranked season: position, short name, MMR and matches. A null position left the season.",
  permission: "players:read",
  input: z.object({
    disciplineId: disciplineIdInput,
    seasonId: z.uuid().optional().describe("Leave out for the latest season."),
  }),
  run: async ({ disciplineId, seasonId }, { userId }) => {
    const { ids, available } = await pickSeasons(userId, {
      disciplineId,
      seasonIds: seasonId ? [seasonId] : undefined,
    });
    const season = ids[0];
    const leaderboard = season ? await playerInsightsService.getLeaderboard(season) : [];
    return { seasonId: season ?? null, leaderboard, availableSeasons: available };
  },
});

const getPlayerStats = defineTool({
  name: "get_player_stats",
  title: "Player stats",
  description:
    "One player's ranked figures per season: record, streaks, MMR, hours and weekdays played, with the partners " +
    "and opponents they meet most.",
  permission: "players:read",
  input: z.object({ playerId, seasonIds: seasonIdsInput }),
  run: async (input, { userId }) => {
    const { ids, available } = await pickSeasons(userId, input);
    const [player, profile] = await Promise.all([
      nameOf(input.playerId, userId),
      playerInsightsService.getProfile(input.playerId, ids),
    ]);
    return { player, ...profile, availableSeasons: available };
  },
});

const getHeadToHead = defineTool({
  name: "get_head_to_head",
  title: "Head to head",
  description:
    "Two players against each other in ranked seasons: wins, draws, matches on the same side, and their last " +
    "meetings with the score.",
  permission: "players:read",
  input: z.object({ playerA: playerId, playerB: playerId, seasonIds: seasonIdsInput }),
  run: async (input, { userId }) => {
    const { ids, available } = await pickSeasons(userId, input);
    const [playerA, playerB, record] = await Promise.all([
      nameOf(input.playerA, userId),
      nameOf(input.playerB, userId),
      playerInsightsService.getHeadToHead(input.playerA, input.playerB, ids),
    ]);
    return { playerA, playerB, ...record, seasonIds: ids, availableSeasons: available };
  },
});

export const STATS_TOOLS = [getMyStats, getSeasonStats, listPlayers, getLeaderboard, getPlayerStats, getHeadToHead];
