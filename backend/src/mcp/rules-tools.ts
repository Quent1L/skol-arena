import { z } from "zod";
import {
  createRuleSchema,
  MATCH_COUNT_FACT,
  MATCH_COUNT_OPERATORS,
  MAX_DIRECT_WRITES_PER_HOUR,
  MAX_MESSAGE_VARIANTS,
  MAX_PROPOSALS_PER_SUBMISSION,
  NON_DETERMINISTIC_FACTS,
  ruleProposalDraftSchema,
  simulateRuleSchema,
} from "@skol-arena/shared";
import { disciplineRepository } from "../repository/discipline.repository";
import { outcomeReasonRepository } from "../repository/outcome-reason.repository";
import { outcomeTypeRepository } from "../repository/outcome-type.repository";
import { messageRuleService } from "../services/message-rule.service";
import { ruleProposalService } from "../services/rule-proposal.service";
import { rulesService } from "../services/rules.service";
import { defineTool } from "./tool";

type StoredRule = Awaited<ReturnType<typeof rulesService.getById>>;

/** What a rule is made of. Its author is an account, so it stays out. */
const ruleView = (rule: StoredRule) => ({
  id: rule.id,
  updatedAt: rule.updatedAt.toISOString(),
  ...createRuleSchema.parse(rule),
});

const CATALOG_LIMITS = {
  maxVariantsPerMessage: MAX_MESSAGE_VARIANTS,
  maxProposalsPerSubmission: MAX_PROPOSALS_PER_SUBMISSION,
  maxDirectWritesPerHour: MAX_DIRECT_WRITES_PER_HOUR,
  factsForbiddenOnBadges: NON_DETERMINISTIC_FACTS,
};

const CATALOG_FORMAT = {
  conditions:
    "A tree of { all: [...] } and { any: [...] } around leaves { fact, operator, value }. In a message, " +
    "{{fact}} is replaced by the fact's value, and players by their name.",
  matchCount: {
    fact: MATCH_COUNT_FACT,
    operators: MATCH_COUNT_OPERATORS,
    value: "A whole number",
    params:
      '{ conditions: <a tree without another counter>, window?: "season" | "discipline" }. Counts the player\'s ' +
      'matches that meet the conditions. "discipline" counts over every season: discipline rules only, and for a ' +
      'badge only with recurrence "once".',
  },
  randomRoll:
    "A number from 0 to 99 drawn once per player and match, for messages only. lessThan 30 fires about 3 times " +
    "out of 10. Two rules meant to alternate take separate ranges: 0-29 and 30-59.",
  effectiveDate: "Never add a starting matchDate to a badge: the super admin chooses it when accepting.",
};

const getRuleCatalog = defineTool({
  name: "get_rule_catalog",
  title: "Rule catalog",
  description:
    "Everything a rule can be made of: facts with their type and allowed operators, limits, the format of " +
    "conditions, and the ids of disciplines and outcomes. Read it before writing a rule.",
  permission: "rules:read",
  input: z.object({}),
  run: async () => {
    const [disciplines, outcomeTypes, outcomeReasons] = await Promise.all([
      disciplineRepository.list(),
      outcomeTypeRepository.list(),
      outcomeReasonRepository.list(),
    ]);
    return {
      ...rulesService.getCatalog("match_submitted"),
      limits: CATALOG_LIMITS,
      format: CATALOG_FORMAT,
      disciplines: disciplines.map(({ id, name }) => ({ id, name })),
      outcomeTypes: outcomeTypes.map(({ id, name, disciplineId }) => ({ id, name, disciplineId })),
      outcomeReasons: outcomeReasons.map(({ id, name, outcomeTypeId }) => ({ id, name, outcomeTypeId })),
    };
  },
});

const listRules = defineTool({
  name: "list_rules",
  title: "Existing rules",
  description:
    "The rules in place with how often each one fired, to how many players, and for a message how often it was " +
    "seen. Keep updatedAt: changing a rule asks for it. Texts may hold first names an admin typed in.",
  permission: "rules:read",
  input: z.object({
    type: z.enum(["message", "badge"]).optional(),
    isActive: z.boolean().optional(),
    disciplineId: z.uuid().optional().describe("The rules that apply to this discipline, global ones included."),
  }),
  run: async ({ type, isActive, disciplineId }) => {
    const [rules, stats] = await Promise.all([rulesService.list({ type, isActive }), rulesService.listFiringStats()]);
    const byRule = new Map(stats.map((s) => [s.ruleId, s]));
    const applies = (rule: StoredRule) =>
      !disciplineId || rule.scope === "global" || rule.disciplineId === disciplineId;
    return {
      rules: rules.filter(applies).map((rule) => {
        const { fired = 0, distinctPlayers = 0, seen = 0, superseded = 0 } = byRule.get(rule.id) ?? {};
        return { ...ruleView(rule), firings: { fired, distinctPlayers, seen, superseded } };
      }),
    };
  },
});

const simulateRule = defineTool({
  name: "simulate_rule",
  title: "Simulate a rule",
  description:
    "Replays past ranked seasons and tells how many players a rule would have reached, writing nothing. With " +
    "ruleId, also what the rule as it stands gives (current). higherPriorityRules counts the messages that may " +
    "hide this one. Simulate before proposing or publishing anything, and adjust until the figures make sense.",
  permission: "rules:read",
  input: simulateRuleSchema,
  run: (input) => rulesService.simulateOverSeasons(input),
});

const submitProposals = defineTool({
  name: "submit_proposals",
  title: "Submit proposals",
  description:
    `Submits 1 to ${MAX_PROPOSALS_PER_SUBMISSION} rule changes for a super admin to accept in the app. The only way to ` +
    "create, change or disable a badge, and the way to change a message when create_message_rule is not available. " +
    "To change a rule give its ruleId, the updatedAt you read, and the complete new version. If one is wrong nothing " +
    "is stored and the errors say which to correct. For a rule about one player, prefer a message to a badge: " +
    "everybody sees the list of badges to win.",
  permission: "rules:propose",
  writes: true,
  input: z.object({ proposals: z.array(ruleProposalDraftSchema).min(1).max(MAX_PROPOSALS_PER_SUBMISSION) }),
  run: ({ proposals }, { userId }) => ruleProposalService.submit(proposals, userId, "mcp"),
});

const APPROVAL =
  "This reaches players from the next match on, without review. First simulate it, show the user every text in " +
  `full, and wait for their agreement. At most ${MAX_DIRECT_WRITES_PER_HOUR} writes an hour. `;

const createMessageRule = defineTool({
  name: "create_message_rule",
  title: "Publish a message",
  description:
    `Creates a message rule, active at once. ${APPROVAL}Aim for 15 to 20 variants so players do not read the same ` +
    "text twice, and give a message about a given player a higher priority than general ones.",
  permission: "messages:write",
  writes: true,
  input: z.object({ rule: createRuleSchema }),
  run: async ({ rule }, { userId }) => {
    const created = await messageRuleService.create(rule, userId);
    return { rule: ruleView(created.rule), simulation: created.simulation };
  },
});

const updateMessageRule = defineTool({
  name: "update_message_rule",
  title: "Change a message",
  description:
    `Replaces a message rule with a complete new version. ${APPROVAL}isActive false stops the message; true, or ` +
    "leaving it out, turns it on. Refused when the rule changed since it was read: read it again.",
  permission: "messages:write",
  writes: true,
  input: z.object({
    ruleId: z.uuid(),
    updatedAt: z.iso.datetime({ offset: true }).describe("The rule's updatedAt as it was read."),
    rule: createRuleSchema.describe("The complete rule, not a partial change."),
  }),
  run: async ({ ruleId, updatedAt, rule }, { userId }) => {
    const updated = await messageRuleService.update(ruleId, updatedAt, rule, userId);
    return { rule: ruleView(updated.rule), simulation: updated.simulation };
  },
});

export const RULES_TOOLS = [
  getRuleCatalog,
  listRules,
  simulateRule,
  submitProposals,
  createMessageRule,
  updateMessageRule,
];
