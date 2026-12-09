/**
 * Demo data: a club that has been playing for a few months, loaded at startup when
 * INIT_DEMO_DATA is set (see `utils/init-demo-data.ts`).
 *
 * The point is to let someone trying the product sign in and find every screen
 * populated: championships ongoing, finished and open for registration, a ranked
 * season with a ladder, a bracket halfway through, static teams, matches waiting for
 * their confirmation, a disputed result, and every way a match can end.
 *
 * Unlike the screenshot seed, dates follow the real clock: the data should look
 * current on the day the container starts, not on the day it was written.
 */
import { eq } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";
import { db } from "../config/database";
import {
  tournamentScoringConfigs,
  championshipConfigs,
  rankedSeasonConfigs,
  bracketConfigs,
  bracketRounds,
  tournamentAdmins,
} from "../db/schema";
import { newId } from "../utils/uuid";
import { logger } from "../utils/logger";
import { avatarService } from "../services/avatar.service";
import { standingsService } from "../services/standings.service";
import { mmrCalculationService } from "../services/mmr-calculation.service";
import { bracketService } from "../services/bracket.service";
import { rankedSeasonService } from "../services/ranked-season.service";
import { rulesMatchHistoryService } from "../services/rules-match-history.service";
import { playerMmrRepository } from "../repository/player-mmr.repository";
import { rankedSeasonRepository } from "../repository/ranked-season.repository";
import { challengeRepository } from "../repository/challenge.repository";
import { challengeNotifier } from "../services/challenge-notifier";
import { startOfWeekInZone } from "../utils/week";
import { challengeTerms, type ChallengeFormat, type ChallengeSide } from "@skol-arena/shared/types/index";
import { readAvatar } from "./avatars";
import { buildPairings, createRandom, favouredWins, type Random } from "./random";
import {
  createAccount,
  createCompetition,
  createDiscipline,
  createTeam,
  enableVotes,
  seedVotes,
  insertMatch,
  outcomeOf,
  playBracketRound,
  type BracketResult,
  type MatchInput,
  type MatchStatus,
  type SeededDiscipline,
  type TournamentRow,
} from "./builders";
import {
  DARTS,
  DEMO_ADMIN_KEY,
  DEMO_PASSWORD,
  DEMO_PEOPLE,
  FORFEIT_REASONS,
  KART_OUTCOMES,
  KART_RACE_POINTS,
  KART_RACES_PER_GRAND_PRIX,
  KART_RACING,
  POOL,
  POOL_FOUL_REASONS,
  POOL_OUTCOMES,
  POOL_RACE_TO,
  TABLE_FOOTBALL,
  TABLE_FOOTBALL_OUTCOMES,
  demoEmail,
} from "./demo-dataset";

// ---------------------------------------------------------------------------
// Context
// ---------------------------------------------------------------------------

type DemoContext = {
  random: Random;
  now: Date;
  /** person key -> app_users.id */
  ids: Map<string, string>;
  /** app_users.id -> hidden strength */
  strength: Map<string, number>;
};

export type DemoSummary = { players: number; competitions: number; matches: number };

function idOf(ctx: DemoContext, key: string): string {
  const value = ctx.ids.get(key);
  if (!value) throw new Error(`Unknown demo person: ${key}`);
  return value;
}

function adminId(ctx: DemoContext): string {
  return idOf(ctx, DEMO_ADMIN_KEY);
}

function daysAgo(ctx: DemoContext, days: number, hour = 20, minute = 0): Date {
  const d = new Date(ctx.now.getTime() - days * 86_400_000);
  d.setUTCHours(hour, minute, 0, 0);
  return d;
}

function hoursAgo(ctx: DemoContext, hours: number): Date {
  const d = new Date(ctx.now.getTime() - hours * 3_600_000);
  d.setUTCSeconds(0, 0);
  return d;
}

function dateStr(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** An evening slot `days` ago, jittered so two matches rarely share a minute. */
function eveningOf(ctx: DemoContext, days: number): Date {
  return daysAgo(ctx, days, ctx.random.int(17, 21), ctx.random.int(0, 59));
}

function wins(ctx: DemoContext, playerA: string, playerB: string): boolean {
  return favouredWins(ctx.random, ctx.strength.get(playerA) ?? 0.5, ctx.strength.get(playerB) ?? 0.5);
}

// ---------------------------------------------------------------------------
// People
// ---------------------------------------------------------------------------

async function seedPeople(ctx: DemoContext): Promise<void> {
  const passwordHash = await hashPassword(DEMO_PASSWORD);
  for (const person of DEMO_PEOPLE) {
    const appId = await createAccount({
      authId: `demo-${person.key}`,
      name: person.name,
      email: demoEmail(person.key),
      shortName: person.shortName,
      role: person.role,
      passwordHash,
      // Enough reports behind them that the app shows established players.
      trustScoreCount: person.role === "super_admin" ? 0 : ctx.random.int(4, 18),
      lastLoginAt: daysAgo(ctx, ctx.random.int(0, 4), 19),
    });
    ctx.ids.set(person.key, appId);
    ctx.strength.set(appId, person.strength);
  }
}

/** Some players with a picture, the rest keep their initials: a real club has both. */
async function seedAvatars(ctx: DemoContext): Promise<void> {
  for (const person of DEMO_PEOPLE) {
    if (!person.avatar) continue;
    try {
      await avatarService.setAvatar(idOf(ctx, person.key), await readAvatar(person.avatar));
    } catch (err) {
      // Cosmetic: a player without a picture is still a complete demo.
      logger.warn({ err, player: person.key }, "Demo data: avatar skipped");
    }
  }
}

// ---------------------------------------------------------------------------
// Results
// ---------------------------------------------------------------------------

type PlayedResult = {
  scoreA: number;
  scoreB: number;
  outcomeTypeId: string;
  outcomeReasonId?: string;
};

function reasonOf(discipline: SeededDiscipline, outcome: string, reason: string): string | undefined {
  return outcomeOf(discipline, outcome).reasonIds.get(reason);
}

/** Race to 5 frames, ending mostly on a clean win, sometimes on a fanny, a foul or a forfeit. */
function poolResult(ctx: DemoContext, pool: SeededDiscipline, aWins: boolean): PlayedResult {
  const order = (w: number, l: number): [number, number] => (aWins ? [w, l] : [l, w]);
  const roll = ctx.random.next();

  if (roll < 0.05) {
    const reason = ctx.random.next() < 0.5 ? FORFEIT_REASONS.noShow : FORFEIT_REASONS.withdrawal;
    const [scoreA, scoreB] = order(POOL_RACE_TO, reason === FORFEIT_REASONS.noShow ? 0 : ctx.random.int(0, 2));
    return {
      scoreA,
      scoreB,
      outcomeTypeId: outcomeOf(pool, POOL_OUTCOMES.forfeit).id,
      outcomeReasonId: reasonOf(pool, POOL_OUTCOMES.forfeit, reason),
    };
  }

  const [scoreA, scoreB] = order(POOL_RACE_TO, ctx.random.int(0, POOL_RACE_TO - 1));
  // Drawn after the score, so the random sequence of every other match stays the same.
  if (roll < 0.08) {
    const [winnerScore, loserScore] = order(POOL_RACE_TO, 0);
    return { scoreA: winnerScore, scoreB: loserScore, outcomeTypeId: outcomeOf(pool, POOL_OUTCOMES.fanny).id };
  }
  if (roll < 0.2) {
    const reason = POOL_FOUL_REASONS[ctx.random.int(0, POOL_FOUL_REASONS.length - 1)]!;
    return {
      scoreA,
      scoreB,
      outcomeTypeId: outcomeOf(pool, POOL_OUTCOMES.foul).id,
      outcomeReasonId: reasonOf(pool, POOL_OUTCOMES.foul, reason),
    };
  }
  return { scoreA, scoreB, outcomeTypeId: outcomeOf(pool, POOL_OUTCOMES.standard).id };
}

/** First to 10 goals; a 10-9 is a golden goal. */
function tableFootballResult(ctx: DemoContext, discipline: SeededDiscipline, aWins: boolean): PlayedResult {
  const loser = ctx.random.int(3, 9);
  const name = loser === 9 ? TABLE_FOOTBALL_OUTCOMES.goldenGoal : TABLE_FOOTBALL_OUTCOMES.standard;
  const [scoreA, scoreB] = aWins ? [10, loser] : [loser, 10];
  return { scoreA, scoreB, outcomeTypeId: outcomeOf(discipline, name).id };
}

function oneVsOne(playerA: string, playerB: string, result: PlayedResult) {
  return [
    { playerIds: [playerA], score: result.scoreA },
    { playerIds: [playerB], score: result.scoreB },
  ] as [{ playerIds: string[]; score: number }, { playerIds: string[]; score: number }];
}

// ---------------------------------------------------------------------------
// Championships
// ---------------------------------------------------------------------------

type LeagueOptions = {
  name: string;
  description: string;
  playerKeys: string[];
  status: "ongoing" | "finished";
  startDaysAgo: number;
  endDaysAgo: number;
  matchCount: number;
  coAdminKey?: string;
};

type RowFields = Omit<Partial<TournamentRow>, "id" | "disciplineId" | "createdBy"> &
  Pick<TournamentRow, "name" | "mode" | "startDate" | "endDate">;

/** The settings every demo competition shares; `fields` overrides them. */
function baseRow(
  ctx: DemoContext,
  discipline: SeededDiscipline,
  fields: RowFields,
): TournamentRow & { id: string; disciplineId: string } {
  return {
    id: newId(),
    teamMode: "flex" as const,
    status: "ongoing" as const,
    minTeamSize: 1,
    maxTeamSize: 1,
    scoreEnabled: true,
    allowDraw: false,
    minScore: 0,
    maxScore: POOL_RACE_TO,
    validationMode: "strict" as const,
    validationTimerHours: 48,
    ...fields,
    disciplineId: discipline.id,
    createdBy: adminId(ctx),
  };
}

async function addChampionshipConfig(tournamentId: string, maxMatchesPerPlayer: number) {
  await db
    .insert(tournamentScoringConfigs)
    .values({ tournamentId, pointPerVictory: 3, pointPerDraw: 1, pointPerLoss: 0 });
  await db.insert(championshipConfigs).values({
    tournamentId,
    maxMatchesPerPlayer,
    maxTimesWithSamePartner: 2,
    maxTimesWithSameOpponent: 2,
  });
}

async function createLeague(ctx: DemoContext, pool: SeededDiscipline, opts: LeagueOptions): Promise<string> {
  const playerIds = opts.playerKeys.map((key) => idOf(ctx, key));
  const row = baseRow(ctx, pool, {
    name: opts.name,
    description: opts.description,
    mode: "championship",
    status: opts.status,
    startDate: dateStr(daysAgo(ctx, opts.startDaysAgo)),
    endDate: dateStr(daysAgo(ctx, opts.endDaysAgo)),
    createdAt: daysAgo(ctx, opts.startDaysAgo + 3),
  });
  const tournamentId = await createCompetition(row, playerIds);
  await addChampionshipConfig(tournamentId, 2 * (playerIds.length - 1));
  if (opts.coAdminKey) {
    await db
      .insert(tournamentAdmins)
      .values({ tournamentId, userId: idOf(ctx, opts.coAdminKey), role: "co_admin" })
      .onConflictDoNothing();
  }
  return tournamentId;
}

/** Plays `matchCount` finalized matches spread from the start date to today (or the end). */
async function playLeague(
  ctx: DemoContext,
  pool: SeededDiscipline,
  tournamentId: string,
  opts: LeagueOptions,
): Promise<number> {
  const playerIds = opts.playerKeys.map((key) => idOf(ctx, key));
  const pairs = buildPairings(ctx.random, playerIds, 2).slice(0, opts.matchCount);
  const lastDay = Math.max(opts.endDaysAgo, 1);
  const span = Math.max(opts.startDaysAgo - lastDay, 1);

  for (let i = 0; i < pairs.length; i++) {
    const [playerA, playerB] = pairs[i]!;
    const result = poolResult(ctx, pool, wins(ctx, playerA, playerB));
    await insertMatch({
      tournamentId,
      sides: oneVsOne(playerA, playerB, result),
      outcomeTypeId: result.outcomeTypeId,
      outcomeReasonId: result.outcomeReasonId,
      playedAt: eveningOf(ctx, opts.startDaysAgo - Math.floor((i / pairs.length) * span)),
      reportedBy: ctx.random.next() < 0.5 ? playerA : playerB,
    });
  }
  return pairs.length;
}

/**
 * Matches still in flight, all involving the admin since that is who the visitor
 * signs in as: two to confirm, one waiting on the opponent, one disputed.
 */
async function playPendingForAdmin(
  ctx: DemoContext,
  pool: SeededDiscipline,
  tournamentId: string,
  opponents: string[],
): Promise<number> {
  const admin = adminId(ctx);
  const plan: { opponent: string; status: MatchStatus; adminReports: boolean }[] = [
    { opponent: opponents[0]!, status: "reported", adminReports: false },
    { opponent: opponents[1]!, status: "reported", adminReports: false },
    { opponent: opponents[2]!, status: "reported", adminReports: true },
    { opponent: opponents[3]!, status: "disputed", adminReports: false },
  ];

  for (const [index, entry] of plan.entries()) {
    const opponent = idOf(ctx, entry.opponent);
    const result = poolResult(ctx, pool, wins(ctx, opponent, admin));
    await insertMatch({
      tournamentId,
      // The reporter is on side A; for the dispute the contester is side B: the admin.
      sides: entry.adminReports
        ? oneVsOne(admin, opponent, { ...result, scoreA: result.scoreB, scoreB: result.scoreA })
        : oneVsOne(opponent, admin, result),
      outcomeTypeId: result.outcomeTypeId,
      outcomeReasonId: result.outcomeReasonId,
      playedAt: hoursAgo(ctx, 4 + index * 7),
      status: entry.status,
      reportedBy: entry.adminReports ? admin : opponent,
      contestationReason: "I won the last frame, the score should be the other way round.",
    });
  }
  return plan.length;
}

async function seedPoolLeague(ctx: DemoContext, pool: SeededDiscipline): Promise<number> {
  const opts: LeagueOptions = {
    name: "Pool League 1v1",
    description: "The club's main league. Play when you are both free, report the score, and the table updates itself.",
    playerKeys: DEMO_PEOPLE.map((p) => p.key),
    status: "ongoing",
    startDaysAgo: 45,
    endDaysAgo: -30,
    matchCount: 80,
    coAdminKey: "liam",
  };
  const tournamentId = await createLeague(ctx, pool, opts);
  const played = await playLeague(ctx, pool, tournamentId, opts);
  const pending = await playPendingForAdmin(ctx, pool, tournamentId, ["ava", "noah", "maya", "ethan"]);
  await standingsService.recalculatePointsInternal(tournamentId);
  await enableVotes(tournamentId, { fairPlayEnabled: true });
  await seedVotes(tournamentId, voteOptions(ctx, ["hana", "oliver"], "mateo"));
  return played + pending;
}

async function seedSpringLeague(ctx: DemoContext, pool: SeededDiscipline): Promise<number> {
  const opts: LeagueOptions = {
    name: "Spring Pool League",
    description: "Last season's league, now closed. Its final table decided the seeding of the cup.",
    playerKeys: DEMO_PEOPLE.slice(0, 10).map((p) => p.key),
    status: "finished",
    startDaysAgo: 170,
    endDaysAgo: 95,
    matchCount: 60,
  };
  const tournamentId = await createLeague(ctx, pool, opts);
  const played = await playLeague(ctx, pool, tournamentId, opts);
  await standingsService.recalculatePointsInternal(tournamentId);
  return played;
}

function voteOptions(ctx: DemoContext, favourites: string[], hothead?: string) {
  return {
    random: ctx.random,
    now: ctx.now,
    favourites: favourites.map((key) => idOf(ctx, key)),
    hothead: hothead ? idOf(ctx, hothead) : undefined,
  };
}

// ---------------------------------------------------------------------------
// Ranked season
// ---------------------------------------------------------------------------

async function createRankedSeason(ctx: DemoContext, pool: SeededDiscipline): Promise<string> {
  const row = baseRow(ctx, pool, {
    name: "Pool Ranked Season",
    description: "Continuous ladder play. Challenge anyone, any time: every result moves your rating.",
    mode: "ranked",
    // No confirmation step: a ranked result counts the moment it is reported.
    validationMode: "none",
    // Flex 1 to 2 per side: 1v1 and 2v2 both count, unlike the strictly 1v1 leagues.
    maxTeamSize: 2,
    // Ladder games are won or lost, nobody counts racks: the winner is all that is entered.
    scoreEnabled: false,
    minScore: null,
    maxScore: null,
    startDate: dateStr(daysAgo(ctx, 60)),
    endDate: dateStr(daysAgo(ctx, -30)),
    createdAt: daysAgo(ctx, 63),
  });
  const seasonId = await createCompetition(
    row,
    DEMO_PEOPLE.map((p) => idOf(ctx, p.key)),
  );
  await addRankedConfig(seasonId, { challengeEnabled: true });
  return seasonId;
}

async function addRankedConfig(seasonId: string, extra: { challengeEnabled?: boolean } = {}): Promise<void> {
  await db
    .insert(rankedSeasonConfigs)
    .values({ tournamentId: seasonId, baseMmr: 1000, kFactor: 32, placementMatches: 5, ...extra });
  // The default ladder: tiers named by key, so they follow the visitor's language.
  await rankedSeasonRepository.initDefaultTiers(seasonId, 1000);
}

/** Ranked pairings, oldest first, then a few for the admin inside the last days. */
function rankedSchedule(ctx: DemoContext): { playerA: string; playerB: string; playedAt: Date }[] {
  const ids = DEMO_PEOPLE.map((p) => idOf(ctx, p.key));
  const pairs = buildPairings(ctx.random, ids, 2).slice(0, 196);
  const schedule = pairs.map(([playerA, playerB], i) => ({
    playerA,
    playerB,
    playedAt: eveningOf(ctx, 58 - Math.floor((i / pairs.length) * 55)),
  }));

  // Recent matches for the admin, so their "this week" figures are not empty.
  const recentOpponents = ["sofia", "chloe", "lucas", "noah"];
  for (const [i, key] of recentOpponents.entries()) {
    schedule.push({ playerA: adminId(ctx), playerB: idOf(ctx, key), playedAt: hoursAgo(ctx, 50 - i * 12) });
  }
  return schedule;
}

/**
 * Ratings come out of the real engine: one chronological replay of the season, the
 * same pass the "recalculate" action runs, then everything the MMR worker refreshes
 * after it. One pass instead of a cascade per match keeps the startup short.
 */
async function computeSeasonStandings(seasonId: string): Promise<void> {
  await mmrCalculationService.recalculateSeasonMmrDeterministic(seasonId);
  // Tier thresholds are percentiles of the pool: without this every player would
  // sit in the bottom tier behind the placeholder minMmr values.
  await rankedSeasonService.recalculateTierMinMmr(seasonId, 1000);
  const players = await playerMmrRepository.getAllPlayersBySeasonId(seasonId);
  await rulesMatchHistoryService.refreshPlayers(
    seasonId,
    players.map((p) => p.playerId),
  );
  await rankedSeasonService.computeAndCacheOfficial(seasonId);
  await rankedSeasonService.computeAndCacheProvisional(seasonId);
}

async function seedRankedSeason(ctx: DemoContext, pool: SeededDiscipline): Promise<number> {
  const seasonId = await createRankedSeason(ctx, pool);
  const matchIds: string[] = [];

  for (const { playerA, playerB, playedAt } of rankedSchedule(ctx)) {
    const result = poolResult(ctx, pool, wins(ctx, playerA, playerB));
    matchIds.push(
      await insertMatch({
        tournamentId: seasonId,
        sides: [
          { playerIds: [playerA], score: null },
          { playerIds: [playerB], score: null },
        ],
        winnerSide: result.scoreA > result.scoreB ? "A" : "B",
        outcomeTypeId: result.outcomeTypeId,
        outcomeReasonId: result.outcomeReasonId,
        playedAt,
        reportedBy: ctx.random.next() < 0.5 ? playerA : playerB,
      }),
    );
  }

  // A first replay gives the ratings the challenges are priced on; the second one settles them.
  await mmrCalculationService.recalculateSeasonMmrDeterministic(seasonId);
  const challengeMatches = await seedChallenges(ctx, pool, seasonId);
  await computeSeasonStandings(seasonId);
  await enableVotes(seasonId, { fairPlayEnabled: true });
  await seedVotes(seasonId, voteOptions(ctx, ["sofia", "lucas"], "ethan"));
  return matchIds.length + challengeMatches;
}

// ---------------------------------------------------------------------------
// Challenges (pool ranked season)
// ---------------------------------------------------------------------------

type DemoChallenge = {
  sideA: string[];
  sideB: string[];
  format: ChallengeFormat;
  stake: number;
  message?: string;
  /** Days ago; undefined leaves the challenge waiting for an answer. */
  acceptedDaysAgo?: number;
  /** Winning side of each game played so far, in order. */
  games: ChallengeSide[];
};

/**
 * One challenge per screen state: two completed, one expired, one under way for the admin,
 * and one waiting for the admin's answer. Each player accepts at most one a week, as the app
 * enforces; the challenge under way sits in the previous week so the admin can still accept.
 */
const DEMO_CHALLENGES: DemoChallenge[] = [
  {
    sideA: ["ava"],
    sideB: ["sofia"],
    format: "bo3",
    stake: 40,
    acceptedDaysAgo: 24,
    games: ["A", "B", "A"],
    message: "Best of three, no excuses this time.",
  },
  { sideA: ["oliver"], sideB: ["hana"], format: "bo5", stake: 50, acceptedDaysAgo: 22, games: ["B"] },
  { sideA: ["noah", "maya"], sideB: ["ethan", "chloe"], format: "bo1", stake: 30, acceptedDaysAgo: 12, games: ["B"] },
  { sideA: [DEMO_ADMIN_KEY], sideB: ["liam"], format: "bo3", stake: 40, acceptedDaysAgo: 9, games: ["A"] },
  {
    sideA: ["daniel"],
    sideB: [DEMO_ADMIN_KEY],
    format: "bo1",
    stake: 30,
    games: [],
    message: "Rematch? Loser buys the drinks.",
  },
];

/** Frozen terms are priced on the ratings of the first replay. */
async function insertChallenge(ctx: DemoContext, seasonId: string, def: DemoChallenge): Promise<string> {
  const sides = { A: def.sideA.map((k) => idOf(ctx, k)), B: def.sideB.map((k) => idOf(ctx, k)) };
  // shortcut: priced on end-of-season MMR, not the MMR on the day it was sent; fine for a demo.
  const mmrs = await challengeRepository.getCurrentMmrs(db, seasonId, [...sides.A, ...sides.B]);
  const mmrOf = (ids: string[]) => ids.map((id) => mmrs.get(id) ?? 1000);
  const { stakeA, stakeB, winProbabilityA } = challengeTerms(mmrOf(sides.A), mmrOf(sides.B), def.format, def.stake);
  const accepted = def.acceptedDaysAgo !== undefined ? daysAgo(ctx, def.acceptedDaysAgo, 12) : null;
  const createdAt = accepted ? new Date(accepted.getTime() - 5 * 3_600_000) : hoursAgo(ctx, 6);
  const respondBy = new Date(createdAt.getTime() + 48 * 3_600_000);
  const row = {
    tournamentId: seasonId,
    challengerId: sides.A[0]!,
    format: def.format,
    stake: def.stake,
    shieldMinGain: 5,
    message: def.message ?? null,
    createdAt,
    respondBy,
    stakeA,
    stakeB,
    winProbabilityA,
    ...(accepted && {
      status: "accepted" as const,
      acceptedAt: accepted,
      deadline: new Date(accepted.getTime() + 14 * 86_400_000),
      quotaWeek: startOfWeekInZone(accepted),
    }),
  };
  const response = (id: string) => (accepted || id === sides.A[0] ? ("accepted" as const) : ("pending" as const));
  const participants = [
    ...sides.A.map((playerId) => ({ playerId, side: "A" as const, response: response(playerId) })),
    ...sides.B.map((playerId) => ({ playerId, side: "B" as const, response: response(playerId) })),
  ];
  const inserted = await db.transaction((tx) => challengeRepository.insert(tx, row, participants));
  if (!accepted) await challengeNotifier.notify(inserted, sides.B, "RECEIVED");
  return inserted.id;
}

async function seedChallenges(ctx: DemoContext, pool: SeededDiscipline, seasonId: string): Promise<number> {
  let played = 0;
  for (const def of DEMO_CHALLENGES) {
    const challengeId = await insertChallenge(ctx, seasonId, def);
    for (const [game, winnerSide] of def.games.entries()) {
      // Games every other evening from the day after acceptance, inside the 14-day window.
      const playedAt = eveningOf(ctx, def.acceptedDaysAgo! - 1 - game * 2);
      await insertMatch({
        tournamentId: seasonId,
        sides: [
          { playerIds: def.sideA.map((k) => idOf(ctx, k)), score: null },
          { playerIds: def.sideB.map((k) => idOf(ctx, k)), score: null },
        ],
        winnerSide,
        outcomeTypeId: outcomeOf(pool, POOL_OUTCOMES.standard).id,
        playedAt,
        reportedBy: idOf(ctx, def.sideA[0]!),
        challengeId,
      });
      played++;
    }
  }
  return played;
}

// ---------------------------------------------------------------------------
// Kart ranked season: N-way matches
// ---------------------------------------------------------------------------

const KART_DRIVER_KEYS = [DEMO_ADMIN_KEY, "liam", "ava", "sofia", "noah", "maya", "ethan", "chloe", "lucas", "hana"];

async function createKartSeason(ctx: DemoContext, kart: SeededDiscipline): Promise<string> {
  const row = baseRow(ctx, kart, {
    name: "Kart Ranked Season",
    description:
      "Three or four drivers per Grand Prix. Your rating moves with every rival you finish ahead of, or behind.",
    mode: "ranked",
    validationMode: "none",
    maxSidesPerMatch: 4,
    minScore: 0,
    maxScore: KART_RACE_POINTS[0] * KART_RACES_PER_GRAND_PRIX,
    startDate: dateStr(daysAgo(ctx, 40)),
    endDate: dateStr(daysAgo(ctx, -30)),
    createdAt: daysAgo(ctx, 42),
  });
  const seasonId = await createCompetition(
    row,
    KART_DRIVER_KEYS.map((key) => idOf(ctx, key)),
  );
  await addRankedConfig(seasonId);
  return seasonId;
}

/** Each driver's Grand Prix total: four races ordered by strength plus luck. */
function grandPrixTotals(ctx: DemoContext, drivers: string[]): number[] {
  const totals = drivers.map(() => 0);
  for (let race = 0; race < KART_RACES_PER_GRAND_PRIX; race++) {
    const pace = drivers.map((d) => (ctx.strength.get(d) ?? 0.5) + ctx.random.next() * 0.6);
    const order = drivers.map((_, i) => i).sort((a, b) => pace[b]! - pace[a]!);
    order.forEach((driver, place) => (totals[driver]! += KART_RACE_POINTS[place]!));
  }
  // No shared places: a tie on points goes to whoever was listed first, one point down for the other.
  const order = drivers.map((_, i) => i).sort((a, b) => totals[b]! - totals[a]!);
  for (let i = 1; i < order.length; i++) {
    const above = totals[order[i - 1]!]!;
    if (totals[order[i]!]! >= above) totals[order[i]!] = above - 1;
  }
  return totals;
}

type GrandPrix = { seasonId: string; drivers: string[]; playedAt: Date };

function kartGrandPrix(
  ctx: DemoContext,
  kart: SeededDiscipline,
  { seasonId, drivers, playedAt }: GrandPrix,
): MatchInput {
  const totals = grandPrixTotals(ctx, drivers);
  const forfeit = ctx.random.next() < 0.05;
  // A no-show scores nothing; the others still raced.
  if (forfeit) totals[drivers.length - 1] = 0;
  const outcome = forfeit ? KART_OUTCOMES.forfeit : KART_OUTCOMES.standard;
  return {
    tournamentId: seasonId,
    sides: drivers.map((d, i) => ({ playerIds: [d], score: totals[i]! })),
    outcomeTypeId: outcomeOf(kart, outcome).id,
    outcomeReasonId: forfeit ? reasonOf(kart, outcome, FORFEIT_REASONS.noShow) : undefined,
    playedAt,
    reportedBy: drivers[0],
  };
}

/** About 45 Grand Prix over 40 evenings, then a few recent ones with the admin. */
function kartSchedule(ctx: DemoContext): { drivers: string[]; playedAt: Date }[] {
  const ids = KART_DRIVER_KEYS.map((key) => idOf(ctx, key));
  const pick = (count: number, pool: string[]) => ctx.random.shuffle([...pool]).slice(0, count);
  const schedule = Array.from({ length: 45 }, (_, i) => ({
    drivers: pick(ctx.random.int(3, 4), ids),
    playedAt: eveningOf(ctx, 39 - Math.floor((i / 45) * 37)),
  }));
  const others = ids.filter((id) => id !== adminId(ctx));
  for (const hours of [60, 30, 8]) {
    schedule.push({ drivers: [adminId(ctx), ...pick(ctx.random.int(2, 3), others)], playedAt: hoursAgo(ctx, hours) });
  }
  return schedule;
}

async function seedKartSeason(ctx: DemoContext, kart: SeededDiscipline): Promise<number> {
  const seasonId = await createKartSeason(ctx, kart);
  const schedule = kartSchedule(ctx);
  for (const { drivers, playedAt } of schedule) {
    await insertMatch(kartGrandPrix(ctx, kart, { seasonId, drivers, playedAt }));
  }
  await computeSeasonStandings(seasonId);
  await enableVotes(seasonId, { fairPlayEnabled: true });
  return schedule.length;
}

// ---------------------------------------------------------------------------
// Bracket
// ---------------------------------------------------------------------------

async function createCup(ctx: DemoContext, pool: SeededDiscipline): Promise<string> {
  const keys = [DEMO_ADMIN_KEY, "ava", "sofia", "noah", "maya", "ethan", "chloe", "liam"];
  const row = baseRow(ctx, pool, {
    name: "Friday Night Pool Cup",
    description: "Single elimination, eight players, third-place match included.",
    mode: "bracket",
    startDate: dateStr(daysAgo(ctx, 6)),
    endDate: dateStr(daysAgo(ctx, -3)),
    createdAt: daysAgo(ctx, 12),
  });
  const tournamentId = await createCompetition(
    row,
    keys.map((key) => idOf(ctx, key)),
  );
  await db.insert(tournamentScoringConfigs).values({ tournamentId });
  await bracketService.generateBracket(
    tournamentId,
    { bracketType: "single_elimination", seedingType: "random", hasBronzeMatch: true },
    adminId(ctx),
  );
  return tournamentId;
}

/** Quarters and semis played; the final and the third-place match are left to play. */
async function seedCup(ctx: DemoContext, pool: SeededDiscipline): Promise<number> {
  const tournamentId = await createCup(ctx, pool);
  const config = await db.query.bracketConfigs.findFirst({ where: eq(bracketConfigs.tournamentId, tournamentId) });
  if (!config) throw new Error("Bracket config missing right after generation");

  const rounds = (await db.query.bracketRounds.findMany({ where: eq(bracketRounds.bracketConfigId, config.id) }))
    .filter((r) => r.bracketType === "winners")
    .sort((a, b) => a.roundNumber - b.roundNumber)
    .slice(0, 2);

  const decide = (playerA: string, playerB: string): BracketResult =>
    poolResult(ctx, pool, wins(ctx, playerA, playerB));
  for (const round of rounds) {
    await playBracketRound(round.id, daysAgo(ctx, 6 - round.roundNumber * 2, 20, 30), decide);
  }
  return 6;
}

// ---------------------------------------------------------------------------
// Static teams
// ---------------------------------------------------------------------------

const DOUBLES_TEAMS: { name: string; members: [string, string] }[] = [
  { name: "The Spin Doctors", members: [DEMO_ADMIN_KEY, "amara"] },
  { name: "Golden Goals", members: ["ava", "daniel"] },
  { name: "Bar Raisers", members: ["sofia", "oliver"] },
  { name: "Midfield Maestros", members: ["noah", "hana"] },
  { name: "Late Tacklers", members: ["isabella", "mateo"] },
  { name: "Rod Squad", members: ["grace", "lucas"] },
];

async function createDoublesLeague(
  ctx: DemoContext,
  discipline: SeededDiscipline,
): Promise<{ tournamentId: string; teams: { id: string; players: string[] }[] }> {
  const players = DOUBLES_TEAMS.flatMap((t) => t.members.map((key) => idOf(ctx, key)));
  const row = baseRow(ctx, discipline, {
    name: "Table Football Doubles",
    description: "Fixed teams of two, every team plays every other one twice.",
    mode: "championship",
    teamMode: "static",
    minTeamSize: 2,
    maxTeamSize: 2,
    maxScore: 10,
    startDate: dateStr(daysAgo(ctx, 30)),
    endDate: dateStr(daysAgo(ctx, -20)),
    createdAt: daysAgo(ctx, 33),
  });
  const tournamentId = await createCompetition(row, players);
  await addChampionshipConfig(tournamentId, 2 * (DOUBLES_TEAMS.length - 1));

  const teams = [];
  for (const team of DOUBLES_TEAMS) {
    const memberIds = team.members.map((key) => idOf(ctx, key));
    teams.push({ id: await createTeam(tournamentId, team.name, memberIds, adminId(ctx)), players: memberIds });
  }
  return { tournamentId, teams };
}

function teamStrength(ctx: DemoContext, players: string[]): number {
  return players.reduce((sum, p) => sum + (ctx.strength.get(p) ?? 0.5), 0) / players.length;
}

async function seedDoublesLeague(ctx: DemoContext, discipline: SeededDiscipline): Promise<number> {
  const { tournamentId, teams } = await createDoublesLeague(ctx, discipline);
  const pairs = buildPairings(ctx.random, teams, 1);

  for (const [i, [teamA, teamB]] of pairs.entries()) {
    const aWins = favouredWins(ctx.random, teamStrength(ctx, teamA.players), teamStrength(ctx, teamB.players));
    const result = tableFootballResult(ctx, discipline, aWins);
    const last = i === pairs.length - 1;
    await insertMatch({
      tournamentId,
      sides: [
        { teamId: teamA.id, playerIds: teamA.players, score: result.scoreA },
        { teamId: teamB.id, playerIds: teamB.players, score: result.scoreB },
      ],
      outcomeTypeId: result.outcomeTypeId,
      // The newest result is still waiting for the other team to confirm it.
      status: last ? "reported" : "finalized",
      playedAt: last ? hoursAgo(ctx, 20) : eveningOf(ctx, 28 - Math.floor((i / pairs.length) * 26)),
      reportedBy: teamA.players[0],
    });
  }
  await standingsService.recalculatePointsInternal(tournamentId);
  // MVP only means something in team matches: the doubles are where it shows.
  await enableVotes(tournamentId);
  await seedVotes(tournamentId, voteOptions(ctx, ["ava", "noah"]));
  return pairs.length;
}

// ---------------------------------------------------------------------------
// Open for registration
// ---------------------------------------------------------------------------

/** Starts next week, no match yet: somewhere to try registering and reporting. */
async function seedDartsOpen(ctx: DemoContext, darts: SeededDiscipline): Promise<void> {
  const keys = ["liam", "sofia", "ethan", "chloe", "daniel", "hana"];
  const row = baseRow(ctx, darts, {
    name: "Darts Winter Open",
    description: "Registration is open. Join, then play anyone else registered: best of 5 legs.",
    mode: "championship",
    status: "open",
    maxScore: 3,
    validationMode: "auto",
    validationTimerHours: 24,
    startDate: dateStr(daysAgo(ctx, -7)),
    endDate: dateStr(daysAgo(ctx, -60)),
    createdAt: daysAgo(ctx, 2),
  });
  const tournamentId = await createCompetition(
    row,
    keys.map((key) => idOf(ctx, key)),
  );
  await addChampionshipConfig(tournamentId, 10);
}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

/**
 * Writes the whole demo data set. Expects an empty database: the caller checks.
 * `now` is injectable for tests; production uses the real clock.
 */
export async function seedDemoData(now: Date = new Date()): Promise<DemoSummary> {
  const ctx: DemoContext = { random: createRandom(20261108), now, ids: new Map(), strength: new Map() };

  await seedPeople(ctx);
  await seedAvatars(ctx);

  const pool = await createDiscipline(POOL);
  const tableFootball = await createDiscipline(TABLE_FOOTBALL);
  const darts = await createDiscipline(DARTS);
  const kart = await createDiscipline(KART_RACING);

  let matches = 0;
  matches += await seedSpringLeague(ctx, pool);
  matches += await seedPoolLeague(ctx, pool);
  matches += await seedRankedSeason(ctx, pool);
  matches += await seedKartSeason(ctx, kart);
  matches += await seedCup(ctx, pool);
  matches += await seedDoublesLeague(ctx, tableFootball);
  await seedDartsOpen(ctx, darts);

  return { players: DEMO_PEOPLE.length, competitions: 7, matches };
}
