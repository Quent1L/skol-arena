import { z } from "zod";
import { vmsg } from "./validation-messages";
import {
  type TournamentMode,
  type TeamMode,
  type TournamentStatus,
  type ValidationMode,
  tournamentModeSchema,
  teamModeSchema,
  tournamentStatusSchema,
  validationModeSchema,
  standingsPointsSourceSchema,
  type StandingsPointsSource,
  pairingFormatSchema,
  type PairingFormat,
} from "./enums";
import {
  baseSeasonFormSchema,
  baseSeasonUpdateFormSchema,
  dateRangePredicate,
  dateRangeError,
  teamSizePredicate,
  teamSizeError,
  scoreRangePredicate,
  scoreRangeError,
  maxSidesPerMatchSchema,
} from "./season-form";
import {
  CHAMPIONSHIP_LIMITS,
  championshipConfigInputSchema,
  championshipConfigSchema,
  tournamentScoringConfigInputSchema,
  tournamentScoringConfigSchema,
  type ChampionshipConfigInput,
  type TournamentScoringConfigInput,
  pairingFitsTeamMode,
} from "./tournament-config";
import { voteConfigInputSchema, voteConfigSchema, type VoteConfigInput } from "./votes";

// ============================================
// Types and interfaces for tournaments
// ============================================

export const baseTournamentSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    description: z.string().optional(),
    mode: tournamentModeSchema,
    teamMode: teamModeSchema,
    minTeamSize: z.number().int(),
    maxTeamSize: z.number().int(),
    /** Most sides a single match may oppose (2 = classic duel). */
    maxSidesPerMatch: z.number().int(),
    /** Present on every point-scored mode (championship, bracket), null on ranked. */
    scoringConfig: tournamentScoringConfigSchema.nullish(),
    /** Championship-only pairing caps, null on every other mode. */
    championshipConfig: championshipConfigSchema.nullish(),
    /** Fair-play / MVP vote settings, defaults resolved — every mode. */
    voteConfig: voteConfigSchema.nullish(),
    allowDraw: z.boolean(),
    scoreEnabled: z.boolean(),
    startDate: z.iso.datetime(),
    endDate: z.iso.datetime(),
    status: tournamentStatusSchema,
    disciplineId: z.string().optional(),
    discipline: z.object({ id: z.string(), name: z.string() }).optional(),
    rulesId: z.string().nullish(),
    rules: z.object({ id: z.string(), title: z.string() }).nullish(),
    minScore: z.number().int().nullish(),
    maxScore: z.number().int().nullish(),
    validationMode: validationModeSchema,
    validationTimerHours: z.number().int().nullish(),
    organizationId: z.string().nullish(),
    createdBy: z.string(),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
    /** Whether the caller may administer it; answered when a tournament is read or updated. */
    canManage: z.boolean().optional(),
  })
  .meta({ id: "Tournament" });

export type BaseTournament = z.infer<typeof baseTournamentSchema>;

export interface CreateTournamentInput {
  name: string;
  description?: string;
  mode: TournamentMode;
  teamMode: TeamMode;
  minTeamSize: number;
  maxTeamSize: number;
  maxSidesPerMatch?: number;
  scoringConfig?: TournamentScoringConfigInput;
  championshipConfig?: ChampionshipConfigInput;
  voteConfig?: VoteConfigInput;
  allowDraw?: boolean;
  scoreEnabled?: boolean;
  startDate: string; // ISO date string
  endDate: string; // ISO date string
  disciplineId?: string;
  minScore?: number | null;
  maxScore?: number | null;
  validationMode?: ValidationMode;
  validationTimerHours?: number | null;
  organizationId?: string | null;
  rulesId?: string | null;
  createdBy: string; // uuid
}

export interface UpdateTournamentInput {
  name?: string;
  description?: string;
  mode?: TournamentMode;
  teamMode?: TeamMode;
  minTeamSize?: number;
  maxTeamSize?: number;
  scoringConfig?: TournamentScoringConfigInput;
  championshipConfig?: ChampionshipConfigInput;
  voteConfig?: VoteConfigInput;
  allowDraw?: boolean;
  scoreEnabled?: boolean;
  startDate?: string;
  endDate?: string;
  status?: TournamentStatus;
  disciplineId?: string;
  rulesId?: string | null;
  organizationId?: string | null;
  minScore?: number | null;
  maxScore?: number | null;
  validationMode?: ValidationMode;
  validationTimerHours?: number | null;
}

/** Someone who administers one tournament: its owner, or a co-admin the owner added. */
export const tournamentAdminSchema = z
  .object({
    userId: z.string(),
    displayName: z.string(),
    shortName: z.string(),
    role: z.enum(["owner", "co_admin"]),
  })
  .meta({ id: "TournamentAdmin" });

export type TournamentAdmin = z.infer<typeof tournamentAdminSchema>;

export const addTournamentAdminSchema = z.object({ userId: z.uuid() });

export interface ChangeTournamentStatusInput {
  status: TournamentStatus;
}

export interface ListTournamentsQuery {
  status?: TournamentStatus;
  mode?: TournamentMode;
  createdBy?: string;
}

export const tournamentWithStatsSchema = baseTournamentSchema
  .extend({
    participants_count: z.number().int(),
    matches_played: z.number().int(),
    matches_total: z.number().int(),
  })
  .meta({ id: "TournamentWithStats" });

export type TournamentWithStats = z.infer<typeof tournamentWithStatsSchema>;

export const tournamentWithStatsListSchema = z.array(tournamentWithStatsSchema);

// ============================================
// Zod schemas for validation
// ============================================

/**
 * The championship knobs stay flat in the *form* schemas: the form is a UI model
 * bound field by field to vee-validate. They are folded into the nested
 * `scoringConfig` / `championshipConfig` objects on submit.
 */
const optionalCap = (limits: { min: number; max: number }) =>
  z.number().int().min(limits.min).max(limits.max).optional();

const optionalPoints = () => z.number().int().min(0).optional();

const flatChampionshipFormFields = {
  maxMatchesPerPlayer: optionalCap(CHAMPIONSHIP_LIMITS.maxMatchesPerPlayer),
  maxTimesWithSamePartner: optionalCap(CHAMPIONSHIP_LIMITS.maxTimesWithSamePartner),
  maxTimesWithSameOpponent: optionalCap(CHAMPIONSHIP_LIMITS.maxTimesWithSameOpponent),
  pointPerVictory: optionalPoints(),
  pointPerDraw: optionalPoints(),
  pointPerLoss: optionalPoints(),
  pointsSource: standingsPointsSourceSchema.optional(),
  rankPoints: z.array(z.number().int().min(0)).nullable().optional(),
  pairingFormat: pairingFormatSchema.optional(),
  doubleRoundRobin: z.boolean().optional(),
  swissRounds: optionalCap(CHAMPIONSHIP_LIMITS.swissRounds).nullable(),
  swissAutoAdvance: z.boolean().optional(),
};

/** A generated pairing needs fixed entries: see `pairingFitsTeamMode`. */
const pairingTeamModePredicate = (data: {
  mode?: string;
  teamMode?: string;
  maxTeamSize?: number;
  pairingFormat?: PairingFormat;
  championshipConfig?: ChampionshipConfigInput;
}): boolean => {
  const format = data.pairingFormat ?? data.championshipConfig?.pairingFormat ?? "free";
  if (data.mode !== "championship" || format === "free" || !data.teamMode) return true;
  return pairingFitsTeamMode(data.teamMode, data.maxTeamSize);
};

const pairingTeamModeError = {
  ...vmsg("validation.pairingFormatNeedsFixedEntries"),
  path: ["pairingFormat"],
};

// Base schema without cross-field validations for forms
// Extends baseSeasonFormSchema (fields shared with ranked seasons) by adding
// fields specific to tournaments.
export const baseTournamentFormSchema = baseSeasonFormSchema.extend({
  mode: tournamentModeSchema,
  teamMode: teamModeSchema,
  ...flatChampionshipFormFields,
  validationMode: validationModeSchema.optional(),
  validationTimerHours: z.number().int().min(1).max(168).nullable().optional(),
});

// Schema for updates without cross-field validations
export const baseTournamentUpdateFormSchema = baseSeasonUpdateFormSchema.extend({
  mode: tournamentModeSchema.optional(),
  teamMode: teamModeSchema.optional(),
  ...flatChampionshipFormFields,
  status: tournamentStatusSchema.optional(),
  validationMode: validationModeSchema.optional(),
  validationTimerHours: z.number().int().min(1).max(168).nullable().optional(),
});

// Schema for tournament creation (used by the frontend with Date objects)
export const createTournamentFormSchema = baseTournamentFormSchema
  .refine(pairingTeamModePredicate, pairingTeamModeError)
  .refine(dateRangePredicate, dateRangeError)
  .refine(teamSizePredicate, teamSizeError)
  .refine(scoreRangePredicate, scoreRangeError);

// Base schema for tournament data
const baseTournamentDataSchema = z.object({
  name: z
    .string(vmsg("validation.nameRequired"))
    .min(3, vmsg("validation.nameMin3"))
    .max(100, vmsg("validation.nameMax100")),
  description: z.string().optional(),
  mode: tournamentModeSchema,
  teamMode: teamModeSchema,
  minTeamSize: z.number(vmsg("validation.minTeamSizeRequired")).int().min(1, vmsg("validation.teamSizeMin1")),
  maxTeamSize: z.number(vmsg("validation.maxTeamSizeRequired")).int().min(1, vmsg("validation.teamSizeMin1")),
  maxSidesPerMatch: maxSidesPerMatchSchema.optional(),
  scoringConfig: tournamentScoringConfigInputSchema.optional(),
  championshipConfig: championshipConfigInputSchema.optional(),
  voteConfig: voteConfigInputSchema.optional(),
  allowDraw: z.boolean().default(true).optional(),
  scoreEnabled: z.boolean().default(true).optional(),
  startDate: z.iso.datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
  endDate: z.iso.datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
  disciplineId: z.uuid(vmsg("validation.invalidDisciplineId")).optional(),
  minScore: z.number().int().min(0).nullable().optional(),
  maxScore: z.number().int().min(0).nullable().optional(),
  organizationId: z.uuid().optional().nullable(),
  rulesId: z.uuid().nullable().optional(),
  validationMode: validationModeSchema.default("strict").optional(),
  validationTimerHours: z.number().int().min(1).max(168).nullable().optional(),
});

// Schema for the API (input data validation - WITHOUT createdBy)
export const createTournamentRequestSchema = baseTournamentDataSchema
  .refine(pairingTeamModePredicate, pairingTeamModeError)
  .refine(dateRangePredicate, dateRangeError)
  .refine(teamSizePredicate, teamSizeError);

// Schema for the full API (WITH createdBy - types only)
export const createTournamentSchema = baseTournamentDataSchema
  .extend({
    createdBy: z.uuid(),
  })
  .refine(dateRangePredicate, dateRangeError)
  .refine(teamSizePredicate, teamSizeError);

// Schema for updates (frontend with Date objects)
export const updateTournamentFormSchema = baseTournamentUpdateFormSchema
  .refine(pairingTeamModePredicate, pairingTeamModeError)
  .refine(dateRangePredicate, dateRangeError)
  .refine(teamSizePredicate, teamSizeError)
  .refine(scoreRangePredicate, scoreRangeError);

// Schema for updates (API with ISO strings)
export const updateTournamentSchema = z
  .object({
    name: z.string().min(3, vmsg("validation.nameMin3")).max(100, vmsg("validation.nameMax100")).optional(),
    description: z.string().optional(),
    mode: tournamentModeSchema.optional(),
    teamMode: teamModeSchema.optional(),
    minTeamSize: z.number().int().min(1, vmsg("validation.teamSizeMin1")).optional(),
    maxTeamSize: z.number().int().min(1, vmsg("validation.teamSizeMin1")).optional(),
    maxSidesPerMatch: maxSidesPerMatchSchema.optional(),
    scoringConfig: tournamentScoringConfigInputSchema.optional(),
    championshipConfig: championshipConfigInputSchema.optional(),
    voteConfig: voteConfigInputSchema.optional(),
    allowDraw: z.boolean().optional(),
    scoreEnabled: z.boolean().optional(),
    startDate: z.iso
      .datetime()
      .or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/))
      .optional(),
    endDate: z.iso
      .datetime()
      .or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/))
      .optional(),
    status: tournamentStatusSchema.optional(),
    rulesId: z.uuid().nullable().optional(),
    minScore: z.number().int().min(0).nullable().optional(),
    maxScore: z.number().int().min(0).nullable().optional(),
    organizationId: z.uuid().optional().nullable(),
    validationMode: validationModeSchema.optional(),
    validationTimerHours: z.number().int().min(1).max(168).nullable().optional(),
  })
  .refine(dateRangePredicate, dateRangeError)
  .refine(teamSizePredicate, teamSizeError)
  .refine(scoreRangePredicate, scoreRangeError);

export const changeTournamentStatusSchema = z.object({
  status: tournamentStatusSchema,
});

export const listTournamentsQuerySchema = z.object({
  status: tournamentStatusSchema.optional(),
  mode: tournamentModeSchema.optional(),
  createdBy: z.uuid().optional(),
});

// ============================================
// Types inferred from schemas
// ============================================

// Types for forms (frontend)
export type BaseTournamentFormData = z.infer<typeof baseTournamentFormSchema>;
export type BaseTournamentUpdateFormData = z.infer<typeof baseTournamentUpdateFormSchema>;
export type CreateTournamentFormData = z.infer<typeof createTournamentFormSchema>;
export type UpdateTournamentFormData = z.infer<typeof updateTournamentFormSchema>;

// Types for the API (backend)
export type CreateTournamentRequestData = z.infer<typeof createTournamentRequestSchema>;
export type CreateTournamentApiData = z.infer<typeof createTournamentSchema>;
export type UpdateTournamentApiData = z.infer<typeof updateTournamentSchema>;

// ============================================
// Conversion utilities
// ============================================

function toLocalDateStr(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/**
 * Converts form data (with Date objects) into an API payload (with ISO strings)
 */
export function formDataToApiPayload<T extends { startDate?: Date; endDate?: Date }>(
  formData: T,
): Omit<T, "startDate" | "endDate"> & {
  startDate?: string;
  endDate?: string;
} {
  const { startDate, endDate, ...rest } = formData;
  return {
    ...rest,
    ...(startDate && { startDate: toLocalDateStr(startDate) }),
    ...(endDate && { endDate: toLocalDateStr(endDate) }),
  };
}

/** The championship knobs as the form holds them, before nesting. */
export interface FlatTournamentConfigFields {
  maxMatchesPerPlayer?: number;
  maxTimesWithSamePartner?: number;
  maxTimesWithSameOpponent?: number;
  pointPerVictory?: number;
  pointPerDraw?: number;
  pointPerLoss?: number;
  pointsSource?: StandingsPointsSource;
  rankPoints?: number[] | null;
  pairingFormat?: PairingFormat;
  doubleRoundRobin?: boolean;
  swissRounds?: number | null;
  swissAutoAdvance?: boolean;
}

function compact<T extends object>(values: T): Partial<T> | undefined {
  const entries = Object.entries(values).filter(([, value]) => value !== undefined && value !== null);
  return entries.length > 0 ? (Object.fromEntries(entries) as Partial<T>) : undefined;
}

/**
 * Folds the flat form fields into the nested `scoringConfig` /
 * `championshipConfig` objects the API expects. A config whose fields were all
 * left empty is omitted entirely, so the backend applies its defaults instead of
 * receiving an empty object.
 */
export function nestTournamentConfigs<T extends FlatTournamentConfigFields>(
  payload: T,
): Omit<T, keyof FlatTournamentConfigFields> & {
  scoringConfig?: TournamentScoringConfigInput;
  championshipConfig?: ChampionshipConfigInput;
} {
  const {
    maxMatchesPerPlayer,
    maxTimesWithSamePartner,
    maxTimesWithSameOpponent,
    pointPerVictory,
    pointPerDraw,
    pointPerLoss,
    pointsSource,
    rankPoints,
    pairingFormat,
    doubleRoundRobin,
    swissRounds,
    swissAutoAdvance,
    ...rest
  } = payload;

  const scoringConfig = compact({
    pointPerVictory,
    pointPerDraw,
    pointPerLoss,
    pointsSource,
    rankPoints,
  });
  const championshipConfig: ChampionshipConfigInput | undefined = compact({
    maxMatchesPerPlayer,
    maxTimesWithSamePartner,
    maxTimesWithSameOpponent,
    pairingFormat,
    doubleRoundRobin,
    swissAutoAdvance,
  });
  // An emptied round count means "automatic": send the null, compact would drop it.
  if (championshipConfig && pairingFormat === "swiss") championshipConfig.swissRounds = swissRounds ?? null;

  return {
    ...rest,
    ...(scoringConfig && { scoringConfig }),
    ...(championshipConfig && { championshipConfig }),
  };
}

/**
 * Converts API data (with ISO strings) into form data (with Date objects)
 */
export function apiDataToFormData<T extends { startDate?: string; endDate?: string }>(
  apiData: T,
): Omit<T, "startDate" | "endDate"> & {
  startDate?: Date;
  endDate?: Date;
} {
  const { startDate, endDate, ...rest } = apiData;
  return {
    ...rest,
    ...(startDate && { startDate: new Date(startDate) }),
    ...(endDate && { endDate: new Date(endDate) }),
  };
}

// ============================================
// Types for the frontend (with Date dates instead of string)
// ============================================

/**
 * Type for BaseTournament on the frontend side - string dates are automatically
 * converted to Date objects by the xior interceptor
 */
export interface ClientBaseTournament extends Omit<
  BaseTournament,
  "startDate" | "endDate" | "createdAt" | "updatedAt"
> {
  startDate: Date;
  endDate: Date;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Lightweight type for tournament lists (listing API response)
 */
export interface TournamentSummary {
  id: string;
  name: string;
  mode: TournamentMode;
  teamMode: TeamMode;
  status: TournamentStatus;
  startDate: string;
  endDate: string;
  disciplineId: string | null;
  discipline?: { id: string; name: string; icon?: string | null } | null;
  /** Active registrations for a tournament, ranked players for a season */
  participantCount: number;
  /** Whether the requesting user takes part in this event (false when unauthenticated) */
  isParticipant: boolean;
  createdBy?: string;
  /** Whether the requesting user may administer it; absent on ranked seasons */
  canManage?: boolean;
}

export interface ClientTournamentSummary extends Omit<TournamentSummary, "startDate" | "endDate"> {
  startDate: Date;
  endDate: Date;
}

/**
 * Type for TournamentWithStats on the frontend side
 */
export interface ClientTournamentWithStats extends Omit<
  TournamentWithStats,
  "startDate" | "endDate" | "createdAt" | "updatedAt"
> {
  startDate: Date;
  endDate: Date;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Type for CreateTournamentRequestData on the frontend side
 * Dates can be Date objects (will be serialized to strings by JSON.stringify)
 */
export interface ClientCreateTournamentRequest extends Omit<CreateTournamentRequestData, "startDate" | "endDate"> {
  startDate: Date | string;
  endDate: Date | string;
}

/**
 * Type for UpdateTournamentApiData on the frontend side
 * Dates can be Date objects (will be serialized to strings by JSON.stringify)
 */
export interface ClientUpdateTournamentRequest extends Omit<UpdateTournamentApiData, "startDate" | "endDate"> {
  startDate?: Date | string;
  endDate?: Date | string;
}
