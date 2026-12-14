/**
 * Showcase seed — populates the screenshot database used by the docs site.
 *
 * Usage (from backend/):
 *   DATABASE_URL=postgres://skolarena:skolarena@localhost:5436/skolarena_showcase \
 *     bun run scripts/seed-showcase.ts
 *
 * This is NOT the e2e seed (scripts/seed-e2e.ts, port 5435). That one is tuned
 * for assertions and stays deliberately small; this one exists to make the app
 * look like a competition that has actually been played: twelve players with
 * real-sounding names, six tournaments, a season's worth of matches, and MMR
 * computed by the real engine rather than hardcoded.
 *
 * Deterministic: every "random" draw comes from a seeded LCG, so re-running the
 * script on a fresh database reproduces the same standings, the same ladder, and
 * therefore the same screenshots.
 */

import { hashPassword } from "better-auth/crypto";
import { runMigrations } from "../src/utils/migrate";
import { db } from "../src/config/database";
import {
  user,
  tournamentScoringConfigs,
  championshipConfigs,
  rankedSeasonConfigs,
  bracketConfigs,
  bracketRounds,
} from "../src/db/schema";
import { eq } from "drizzle-orm";
import { newId } from "../src/utils/uuid";
import { avatarService } from "../src/services/avatar.service";
import { standingsService } from "../src/services/standings.service";
import { mmrCalculationService } from "../src/services/mmr-calculation.service";
import { bracketService } from "../src/services/bracket.service";
import { rankedSeasonService } from "../src/services/ranked-season.service";
import { rankedSeasonRepository } from "../src/repository/ranked-season.repository";
import { KART_OUTCOMES, KART_RACING } from "../src/demo/demo-dataset";
import { readAvatar, type AvatarName } from "../src/demo/avatars";
import { buildPairings as pairUp, createRandom, favouredWins as favoured } from "../src/demo/random";
import {
  createAccount,
  createCompetition,
  createDiscipline,
  insertChallenge,
  insertMatch as insertSeededMatch,
  outcomeOf,
  playBracketRound,
  enableVotes,
  seedVotes,
  type MatchStatus,
} from "../src/demo/builders";

// ---------------------------------------------------------------------------
// Deterministic randomness
// ---------------------------------------------------------------------------

// The building blocks are shared with the demo data (src/demo/), the seed and the
// draws are this script's own: same seed, same screenshots.
const random = createRandom(20260823);
const rand = random.next;
const randInt = random.int;

// ---------------------------------------------------------------------------
// Identities
// ---------------------------------------------------------------------------

const PASSWORD = "ShowcasePass123!";
const ADMIN_EMAIL = "margaux@skol.demo";

type PlayerDef = {
  key: string;
  name: string;
  short: string;
  /** Hidden skill, 0..1. Drives who wins; never surfaced in the app. */
  strength: number;
};

const ADMIN = { key: "margaux", name: "Margaux Lemoine", short: "MLE" };

const PLAYERS: PlayerDef[] = [
  { key: "theo", name: "Theo Marchand", short: "TMA", strength: 0.88 },
  { key: "camille", name: "Camille Roussel", short: "CRO", strength: 0.66 },
  { key: "ilyas", name: "Ilyas Benali", short: "IBE", strength: 0.95 },
  { key: "marta", name: "Marta Kowalczyk", short: "MKO", strength: 0.68 },
  { key: "lucas", name: "Lucas Ferreira", short: "LFE", strength: 0.61 },
  { key: "anais", name: "Anais Delcourt", short: "ADE", strength: 0.71 },
  { key: "youssef", name: "Youssef Amrani", short: "YAM", strength: 0.55 },
  { key: "nina", name: "Nina Berglund", short: "NBE", strength: 0.64 },
  { key: "rafael", name: "Rafael Costa", short: "RCO", strength: 0.47 },
  { key: "elias", name: "Elias Ndiaye", short: "END", strength: 0.58 },
  { key: "chloe", name: "Chloe Vasseur", short: "CVA", strength: 0.42 },
  { key: "jonas", name: "Jonas Weber", short: "JWE", strength: 0.35 },
];

/** Populated by seedUsers(): key -> app_users.id */
const userId = new Map<string, string>();
const strengthOf = new Map<string, number>();

function id(key: string): string {
  const value = userId.get(key);
  if (!value) throw new Error(`Unknown seeded user: ${key}`);
  return value;
}

// ---------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------

/**
 * Frozen "today", so a re-seed produces the same standings. Move it to the day of the capture:
 * the app reads the real clock, and shows a competition whose end date has passed as over.
 */
const NOW = new Date("2026-12-13T18:30:00.000Z");

function daysAgo(n: number, hour = 20, minute = 15): Date {
  const d = new Date(NOW.getTime() - n * 86_400_000);
  d.setUTCHours(hour, minute, 0, 0);
  return d;
}
function dateStr(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/**
 * Real wall clock, unlike NOW. Matches still awaiting confirmation have to be
 * recent relative to the machine taking the screenshots, or the app shows their
 * 48h window as expired and hides the accept / dispute buttons.
 */
const REAL_NOW = new Date();
function hoursAgo(n: number): Date {
  return new Date(REAL_NOW.getTime() - n * 3_600_000);
}

/**
 * Monday 00:00 of the real current week.
 *
 * The "MMR this week" tile on a player's season profile counts history entries
 * after `startOfWeek(new Date(), { weekStartsOn: 1 })` — the real clock, not
 * the frozen NOW above. Anything stamped against NOW falls out of that window
 * within days of a re-seed and the tile renders an em dash, so the tail of the
 * ranked season is anchored here instead.
 */
function realWeekStart(): Date {
  const d = new Date(REAL_NOW);
  const mondayOffset = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - mondayOffset);
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

/**
 * `count` instants spread across the current real week, oldest first, always
 * strictly inside it whatever weekday the capture runs on.
 */
function thisWeekSpread(count: number): Date[] {
  const start = realWeekStart().getTime() + 9 * 3_600_000;
  const end = REAL_NOW.getTime() - 2 * 3_600_000;
  const span = Math.max(end - start, 3_600_000);
  return Array.from(
    { length: count },
    (_, i) => new Date(start + Math.round((span * (i + 1)) / (count + 1))),
  );
}

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------

async function seedUsers() {
  const defs = [
    { ...ADMIN, role: "super_admin" as const, email: ADMIN_EMAIL, strength: 0.5 },
    ...PLAYERS.map((p) => ({
      ...p,
      role: "player" as const,
      email: `${p.key}@skol.demo`,
    })),
  ];

  const passwordHash = await hashPassword(PASSWORD);
  for (const def of defs) {
    const appId = await createAccount({
      authId: `showcase-auth-${def.key}`,
      name: def.name,
      email: def.email,
      shortName: def.short,
      role: def.role,
      passwordHash,
      // Enough reports behind them that the app shows an established player,
      // not someone on their first match.
      trustScoreCount: def.role === "player" ? randInt(4, 18) : 0,
      lastLoginAt: daysAgo(randInt(0, 3), 19, 0),
    });

    userId.set(def.key, appId);
    strengthOf.set(appId, def.strength);
  }

  console.log(`Seeded ${defs.length} users`);
}

/**
 * Players with a picture, the rest keep their initials: a real club is a mix of
 * both, and the screenshots should show the fallback as much as the avatar.
 * The files live in src/demo/avatars/, shared with the demo data.
 */
const AVATAR_KEYS: AvatarName[] = ["theo", "ilyas", "camille", "marta", "anais", "lucas", "nina"];

async function seedAvatars() {
  for (const key of AVATAR_KEYS) {
    const bytes = await readAvatar(key);
    // The real upload pipeline: same resize, same variants, same storage keys.
    await avatarService.setAvatar(id(key), bytes);
  }
  console.log(`Seeded ${AVATAR_KEYS.length} avatars`);
}

// ---------------------------------------------------------------------------
// Disciplines
// ---------------------------------------------------------------------------

type DisciplineIds = { discipline: string; standard: string; overtime: string; forfeit: string };

async function seedDiscipline(
  name: string,
  icon: string,
  scoreInstructions: string,
): Promise<DisciplineIds> {
  const seeded = await createDiscipline({
    name,
    icon,
    scoreInstructions,
    teamInteractionMode: "INDIVIDUAL",
    outcomes: [
      { name: "Standard win", isDefault: true },
      // A game decided in overtime was close, so it moves the rating less than
      // a clean win. This is the mmrMultiplier knob the docs describe.
      { name: "Overtime win", mmrMultiplier: 0.8 },
      // The whole point of the setting: a walkover moves the standings but
      // leaves nobody's rating touched.
      { name: "Forfeit", scoreCountsForMmr: false, reasons: ["No-show", "Withdrawal"] },
    ],
  });
  return {
    discipline: seeded.id,
    standard: outcomeOf(seeded, "Standard win").id,
    overtime: outcomeOf(seeded, "Overtime win").id,
    forfeit: outcomeOf(seeded, "Forfeit").id,
  };
}

// ---------------------------------------------------------------------------
// Matches
// ---------------------------------------------------------------------------

/** A 1v1 flex match, on the shared builder. */
async function insertMatch(opts: {
  tournamentId: string;
  outcomeTypeId: string;
  playerA: string;
  playerB: string;
  scoreA: number;
  scoreB: number;
  playedAt: Date;
  status?: MatchStatus;
  reportedBy?: string;
}): Promise<string> {
  return insertSeededMatch({
    tournamentId: opts.tournamentId,
    sides: [
      { playerIds: [opts.playerA], score: opts.scoreA },
      { playerIds: [opts.playerB], score: opts.scoreB },
    ],
    outcomeTypeId: opts.outcomeTypeId,
    playedAt: opts.playedAt,
    status: opts.status,
    reportedBy: opts.reportedBy ?? opts.playerA,
    contestationReason: "Last goal was scored after the buzzer.",
  });
}

/** Table football score: winner reaches 10, loser lands somewhere below. */
function drawScore(strongerWins: boolean): [number, number] {
  const loser = randInt(2, 8);
  return strongerWins ? [10, loser] : [loser, 10];
}

/**
 * Round-robin-ish schedule: every pair meets at most `meetings` times, in an
 * unpredictable order.
 */
function buildPairings(playerIds: string[], meetings: number) {
  return pairUp(random, playerIds, meetings);
}

/** Result drawn from the two hidden strengths: ordered standings, but not perfectly. */
function favouredWins(playerA: string, playerB: string): boolean {
  return favoured(random, strengthOf.get(playerA) ?? 0.5, strengthOf.get(playerB) ?? 0.5);
}

// ---------------------------------------------------------------------------
// Championships
// ---------------------------------------------------------------------------

async function seedChampionship(opts: {
  name: string;
  description: string;
  discipline: DisciplineIds;
  playerKeys: string[];
  status: "ongoing" | "finished";
  startDaysAgo: number;
  endDaysAgo: number;
  matchCount: number;
  /** The viewer's matches of the last hours. One is left to confirm, one is disputed. */
  recentCount?: number;
  /** Player the screenshots are taken as; the open matches are made to be theirs. */
  viewerKey?: string;
}): Promise<string> {
  const tournamentId = newId();
  const playerIds = opts.playerKeys.map(id);

  await createCompetition(
    {
      id: tournamentId,
      name: opts.name,
      description: opts.description,
      mode: "championship",
      teamMode: "flex",
      status: opts.status,
      minTeamSize: 1,
      maxTeamSize: 1,
      scoreEnabled: true,
      allowDraw: false,
      minScore: 0,
      maxScore: 10,
      validationMode: "strict",
      validationTimerHours: 48,
      startDate: dateStr(daysAgo(opts.startDaysAgo)),
      endDate: dateStr(daysAgo(opts.endDaysAgo)),
      disciplineId: opts.discipline.discipline,
      createdBy: id(ADMIN.key),
      createdAt: daysAgo(opts.startDaysAgo + 3),
    },
    playerIds,
  );
  await db.insert(tournamentScoringConfigs).values({
    tournamentId,
    pointPerVictory: 3,
    pointPerDraw: 1,
    pointPerLoss: 0,
  });
  await db.insert(championshipConfigs).values({
    tournamentId,
    maxMatchesPerPlayer: 14,
    maxTimesWithSamePartner: 2,
    maxTimesWithSameOpponent: 2,
  });

  const pairs = buildPairings(playerIds, 2).slice(0, opts.matchCount);
  // Matches are spread from the start date up to today, never past it: a season
  // that has not finished yet cannot already have results dated next month.
  const span = Math.max(opts.startDaysAgo - Math.max(opts.endDaysAgo, 0), 1);
  const recentCount = opts.recentCount ?? 0;
  const viewerId = opts.viewerKey ? id(opts.viewerKey) : null;

  for (let i = 0; i < pairs.length; i++) {
    const [playerA, pairedB] = pairs[i]!;

    // The tail of the schedule is what was just played. A single result waits for the
    // viewer: more would push their competitions off the home screenshot.
    const remaining = pairs.length - i;
    const isRecent = remaining <= recentCount;
    let status: MatchStatus = "finalized";
    if (isRecent && remaining === recentCount) status = "reported";
    else if (isRecent && remaining === 1) status = "disputed";

    // The screenshots are taken as `viewerKey`, and the confirm / contest panel
    // only renders for a player who is actually in the match, so every recent
    // match is one of theirs.
    const playerB =
      isRecent && viewerId && playerA !== viewerId && pairedB !== viewerId
        ? viewerId
        : pairedB;

    const aWins = favouredWins(playerA, playerB);
    const [scoreA, scoreB] = drawScore(aWins);
    const dayOffset = opts.startDaysAgo - Math.floor((i / pairs.length) * span);

    await insertMatch({
      tournamentId,
      outcomeTypeId: opts.discipline.standard,
      playerA,
      playerB,
      scoreA,
      scoreB,
      playedAt:
        !isRecent
          ? daysAgo(dayOffset, randInt(17, 22), randInt(0, 59))
          : hoursAgo(randInt(3, 30)),
      status,
      // Someone else has to be the reporter, otherwise there is nothing left
      // for the viewer to confirm.
      reportedBy:
        !isRecent
          ? rand() < 0.5
            ? playerA
            : playerB
          : playerA === viewerId
            ? playerB
            : playerA,
    });
  }

  await standingsService.recalculatePointsInternal(tournamentId);
  console.log(`Seeded championship "${opts.name}" (${pairs.length} matches)`);
  return tournamentId;
}

// ---------------------------------------------------------------------------
// Ranked season
// ---------------------------------------------------------------------------

/**
 * Mostly clean wins, with enough overtime results and walkovers that the
 * season's outcome-distribution chart shows a distribution instead of one bar
 * sitting at 100%.
 */
function pickRankedOutcome(discipline: DisciplineIds): string {
  const roll = rand();
  if (roll < 0.06) return discipline.forfeit;
  if (roll < 0.24) return discipline.overtime;
  return discipline.standard;
}

async function seedRankedSeason(discipline: DisciplineIds): Promise<string> {
  const seasonId = newId();
  const playerIds = PLAYERS.map((p) => id(p.key));

  await createCompetition(
    {
      id: seasonId,
      name: "Ranked Season 4",
      description:
        "Continuous ladder play. Face anyone, any time, and the rating follows you across the season.",
      mode: "ranked",
      teamMode: "flex",
      status: "ongoing",
      minTeamSize: 1,
      maxTeamSize: 1,
      scoreEnabled: true,
      allowDraw: false,
      minScore: 0,
      maxScore: 10,
      // No confirmation step: a ranked result counts the moment it is reported.
      // This is also what keeps the Live/Official switch off the standings
      // screenshot — TournamentStandingsTab only renders it when the mode is not
      // "none".
      validationMode: "none",
      validationTimerHours: 48,
      startDate: dateStr(daysAgo(74)),
      endDate: dateStr(daysAgo(-16)),
      disciplineId: discipline.discipline,
      createdBy: id(ADMIN.key),
      createdAt: daysAgo(78),
    },
    playerIds,
  );
  await db.insert(rankedSeasonConfigs).values({
    tournamentId: seasonId,
    baseMmr: 1000,
    kFactor: 32,
    placementMatches: 5,
    challengeEnabled: true,
  });
  // The default ladder: tiers named by key, so the shots follow the capture language.
  await rankedSeasonRepository.initDefaultTiers(seasonId, 1000);

  const pairs = buildPairings(playerIds, 2).slice(0, 84);
  const matchIds: string[] = [];

  for (let i = 0; i < pairs.length; i++) {
    const [playerA, playerB] = pairs[i]!;
    const aWins = favouredWins(playerA, playerB);
    const [scoreA, scoreB] = drawScore(aWins);
    const dayOffset = 70 - Math.floor((i / pairs.length) * 69);

    matchIds.push(
      await insertMatch({
        tournamentId: seasonId,
        outcomeTypeId: pickRankedOutcome(discipline),
        playerA,
        playerB,
        scoreA,
        scoreB,
        playedAt: daysAgo(dayOffset, randInt(17, 22), randInt(0, 59)),
        reportedBy: rand() < 0.5 ? playerA : playerB,
      }),
    );
  }

  // A handful of recent matches for the showcase account, stamped inside the
  // real current week so its "MMR this week" tile has something to show. Theo
  // takes three of four, which nets him a gain without lifting him past Ilyas.
  const recent: [string, boolean][] = [
    ["camille", true],
    ["ilyas", false],
    ["marta", true],
    ["anais", true],
  ];
  const recentTimes = thisWeekSpread(recent.length);
  for (let i = 0; i < recent.length; i++) {
    const [opponentKey, theoWins] = recent[i]!;
    const [scoreA, scoreB] = drawScore(theoWins);
    matchIds.push(
      await insertMatch({
        tournamentId: seasonId,
        outcomeTypeId: i === 1 ? discipline.overtime : discipline.standard,
        playerA: id("theo"),
        playerB: id(opponentKey),
        scoreA,
        scoreB,
        playedAt: recentTimes[i]!,
        reportedBy: id("theo"),
      }),
    );
  }

  // Ratings come out of the real engine, in the order the matches were played,
  // so the ladder, the streaks and the history charts all agree with each other.
  for (const matchId of matchIds) {
    await mmrCalculationService.processMatchFinalization(matchId);
  }

  await seedChallenges(seasonId, discipline);

  // Tier thresholds are percentiles of the pool, not fixed bands: without this
  // the ladder keeps the placeholder minMmr values above and every player lands
  // in the bottom tier.
  await rankedSeasonService.recalculateTierMinMmr(seasonId, 1000);

  console.log(`Seeded ranked season (${matchIds.length} matches, MMR computed)`);
  return seasonId;
}

type ShowcaseChallenge = {
  sides: [string, string];
  /** Undefined leaves it waiting for an answer. */
  acceptedDaysAgo?: number;
  games: ("A" | "B")[];
  message?: string;
};

/** One of each state: to answer and under way for Theo, under way and finished for others. */
const CHALLENGES: ShowcaseChallenge[] = [
  { sides: ["marta", "anais"], acceptedDaysAgo: 18, games: ["A", "B", "A"] },
  { sides: ["theo", "ilyas"], acceptedDaysAgo: 8, games: ["A", "B"], message: "Best of three for the top spot?" },
  { sides: ["lucas", "nina"], acceptedDaysAgo: 5, games: ["B"] },
  { sides: ["camille", "theo"], games: [], message: "Rematch. Loser buys the coffees." },
];

function onEvening(date: Date): Date {
  const evening = new Date(date);
  evening.setUTCHours(19, 30, 0, 0);
  return evening;
}

/** On the real clock: the app hides an invitation or a series whose deadline has passed. */
async function seedChallenges(seasonId: string, discipline: DisciplineIds): Promise<void> {
  for (const def of CHALLENGES) {
    const [a, b] = def.sides.map(id) as [string, string];
    const start = def.acceptedDaysAgo;
    const challengeId = await insertChallenge({
      tournamentId: seasonId,
      sideA: [a],
      sideB: [b],
      format: "bo3",
      stake: 40,
      message: def.message,
      acceptedAt: start === undefined ? undefined : hoursAgo(start * 24),
      now: REAL_NOW,
    });
    for (const [index, winner] of def.games.entries()) {
      const [scoreA, scoreB] = winner === "A" ? [10, 7] : [8, 10];
      await insertSeededMatch({
        tournamentId: seasonId,
        sides: [
          { playerIds: [a], score: scoreA },
          { playerIds: [b], score: scoreB },
        ],
        outcomeTypeId: discipline.standard,
        playedAt: onEvening(hoursAgo((start! - 1 - index * 2) * 24)),
        reportedBy: a,
        challengeId,
      });
    }
  }
  // Settles the finished series: stakes only move inside the chronological replay.
  await mmrCalculationService.recalculateSeasonMmrDeterministic(seasonId);
}

// ---------------------------------------------------------------------------
// Kart season (matches of three sides or more)
// ---------------------------------------------------------------------------

const KART_KEYS = ["theo", "camille", "ilyas", "marta", "lucas", "anais"];

/** Three or four drivers a race, dated on the real clock; Theo drives in the newest one. */
async function seedKartSeason(): Promise<void> {
  const kart = await createDiscipline(KART_RACING);
  const tournamentId = newId();
  await createCompetition(
    {
      id: tournamentId,
      name: "Kart Season",
      description: "Three or four drivers per Grand Prix. Your rating moves with every rival you finish ahead of.",
      mode: "ranked",
      teamMode: "flex",
      status: "ongoing",
      minTeamSize: 1,
      maxTeamSize: 1,
      maxSidesPerMatch: 4,
      scoreEnabled: true,
      allowDraw: false,
      minScore: 0,
      maxScore: 60,
      validationMode: "none",
      validationTimerHours: 48,
      startDate: dateStr(hoursAgo(24 * 30)),
      endDate: dateStr(hoursAgo(-24 * 30)),
      disciplineId: kart.id,
      createdBy: id(ADMIN.key),
      createdAt: hoursAgo(24 * 32),
    },
    KART_KEYS.map(id),
  );
  await db.insert(rankedSeasonConfigs).values({ tournamentId, baseMmr: 1000, kFactor: 32, placementMatches: 5 });
  await rankedSeasonRepository.initDefaultTiers(tournamentId, 1000);

  const races = 24;
  for (let i = 0; i < races; i++) {
    const newest = i === races - 1;
    const drivers = newest
      ? ["theo", "camille", "ilyas", "marta"].map(id)
      : random.shuffle(KART_KEYS.map(id)).slice(0, randInt(3, 4));
    const pace = new Map(drivers.map((d) => [d, (strengthOf.get(d) ?? 0.5) + rand() * 0.6]));
    const order = [...drivers].sort((a, b) => pace.get(b)! - pace.get(a)!);
    await insertSeededMatch({
      tournamentId,
      sides: drivers.map((d) => ({ playerIds: [d], score: 56 - order.indexOf(d) * 7 - randInt(0, 4) })),
      outcomeTypeId: outcomeOf(kart, KART_OUTCOMES.standard).id,
      playedAt: hoursAgo(newest ? 5 : 24 * 29 - i * 28),
      reportedBy: drivers[0],
    });
  }
  await mmrCalculationService.recalculateSeasonMmrDeterministic(tournamentId);
  await rankedSeasonService.recalculateTierMinMmr(tournamentId, 1000);
  console.log(`Seeded kart season (${races} races)`);
}

// ---------------------------------------------------------------------------
// Doubles league (fair-play and MVP votes)
// ---------------------------------------------------------------------------

const DOUBLES_KEYS = ["theo", "camille", "ilyas", "marta", "lucas", "anais", "youssef", "nina"];

/** Four of the doubles players drawn into two pairs, side A first. */
function drawDoubles(): [string[], string[]] {
  const four = random.shuffle(DOUBLES_KEYS.map(id)).slice(0, 4);
  return [four.slice(0, 2), four.slice(2)];
}

function doublesStrength(players: string[]): number {
  return players.reduce((sum, p) => sum + (strengthOf.get(p) ?? 0.5), 0) / players.length;
}

async function insertDoubles(tournamentId: string, discipline: DisciplineIds, sides: [string[], string[]], playedAt: Date) {
  const [scoreA, scoreB] = drawScore(favoured(random, doublesStrength(sides[0]), doublesStrength(sides[1])));
  return insertSeededMatch({
    tournamentId,
    sides: [
      { playerIds: sides[0], score: scoreA },
      { playerIds: sides[1], score: scoreB },
    ],
    outcomeTypeId: discipline.standard,
    playedAt,
  });
}

/**
 * Flex 2v2 league dated on the real clock: votes only count for "of the week" over
 * the last seven real days, and MVP only exists in team matches. Its newest match,
 * Theo's, is left without ballots so the match screen shows the vote panel open.
 */
async function seedDoublesLeague(discipline: DisciplineIds): Promise<string> {
  const tournamentId = newId();
  await createCompetition(
    {
      id: tournamentId,
      name: "Doubles Night League",
      description: "Pick a partner on the night, play two against two. Rate your opponents and name the MVP after each game.",
      mode: "championship",
      teamMode: "flex",
      status: "ongoing",
      minTeamSize: 2,
      maxTeamSize: 2,
      scoreEnabled: true,
      allowDraw: false,
      minScore: 0,
      maxScore: 10,
      validationMode: "strict",
      validationTimerHours: 48,
      startDate: dateStr(hoursAgo(24 * 24)),
      endDate: dateStr(hoursAgo(-24 * 30)),
      disciplineId: discipline.discipline,
      createdBy: id(ADMIN.key),
      createdAt: hoursAgo(24 * 26),
    },
    DOUBLES_KEYS.map(id),
  );
  await db.insert(tournamentScoringConfigs).values({ tournamentId, pointPerVictory: 3, pointPerDraw: 1, pointPerLoss: 0 });
  await db.insert(championshipConfigs).values({ tournamentId, maxMatchesPerPlayer: 24, maxTimesWithSamePartner: 8, maxTimesWithSameOpponent: 8 });
  await enableVotes(tournamentId);

  const count = 36;
  for (let i = 0; i < count; i++) {
    await insertDoubles(tournamentId, discipline, drawDoubles(), hoursAgo(24 * 22 - i * ((24 * 21) / count)));
  }
  await seedVotes(tournamentId, { random, now: REAL_NOW, favourites: [id("ilyas"), id("anais")], hothead: id("youssef") });

  const theoSide = [id("theo"), id("marta")];
  await insertDoubles(tournamentId, discipline, [theoSide, [id("ilyas"), id("nina")]], hoursAgo(3));
  await standingsService.recalculatePointsInternal(tournamentId);
  console.log(`Seeded doubles league "Doubles Night League" (${count + 1} matches, votes)`);
  return tournamentId;
}

// ---------------------------------------------------------------------------
// Bracket
// ---------------------------------------------------------------------------

async function seedBracket(discipline: DisciplineIds, sourceTournamentId: string): Promise<string> {
  const tournamentId = newId();
  const playerKeys = [
    "theo",
    "ilyas",
    "camille",
    "anais",
    "marta",
    "nina",
    "lucas",
    "youssef",
  ];
  const playerIds = playerKeys.map(id);

  await createCompetition(
    {
      id: tournamentId,
      name: "Friday Night Cup",
      description:
        "Single elimination night, eight players, bronze match included.",
      mode: "bracket",
      teamMode: "flex",
      status: "ongoing",
      minTeamSize: 1,
      maxTeamSize: 1,
      scoreEnabled: true,
      allowDraw: false,
      minScore: 0,
      maxScore: 10,
      validationMode: "strict",
      validationTimerHours: 48,
      startDate: dateStr(daysAgo(4)),
      endDate: dateStr(daysAgo(-3)),
      disciplineId: discipline.discipline,
      createdBy: id(ADMIN.key),
      createdAt: daysAgo(11),
    },
    playerIds,
  );
  await db.insert(tournamentScoringConfigs).values({ tournamentId });

  // Built by the real service so the rounds, the seeds and the winner links are
  // exactly what the app would have produced.
  await bracketService.generateBracket(
    tournamentId,
    // Seeded rather than drawn: a random draw would change the matchups at every capture.
    { bracketType: "single_elimination", seedingType: "championship_based", sourceTournamentId, hasBronzeMatch: true },
    id(ADMIN.key),
  );

  // Round names now travel as i18n keys (`roundNameKey`) and the capture browser
  // asks for English, so the persisted `roundName` is only a fallback and is never
  // what the screenshots render. Nothing to rewrite here.
  const config = await db.query.bracketConfigs.findFirst({
    where: eq(bracketConfigs.tournamentId, tournamentId),
  });
  if (!config) throw new Error("Bracket config missing right after generation");

  const rounds = await db.query.bracketRounds.findMany({
    where: eq(bracketRounds.bracketConfigId, config.id),
  });

  // A bracket nobody has played yet is a grid of empty cards. Play the quarters
  // and the semis so the screenshot shows a tournament in progress: two rounds
  // of results, a final and a third place match still open.
  const mainRounds = rounds
    .filter((r) => r.bracketType === "winners")
    .sort((a, b) => a.roundNumber - b.roundNumber);

  for (const round of mainRounds.slice(0, 2)) {
    await playBracketRound(round.id, daysAgo(4 - round.roundNumber, 20, 30), (playerA, playerB) => {
      const [scoreA, scoreB] = drawScore(favouredWins(playerA, playerB));
      return { scoreA, scoreB, outcomeTypeId: discipline.standard };
    });
  }

  console.log('Seeded bracket "Friday Night Cup" (quarters and semis played)');
  return tournamentId;
}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is required");
  if (!/skolarena_showcase/.test(url)) {
    throw new Error(`Refusing to seed a non-showcase database: ${url}`);
  }

  await runMigrations();

  const existing = await db
    .select()
    .from(user)
    .where(eq(user.email, ADMIN_EMAIL))
    .limit(1);
  if (existing.length > 0) {
    console.log("Showcase database already seeded — skipping.");
    process.exit(0);
  }

  await seedUsers();
  await seedAvatars();

  const tableFootball = await seedDiscipline(
    "Table football",
    "fa fa-futbol",
    "First side to 10 goals. Report the final score for both sides.",
  );
  const darts = await seedDiscipline(
    "Darts",
    "fa fa-bullseye",
    "501, straight out. Report the number of legs won by each side.",
  );

  const leagueId = await seedChampionship({
    name: "Winter League 2026",
    description:
      "The main league. Play when you are both free, report the score, and the table updates itself.",
    discipline: tableFootball,
    playerKeys: PLAYERS.map((p) => p.key),
    status: "ongoing",
    startDaysAgo: 58,
    endDaysAgo: -22,
    matchCount: 74,
    recentCount: 5,
    viewerKey: "theo",
  });

  const autumnId = await seedChampionship({
    name: "Autumn League 2026",
    description: "Closed season. Final standings decided the Friday Night Cup seeding.",
    discipline: darts,
    playerKeys: PLAYERS.slice(0, 8).map((p) => p.key),
    status: "finished",
    startDaysAgo: 168,
    endDaysAgo: 92,
    matchCount: 44,
  });

  await seedRankedSeason(tableFootball);
  await seedBracket(darts, autumnId);
  await seedDoublesLeague(tableFootball);
  // Last, so its draws leave the ladder and bracket above exactly as they were.
  await enableVotes(leagueId, { fairPlayEnabled: true });
  await seedVotes(leagueId, { random, now: REAL_NOW, favourites: [id("camille")], hothead: id("jonas") });
  await seedKartSeason();

  console.log("Showcase seed complete.");
  process.exit(0);
}

main().catch((err) => {
  console.error("Showcase seed failed:", err);
  process.exit(1);
});
