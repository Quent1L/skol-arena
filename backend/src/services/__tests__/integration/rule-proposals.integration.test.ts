import { describe, it, expect, beforeAll, afterAll, afterEach } from "bun:test";
import { createTestDatabase, closeTestDatabase } from "../../../config/test-database";
import * as schema from "../../../db/schema";

// Initialize the test database BEFORE any imports that use `db`.
const testDb = await createTestDatabase();

import { eq } from "drizzle-orm";
import { badgeReconciliationService } from "../../badge-reconciliation.service";
import { ruleProposalService } from "../../rule-proposal.service";
import { rulesService } from "../../rules.service";
import { ErrorCode } from "../../../types/errors";
import { seedPlayer, seedRankedSeason } from "../helpers/ranked-season-test-helpers";
import type { CreateRuleData, RuleConditions, RuleProposalDraft } from "@skol-arena/shared";

const streak = (value: number): RuleConditions => ({
  all: [{ fact: "winStreak", operator: "greaterThanInclusive", value }],
});

const badge = (overrides: Partial<CreateRuleData> = {}): CreateRuleData => ({
  triggerEvent: "match_submitted",
  type: "badge",
  scope: "global",
  disciplineId: null,
  priority: 0,
  name: "On fire",
  description: null,
  conditions: streak(2),
  action: {
    type: "badge",
    icon: "fa fa-fire",
    label: "On fire",
    description: "Two in a row",
    recurrence: "per_season",
  },
  isActive: true,
  ...overrides,
});

const message = (overrides: Partial<CreateRuleData> = {}): CreateRuleData =>
  badge({ type: "message", name: "Hello", action: { type: "message", variants: ["Hello"] }, ...overrides });

describe("Rule proposals (integration)", () => {
  let admin: string;
  let reviewer: string;
  let alice: string;

  beforeAll(async () => {
    admin = await seedPlayer(testDb, "Admin", "super_admin");
    reviewer = await seedPlayer(testDb, "Reviewer", "super_admin");
    alice = await seedPlayer(testDb, "Alice");
    const bob = await seedPlayer(testDb, "Bob");
    const season = await seedRankedSeason(testDb, { createdBy: admin });
    for (let i = 0; i < 3; i++) await season.play(alice, bob);
  });

  afterEach(async () => {
    await testDb.delete(schema.ruleProposals);
    await testDb.delete(schema.rules);
  });

  afterAll(closeTestDatabase);

  const submit = async (draft: Partial<RuleProposalDraft>) => {
    const result = await ruleProposalService.submit([{ disable: false, reason: "Because", ...draft }], admin, "mcp");
    if (!result.ok) throw new Error(JSON.stringify(result.errors));
    return result.proposals[0];
  };

  const target = async (ruleId: string) => ({
    ruleId,
    ruleUpdatedAt: (await rulesService.getById(ruleId)).updatedAt.toISOString(),
  });

  const accept = (id: string, effectiveDate?: string) =>
    ruleProposalService.accept(id, reviewer, { effectiveDate, includePastSeasons: !effectiveDate });

  const holders = async (ruleId: string) =>
    (await testDb.select().from(schema.playerBadges).where(eq(schema.playerBadges.ruleId, ruleId))).length;

  it("keeps a proposal out of the rules until it is accepted, and an ignored one for good", async () => {
    const { id, simulation } = await submit({ rule: badge() });
    expect(simulation.next.seasons[0].players).toBe(1);
    expect(await testDb.$count(schema.rules)).toBe(0);

    const rejected = await ruleProposalService.reject(id, reviewer);
    expect(rejected).toMatchObject({ status: "rejected", reviewedByName: "Reviewer Fullname" });
    expect(await testDb.$count(schema.rules)).toBe(0);
    await expect(accept(id)).rejects.toMatchObject({ code: ErrorCode.PROPOSAL_ALREADY_REVIEWED });
  });

  it("takes no badge away when its conditions change", async () => {
    const old = await rulesService.create(badge(), admin);
    await badgeReconciliationService.reconcileRule(old.id, true);
    expect(await holders(old.id)).toBe(1);

    const proposal = await submit({ ...(await target(old.id)), rule: badge({ conditions: streak(9) }) });
    expect(proposal.kind).toBe("adjust");
    await accept(proposal.id, "2027-01-01");
    await badgeReconciliationService.reconcileAllActiveBadgeRules(true);

    const rules = await testDb.select().from(schema.rules);
    const next = rules.find((r) => r.id !== old.id)!;
    expect(rules.find((r) => r.id === old.id)?.isActive).toBe(false);
    expect(await holders(old.id)).toBe(1);
    expect(next).toMatchObject({ isActive: true });
    expect(next.conditions).toEqual({
      all: [{ fact: "matchDate", operator: "greaterThanInclusive", value: "2027-01-01" }, streak(9)],
    });
  });

  it("awards a new badge to past seasons only when asked to", async () => {
    const dated = await submit({ rule: badge({ name: "Dated" }) });
    await expect(ruleProposalService.accept(dated.id, reviewer, { includePastSeasons: false })).rejects.toMatchObject({
      code: ErrorCode.BADGE_EFFECTIVE_DATE_REQUIRED,
    });
    await accept(dated.id, "2027-01-01");
    await accept((await submit({ rule: badge({ name: "Retroactive" }) })).id);
    await badgeReconciliationService.reconcileAllActiveBadgeRules(true);

    const byName = new Map((await testDb.select().from(schema.rules)).map((r) => [r.name, r.id]));
    expect(await holders(byName.get("Dated")!)).toBe(0);
    expect(await holders(byName.get("Retroactive")!)).toBe(1);
  });

  it("edits a badge's text and a message in place", async () => {
    const stored = await rulesService.create(badge(), admin);
    const relabelled = badge({ action: { ...badge().action, label: "Blazing" } as CreateRuleData["action"] });
    const text = await submit({ ...(await target(stored.id)), rule: relabelled });
    expect(text.kind).toBe("rewrite");
    await accept(text.id);

    const hello = await rulesService.create(message(), admin);
    const harder = await submit({ ...(await target(hello.id)), rule: message({ conditions: streak(5) }) });
    expect(harder.kind).toBe("adjust");
    await accept(harder.id);

    expect(await testDb.$count(schema.rules)).toBe(2);
    expect((await rulesService.getById(stored.id)).action).toMatchObject({ label: "Blazing" });
    expect((await rulesService.getById(hello.id)).conditions).toEqual(streak(5));
  });

  it("deactivates a rule and keeps the badges it awarded", async () => {
    const stored = await rulesService.create(badge(), admin);
    await badgeReconciliationService.reconcileRule(stored.id, true);
    const { id } = await submit({ ...(await target(stored.id)), disable: true });
    await accept(id);
    expect((await rulesService.getById(stored.id)).isActive).toBe(false);
    expect(await holders(stored.id)).toBe(1);
  });

  it("refuses to apply over a rule changed in between, until the proposal is read again", async () => {
    const stored = await rulesService.create(message(), admin);
    const { id } = await submit({ ...(await target(stored.id)), rule: message({ priority: 5 }) });
    await Bun.sleep(5);
    await rulesService.update(stored.id, { name: "Edited by hand" });

    expect((await ruleProposalService.getById(id)).stale).toBe(true);
    await expect(accept(id)).rejects.toMatchObject({ code: ErrorCode.RULE_CHANGED });
    expect((await rulesService.getById(stored.id)).priority).toBe(0);
    expect((await ruleProposalService.getById(id)).status).toBe("pending");

    expect((await ruleProposalService.update(id)).stale).toBe(false);
    await accept(id);
    expect((await rulesService.getById(stored.id)).priority).toBe(5);
  });

  it("stores nothing when one draft of the batch is wrong, and says which and why", async () => {
    const wrong: RuleConditions = { all: [{ fact: "isWinner", operator: "greaterThan", value: 1 }] };
    const result = await ruleProposalService.submit(
      [
        { disable: false, reason: "ok", rule: badge() },
        { disable: false, reason: "wrong", rule: message({ conditions: wrong }) },
      ],
      admin,
      "mcp",
    );
    expect(result).toMatchObject({
      ok: false,
      errors: [
        {
          index: 1,
          code: ErrorCode.INVALID_OPERATOR_FOR_FACT,
          details: { fact: "isWinner", operator: "greaterThan" },
        },
      ],
    });
    expect(await testDb.$count(schema.ruleProposals)).toBe(0);
  });

  it("refuses to turn a message into a badge", async () => {
    const stored = await rulesService.create(message(), admin);
    const draft = { ...(await target(stored.id)), rule: badge(), reason: "x", disable: false };
    expect(await ruleProposalService.submit([draft], admin, "mcp")).toMatchObject({
      ok: false,
      errors: [{ code: ErrorCode.RULE_TYPE_CHANGE }],
    });
  });
});
