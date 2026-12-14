import { z } from "zod";
import { vmsg } from "./validation-messages";

// ============================================
// Challenges (ranked only): a Bo1/Bo3/Bo5 series between two equal sides, with an
// MMR stake split by each side's odds and settled on the deciding match.
// ============================================

export const challengeFormatSchema = z.enum(["bo1", "bo3", "bo5"]).meta({ id: "ChallengeFormat" });
export type ChallengeFormat = z.infer<typeof challengeFormatSchema>;
export const CHALLENGE_FORMATS: readonly ChallengeFormat[] = ["bo1", "bo3", "bo5"];

/** Wins a side needs to decide the series. */
export const WINS_TO_DECIDE: Record<ChallengeFormat, number> = { bo1: 1, bo3: 2, bo5: 3 };

/**
 * Where a challenge series stands now, whatever order its matches were entered in, seen from one player:
 * what the MMR animation shows under a match that counts for a challenge.
 */
export const challengeSeriesSnapshotSchema = z
  .object({
    challengeId: z.string(),
    format: challengeFormatSchema,
    myWins: z.number().int(),
    opponentWins: z.number().int(),
    winsToDecide: z.number().int(),
  })
  .meta({ id: "ChallengeSeriesSnapshot" });
export type ChallengeSeriesSnapshot = z.infer<typeof challengeSeriesSnapshotSchema>;

/** Challenges accepted per player per calendar week (Monday 00:00, app timezone). */
export const CHALLENGE_WEEKLY_QUOTA = 1;

export const CHALLENGE_MESSAGE_MAX = 140;

/**
 * Stored status. Once `accepted`, whether the challenge is active, completed or expired
 * is derived from its matches and its deadline, never stored.
 */
export const challengeStoredStatusSchema = z.enum([
  "pending",
  "declined",
  "lapsed",
  "withdrawn",
  "auto_cancelled",
  "accepted",
  "admin_cancelled",
]);
export type ChallengeStoredStatus = z.infer<typeof challengeStoredStatusSchema>;

/** Status shown to clients: the stored one with `accepted` resolved. */
export const challengeStatusSchema = z
  .enum([
    "pending",
    "declined",
    "lapsed",
    "withdrawn",
    "auto_cancelled",
    "admin_cancelled",
    "active",
    "completed",
    "expired",
  ])
  .meta({ id: "ChallengeStatus" });
export type ChallengeStatus = z.infer<typeof challengeStatusSchema>;

export const challengeSideSchema = z.enum(["A", "B"]);
export type ChallengeSide = z.infer<typeof challengeSideSchema>;

export const challengeResponseSchema = z.enum(["pending", "accepted", "declined"]);
export type ChallengeResponse = z.infer<typeof challengeResponseSchema>;

// ============================================
// Season config
// ============================================

export const challengeStakeValueSchema = z.number().int().min(1).max(500);

/** Fields of `ranked_season_configs`, all optional: the column defaults fill the gaps. */
export const challengeConfigInputFields = {
  challengeEnabled: z.boolean().optional(),
  challengeFormats: z.array(challengeFormatSchema).min(1).optional(),
  challengeStakes: z.array(challengeStakeValueSchema).min(1).max(6).optional(),
  challengeDefaultStake: challengeStakeValueSchema.optional(),
  challengeResponseDelayHours: z.number().int().min(1).max(336).optional(),
  challengeDurationDays: z.number().int().min(1).max(90).optional(),
  challengeMaxActive: z.number().int().min(1).max(10).optional(),
  challengeShieldMinGain: z.number().int().min(0).max(100).optional(),
};

export interface ChallengeConfig {
  challengeEnabled: boolean;
  challengeFormats: ChallengeFormat[];
  challengeStakes: number[];
  challengeDefaultStake: number;
  challengeResponseDelayHours: number;
  challengeDurationDays: number;
  challengeMaxActive: number;
  challengeShieldMinGain: number;
}

export const challengeConfigOutputFields = {
  challengeEnabled: z.boolean(),
  challengeFormats: z.array(challengeFormatSchema),
  challengeStakes: z.array(z.number().int()),
  challengeDefaultStake: z.number().int(),
  challengeResponseDelayHours: z.number().int(),
  challengeDurationDays: z.number().int(),
  challengeMaxActive: z.number().int(),
  challengeShieldMinGain: z.number().int(),
};

/** The default stake must be one of the allowed stakes, when both are sent. */
export function defaultStakePredicate(v: { challengeStakes?: number[]; challengeDefaultStake?: number }): boolean {
  if (!v.challengeStakes || v.challengeDefaultStake === undefined) return true;
  return v.challengeStakes.includes(v.challengeDefaultStake);
}

export const defaultStakeError = {
  ...vmsg("validation.challengeDefaultStakeNotAllowed"),
  path: ["challengeDefaultStake"],
};

// ============================================
// API
// ============================================

export const createChallengeSchema = z
  .object({
    /** Who challenges; left out, the caller. Only a tournament admin may name someone else. */
    challengerId: z.uuid().nullish(),
    /** One opponent in 1v1, two in 2v2. */
    opponentIds: z.array(z.uuid()).min(1).max(2),
    /** The challenger's teammate, 2v2 only. */
    partnerId: z.uuid().nullish(),
    format: challengeFormatSchema,
    stake: challengeStakeValueSchema,
    message: z.string().trim().max(CHALLENGE_MESSAGE_MAX).nullish(),
  })
  .meta({ id: "CreateChallengeInput" });
export type CreateChallengeInput = z.infer<typeof createChallengeSchema>;

export const challengeEligibilityQuerySchema = z.object({
  /** Comma-separated player ids. Left out, only the challenger's own blockers are checked. */
  opponents: z
    .string()
    .regex(/^[0-9a-f-]{36}(,[0-9a-f-]{36}){0,1}$/i)
    .optional(),
  partner: z.uuid().optional(),
  /** Who would challenge; left out, the caller. Only a tournament admin may name someone else. */
  challenger: z.uuid().optional(),
});

export const challengeListQuerySchema = z.object({
  section: z.enum(["to_answer", "ongoing", "finished"]),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});
export type ChallengeListQuery = z.infer<typeof challengeListQuerySchema>;

/** Why a challenge cannot be sent or accepted (spec §3), one per broken rule. */
export const challengeBlockerSchema = z
  .enum([
    "disabled",
    "uneven_sides",
    "not_participant",
    "in_placement",
    "quota_used",
    "too_many_active",
    "duplicate",
    "pending_sent",
  ])
  .meta({ id: "ChallengeBlocker" });
export type ChallengeBlocker = z.infer<typeof challengeBlockerSchema>;

export const challengeTermsSchema = z
  .object({
    format: challengeFormatSchema,
    stake: z.number().int(),
    winProbabilityA: z.number(),
    stakeA: z.number().int(),
    stakeB: z.number().int(),
  })
  .meta({ id: "ChallengeTerms" });
export type ChallengeTermsView = z.infer<typeof challengeTermsSchema>;

export const challengeEligibilitySchema = z
  .object({
    blockers: z.array(z.object({ blocker: challengeBlockerSchema, playerIds: z.array(z.string()) })),
    /** Terms for every allowed format and stake, priced on current MMR. Empty without opponents. */
    terms: z.array(challengeTermsSchema),
    /** The season's preselected stake. */
    defaultStake: z.number().int(),
  })
  .meta({ id: "ChallengeEligibility" });
export type ChallengeEligibility = z.infer<typeof challengeEligibilitySchema>;

export const challengeParticipantSchema = z
  .object({
    id: z.string(),
    displayName: z.string(),
    shortName: z.string(),
    side: challengeSideSchema,
    response: challengeResponseSchema,
    respondedAt: z.date().nullable(),
    /** Set when an admin accepted on the player's behalf. */
    acceptedByAdmin: z.object({ id: z.string(), displayName: z.string() }).nullable(),
  })
  .meta({ id: "ChallengeParticipant" });
export type ChallengeParticipant = z.infer<typeof challengeParticipantSchema>;

export const clientChallengeSchema = z
  .object({
    id: z.string(),
    tournamentId: z.string(),
    challengerId: z.string(),
    format: challengeFormatSchema,
    stake: z.number().int(),
    shieldMinGain: z.number().int(),
    message: z.string().nullable(),
    status: challengeStatusSchema,
    createdAt: z.date(),
    respondBy: z.date(),
    acceptedAt: z.date().nullable(),
    deadline: z.date().nullable(),
    participants: z.array(challengeParticipantSchema),
    /** Frozen when the challenge was sent, from everyone's MMR then; never repriced. */
    stakeA: z.number().int(),
    stakeB: z.number().int(),
    winProbabilityA: z.number(),
    winsA: z.number().int(),
    winsB: z.number().int(),
    winnerSide: challengeSideSchema.nullable(),
    shieldTotal: z.number().int(),
    decidedAt: z.date().nullable(),
  })
  .meta({ id: "Challenge" });
export type ClientChallenge = z.infer<typeof clientChallengeSchema>;

export const challengeMatchSchema = z
  .object({
    id: z.string(),
    playedAt: z.date(),
    status: z.string(),
    winnerSide: challengeSideSchema.nullable(),
  })
  .meta({ id: "ChallengeMatch" });

export const challengeDetailSchema = clientChallengeSchema
  .extend({ matches: z.array(challengeMatchSchema), canManage: z.boolean() })
  .meta({ id: "ChallengeDetail" });
export type ChallengeDetail = z.infer<typeof challengeDetailSchema>;

export const paginatedChallengesSchema = z
  .object({ data: z.array(clientChallengeSchema), hasMore: z.boolean() })
  .meta({ id: "PaginatedChallenges" });
export type PaginatedChallenges = z.infer<typeof paginatedChallengesSchema>;

export const challengeSummarySchema = z
  .object({
    enabled: z.boolean(),
    /** Invitations awaiting my answer: the badge on the Matches tab. */
    toAnswerCount: z.number().int(),
    /** What stops me from sending a challenge right now, whoever the opponent. */
    blockers: z.array(challengeBlockerSchema),
    /** My counters against the season's limits; null when challenges are off. */
    quota: z
      .object({
        /** Challenges I sent that were accepted this week; those I accept are free. */
        weeklyUsed: z.number().int(),
        weeklyMax: z.number().int(),
        /** When the weekly quota comes back: next Monday 00:00 in the app timezone. */
        weeklyResetsAt: z.date(),
        /** Challenges in progress or agreed to and waiting for others, against the season's cap. */
        active: z.number().int(),
        maxActive: z.number().int(),
      })
      .nullable(),
  })
  .meta({ id: "ChallengeSummary" });
export type ChallengeSummary = z.infer<typeof challengeSummarySchema>;

const blockedPlayersSchema = z.array(z.object({ id: z.string(), blockers: z.array(challengeBlockerSchema).min(1) }));

export const challengeAvailabilitySchema = z
  .object({
    /** Every participant a new challenge cannot include right now, and why. */
    players: blockedPlayersSchema,
    /** Every participant who cannot send one right now, and why: they can still be challenged. */
    challengers: blockedPlayersSchema,
  })
  .meta({ id: "ChallengeAvailability" });
export type ChallengeAvailability = z.infer<typeof challengeAvailabilitySchema>;
