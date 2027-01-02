import { z } from "zod";
import { createRuleSchema, ruleSchema, ruleSimulationSchema, type ClientRule } from "./rules-engine";

// ============================================
// Rule proposals — changes a super admin has to accept
// ============================================

/**
 * - `create`: a new rule
 * - `adjust`: when the rule applies changes (conditions, scope, recurrence)
 * - `rewrite`: only what it says or its priority changes
 * - `disable`: the rule stops, its badges are kept
 */
export const RULE_PROPOSAL_KINDS = ["create", "adjust", "rewrite", "disable"] as const;
export type RuleProposalKind = (typeof RULE_PROPOSAL_KINDS)[number];

export const RULE_PROPOSAL_STATUSES = ["pending", "accepted", "rejected"] as const;
export type RuleProposalStatus = (typeof RULE_PROPOSAL_STATUSES)[number];

export const MAX_PROPOSALS_PER_SUBMISSION = 10;

/** What a proposal asks for. Its kind is worked out by the server from the actual difference. */
export const ruleProposalDraftSchema = z
  .object({
    ruleId: z.uuid().optional().describe("The rule to change or disable. Leave out to create one."),
    ruleUpdatedAt: z.iso
      .datetime({ offset: true })
      .optional()
      .describe("The rule's updatedAt as it was read. Required with ruleId."),
    disable: z.boolean().default(false).describe("Deactivate the rule. Badges already won are kept."),
    rule: createRuleSchema.optional().describe("The complete rule, not a partial change. Leave out to disable."),
    reason: z.string().trim().min(1).max(2000).describe("Why, for the super admin who will decide."),
  })
  .refine((d) => (d.disable ? !!d.ruleId && !d.rule : !!d.rule), {
    path: ["rule"],
    message: "Give the complete rule, or disable an existing one",
  })
  .refine((d) => !d.ruleId || !!d.ruleUpdatedAt, {
    path: ["ruleUpdatedAt"],
    message: "Required with ruleId",
  });

export type RuleProposalDraft = z.infer<typeof ruleProposalDraftSchema>;

export const acceptProposalSchema = z
  .object({
    /** First match day the badge counts from (YYYY-MM-DD). */
    effectiveDate: z.iso.date().optional(),
    /** Award the badge to past seasons too, so without an effective date. */
    includePastSeasons: z.boolean().default(false),
  })
  .meta({ id: "AcceptProposal" });

export type AcceptProposalData = z.input<typeof acceptProposalSchema>;

/** `rule` replaces the proposed one; without it, the proposal is only checked against today's rule. */
export const updateProposalSchema = z.object({ rule: createRuleSchema.optional() });
export type UpdateProposalData = z.input<typeof updateProposalSchema>;

export const listProposalsQuerySchema = z.object({ status: z.enum(RULE_PROPOSAL_STATUSES).optional() });

export const ruleProposalSchema = z
  .object({
    id: z.string(),
    kind: z.enum(RULE_PROPOSAL_KINDS),
    status: z.enum(RULE_PROPOSAL_STATUSES),
    ruleId: z.string().nullable(),
    payload: createRuleSchema.nullable(),
    reason: z.string(),
    /** For `disable`, the impact the rule has today, as `next`. */
    simulation: ruleSimulationSchema,
    source: z.string(),
    /** The targeted rule as it stands now. Null for a creation, or once deleted. */
    currentRule: ruleSchema.nullable(),
    /** The targeted rule changed, or is gone, since it was read: it must be reviewed again. */
    stale: z.boolean(),
    /** Accepting starts a new badge rule, which needs an effective date. */
    startsBadge: z.boolean(),
    createdByName: z.string(),
    createdAt: z.iso.datetime(),
    reviewedByName: z.string().nullable(),
    reviewedAt: z.iso.datetime().nullable(),
  })
  .meta({ id: "RuleProposal" });

export const ruleProposalListSchema = z.object({ proposals: z.array(ruleProposalSchema) });

export type RuleProposal = z.infer<typeof ruleProposalSchema>;

export interface ClientRuleProposal extends Omit<RuleProposal, "createdAt" | "reviewedAt" | "currentRule"> {
  currentRule: ClientRule | null;
  createdAt: Date;
  reviewedAt: Date | null;
}
