import { z } from "zod";
import { validate } from "../../api/validator";
import { describe, type DescribeOptions } from "../../api/describe";
import { createAppHono } from "../../types/hono";
import { requireAuth } from "../../middleware/auth";
import { requireSuperAdmin } from "../../middleware/require-role";
import { ruleProposalService } from "../../services/rule-proposal.service";
import {
  acceptProposalSchema,
  listProposalsQuerySchema,
  ruleProposalListSchema,
  ruleProposalSchema,
  updateProposalSchema,
} from "@skol-arena/shared";

const adminRuleProposals = createAppHono();

adminRuleProposals.use("*", requireAuth, requireSuperAdmin);

/** Every route in this file sits behind requireAuth + requireSuperAdmin. */
const adminRoute = (options: Omit<DescribeOptions, "tags" | "auth" | "role">) =>
  describe({ ...options, tags: ["Admin — rule proposals"], auth: true, role: true });

const proposalParam = validate("param", z.object({ id: z.uuid() }));
const one = { description: "The proposal", schema: ruleProposalSchema };

adminRuleProposals.get(
  "/",
  adminRoute({
    summary: "List rule proposals",
    success: { description: "Proposals, latest first", schema: ruleProposalListSchema },
  }),
  validate("query", listProposalsQuerySchema),
  async (c) => c.json({ proposals: await ruleProposalService.list(c.req.valid("query").status) }),
);

adminRuleProposals.get(
  "/pending-count",
  adminRoute({
    summary: "Count the proposals waiting for a decision",
    success: { description: "Number of pending proposals", schema: z.object({ count: z.number().int() }) },
  }),
  async (c) => c.json({ count: await ruleProposalService.countPending() }),
);

adminRuleProposals.get(
  "/:id",
  adminRoute({ summary: "Get a rule proposal", notFound: true, success: one }),
  proposalParam,
  async (c) => c.json(await ruleProposalService.getById(c.req.valid("param").id)),
);

adminRuleProposals.put(
  "/:id",
  adminRoute({
    summary: "Edit a pending proposal",
    description:
      "Replaces the proposed rule, or with an empty body only checks the proposal against the rule as " +
      "it stands today. Its impact is simulated again.",
    notFound: true,
    conflict: true,
    success: one,
  }),
  proposalParam,
  validate("json", updateProposalSchema),
  async (c) => c.json(await ruleProposalService.update(c.req.valid("param").id, c.req.valid("json").rule)),
);

adminRuleProposals.post(
  "/:id/accept",
  adminRoute({
    summary: "Accept a proposal",
    description:
      "Applies the change. Refused when the rule changed since the proposal was written. A badge whose " +
      "conditions change is replaced by a new rule, so nobody loses the one they won.",
    notFound: true,
    conflict: true,
    success: one,
  }),
  proposalParam,
  validate("json", acceptProposalSchema),
  async (c) =>
    c.json(await ruleProposalService.accept(c.req.valid("param").id, c.get("appUserId"), c.req.valid("json"))),
);

adminRuleProposals.post(
  "/:id/reject",
  adminRoute({ summary: "Ignore a proposal", notFound: true, conflict: true, success: one }),
  proposalParam,
  async (c) => c.json(await ruleProposalService.reject(c.req.valid("param").id, c.get("appUserId"))),
);

export default adminRuleProposals;
