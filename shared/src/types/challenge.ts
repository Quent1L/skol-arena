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
