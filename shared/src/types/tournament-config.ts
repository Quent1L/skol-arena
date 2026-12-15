import { z } from "zod";
import { pairingFormatSchema, standingsPointsSourceSchema, type StandingsPointsSource } from "./enums";
import { MAX_SIDES_PER_MATCH } from "./match-ranking";

// ============================================
// Per-mode tournament configuration
// ============================================

/**
 * Knobs that used to live directly on `tournaments`, split off into two 1:1
 * satellites because each one only means something for a subset of the modes:
 *
 * - scoring (points per result) applies to every point-scored mode, so
 *   championship and bracket, but not ranked which runs on MMR
 * - the championship caps only constrain user-created matches, which is a
 *   championship-only flow
 *
 * A missing config means "this mode has no such setting"; readers fall back to
 * the defaults below rather than to inline literals.
 */

export const SCORING_DEFAULTS = {
  pointPerVictory: 3,
  pointPerDraw: 1,
  pointPerLoss: 0,
} as const;

/**
 * Where points come from by default: the win/draw/loss points above. The placement table
 * (`rankPoints`) only applies with the `rank` source and has no default.
 */
export const DEFAULT_POINTS_SOURCE: StandingsPointsSource = "match_result";

export const CHAMPIONSHIP_DEFAULTS = {
  maxMatchesPerPlayer: 10,
  maxTimesWithSamePartner: 2,
  maxTimesWithSameOpponent: 2,
  pairingFormat: "free",
  doubleRoundRobin: false,
  swissRounds: null,
  swissAutoAdvance: false,
} as const;

/** Accepted range of each championship cap, shared by the Zod bounds and the form inputs. */
export const CHAMPIONSHIP_LIMITS = {
  maxMatchesPerPlayer: { min: 1, max: 100 },
  maxTimesWithSamePartner: { min: 1, max: 10 },
  maxTimesWithSameOpponent: { min: 1, max: 10 },
  swissRounds: { min: 1, max: 30 },
} as const;

// ============================================
// Schemas
// ============================================

const points = () => z.number().int().min(0);

const cap = (limits: { min: number; max: number }) => z.number().int().min(limits.min).max(limits.max);

/** Points awarded per result. Serves as both the response and the input shape. */
export const tournamentScoringConfigSchema = z
  .object({
    pointPerVictory: points(),
    pointPerDraw: points(),
    pointPerLoss: points(),
    /** Where a side's points come from: result, placement table or raw score. */
    pointsSource: standingsPointsSourceSchema,
    /** Points per placement (index 0 = first), read with the `rank` source. */
    rankPoints: z.array(points()).min(1).max(MAX_SIDES_PER_MATCH).nullable(),
  })
  .meta({ id: "TournamentScoringConfig" });

export type TournamentScoringConfig = z.infer<typeof tournamentScoringConfigSchema>;

/**
 * Pairing of a championship: the caps enforced when a player creates a match
 * (`free` format only), or how the generated formats build their rounds.
 */
export const championshipConfigSchema = z
  .object({
    maxMatchesPerPlayer: cap(CHAMPIONSHIP_LIMITS.maxMatchesPerPlayer),
    maxTimesWithSamePartner: cap(CHAMPIONSHIP_LIMITS.maxTimesWithSamePartner),
    maxTimesWithSameOpponent: cap(CHAMPIONSHIP_LIMITS.maxTimesWithSameOpponent),
    pairingFormat: pairingFormatSchema,
    /** Round robin: every pair meets twice, sides swapped the second time. */
    doubleRoundRobin: z.boolean(),
    /** Swiss: number of rounds, `null` = ceil(log2 of the entries). */
    swissRounds: cap(CHAMPIONSHIP_LIMITS.swissRounds).nullable(),
    /** Swiss: the next round is drawn as soon as the current one is complete. */
    swissAutoAdvance: z.boolean(),
  })
  .meta({ id: "ChampionshipConfig" });

export type ChampionshipConfig = z.infer<typeof championshipConfigSchema>;

/**
 * Input variants: every field optional so a caller can send a partial config.
 * Defaults are applied by the service, not here — a `.default()` inside an
 * `.optional()` object never fires when the object itself is omitted.
 */
export const tournamentScoringConfigInputSchema = tournamentScoringConfigSchema.partial();

export const championshipConfigInputSchema = championshipConfigSchema.partial();

export type TournamentScoringConfigInput = z.infer<typeof tournamentScoringConfigInputSchema>;

export type ChampionshipConfigInput = z.infer<typeof championshipConfigInputSchema>;

// ============================================
// Resolution helpers
// ============================================

/** Scoring config of a tournament, falling back to the defaults when absent. */
export function resolveScoringConfig(config?: Partial<TournamentScoringConfig> | null): TournamentScoringConfig {
  return {
    pointPerVictory: config?.pointPerVictory ?? SCORING_DEFAULTS.pointPerVictory,
    pointPerDraw: config?.pointPerDraw ?? SCORING_DEFAULTS.pointPerDraw,
    pointPerLoss: config?.pointPerLoss ?? SCORING_DEFAULTS.pointPerLoss,
    pointsSource: config?.pointsSource ?? DEFAULT_POINTS_SOURCE,
    rankPoints: config?.rankPoints ?? null,
  };
}

/** Championship caps of a tournament, falling back to the defaults when absent. */
export function resolveChampionshipConfig(config?: Partial<ChampionshipConfig> | null): ChampionshipConfig {
  return {
    maxMatchesPerPlayer: config?.maxMatchesPerPlayer ?? CHAMPIONSHIP_DEFAULTS.maxMatchesPerPlayer,
    maxTimesWithSamePartner: config?.maxTimesWithSamePartner ?? CHAMPIONSHIP_DEFAULTS.maxTimesWithSamePartner,
    maxTimesWithSameOpponent: config?.maxTimesWithSameOpponent ?? CHAMPIONSHIP_DEFAULTS.maxTimesWithSameOpponent,
    pairingFormat: config?.pairingFormat ?? CHAMPIONSHIP_DEFAULTS.pairingFormat,
    doubleRoundRobin: config?.doubleRoundRobin ?? CHAMPIONSHIP_DEFAULTS.doubleRoundRobin,
    swissRounds: config?.swissRounds ?? CHAMPIONSHIP_DEFAULTS.swissRounds,
    swissAutoAdvance: config?.swissAutoAdvance ?? CHAMPIONSHIP_DEFAULTS.swissAutoAdvance,
  };
}

/** Whether the championship generates its matches instead of letting players create them. */
export function isGeneratedPairing(config?: Pick<ChampionshipConfig, "pairingFormat"> | null): boolean {
  // A config read before the format existed has no `pairingFormat`: it is a free one.
  return !!config?.pairingFormat && config.pairingFormat !== "free";
}

/**
 * A generated pairing pits fixed entries against each other: a static team, or a lone
 * player (flex with teams of one). A flex team recomposed every match has no fixed entry.
 */
export function pairingFitsTeamMode(teamMode?: string, maxTeamSize?: number): boolean {
  return teamMode === "static" || maxTeamSize === 1;
}
