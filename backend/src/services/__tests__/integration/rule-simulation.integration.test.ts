import { describe, it, expect, beforeAll, afterAll } from "bun:test";
import { createTestDatabase, closeTestDatabase } from "../../../config/test-database";
import * as schema from "../../../db/schema";

// Initialize the test database BEFORE any imports that use `db`.
const testDb = await createTestDatabase();

import { and, eq } from "drizzle-orm";
import { badgeReconciliationService } from "../../badge-reconciliation.service";
import { rulesEvaluationService } from "../../rules-evaluation.service";
import { rulesService } from "../../rules.service";
import { seasonStatsService } from "../../season-stats.service";
import { seedPlayer, seedRankedSeason } from "../helpers/ranked-season-test-helpers";
import { withEffectiveDate, type BadgeRecurrence, type CreateRuleData, type RuleConditions } from "@skol-arena/shared";

const WINS_TWO_IN_A_ROW: RuleConditions = {
  all: [{ fact: "winStreak", operator: "greaterThanInclusive", value: 2 }],
};

const countWins = (value: number, window: "season" | "discipline"): RuleConditions => ({
  all: [
    {
      fact: "matchCount",
      operator: "greaterThanInclusive",
      value,
      params: { window, conditions: { all: [{ fact: "isWinner", operator: "equal", value: true }] } },
    },
  ],
});

describe("Rule simulation (integration)", () => {
  let admin: string;
  let alice: string;
  let bob: string;
  let carl: string;
  let disciplineId: string;
  let seasonIds: string[];

  const badge = (conditions: RuleConditions, recurrence: BadgeRecurrence = "per_season"): CreateRuleData => ({
    triggerEvent: "match_submitted",
    type: "badge",
    scope: "discipline",
    disciplineId,
    priority: 0,
    name: "Simulated badge",
    conditions,
    action: { type: "badge", icon: "fa fa-fire", label: "Badge", description: "Badge", recurrence },
    isActive: true,
  });

  const message = (conditions: RuleConditions, variants = ["Hello"]): CreateRuleData => ({
    ...badge(conditions),
    type: "message",
    name: "Simulated message",
    action: { type: "message", variants },
  });

  /** Winners per season once the reconciliation really ran. */
  async function reconciledWinners(data: CreateRuleData): Promise<Record<string, number>> {
    const rule = await rulesService.create(data, admin);
    await badgeReconciliationService.reconcileRule(rule.id, true);
    const awards = await testDb.select().from(schema.playerBadges).where(eq(schema.playerBadges.ruleId, rule.id));
    await testDb.delete(schema.rules).where(eq(schema.rules.id, rule.id));
    return Object.fromEntries(seasonIds.map((id) => [id, awards.filter((a) => a.seasonId === id).length]));
  }

  async function simulatedPlayers(rule: CreateRuleData): Promise<Record<string, number>> {
    const { next } = await rulesService.simulateOverSeasons({ rule, seasonIds });
    return Object.fromEntries(next.seasons.map((s) => [s.seasonId, s.players]));
  }

  const countRows = () =>
    Promise.all([
      testDb.$count(schema.rules),
      testDb.$count(schema.playerBadges),
      testDb.$count(schema.ruleFirings),
      testDb.$count(schema.notifications),
    ]);

  beforeAll(async () => {
    admin = await seedPlayer(testDb, "Admin", "super_admin");
    alice = await seedPlayer(testDb, "Alice");
    bob = await seedPlayer(testDb, "Bob");
    carl = await seedPlayer(testDb, "Carl");
    const [discipline] = await testDb.insert(schema.disciplines).values({ name: "Baby-foot" }).returning();
    disciplineId = discipline.id;

    const first = await seedRankedSeason(testDb, { createdBy: admin, disciplineId, startDate: "2026-01-01" });
    await first.play(alice, bob);
    await first.play(alice, carl);
    await first.play(bob, carl);
    const second = await seedRankedSeason(testDb, { createdBy: admin, disciplineId, startDate: "2026-03-01" });
    await second.play(alice, bob);
    await second.play(alice, bob);
    await second.play(bob, alice);
    await second.play(bob, carl);
    seasonIds = [first.id, second.id];
  });

  afterAll(closeTestDatabase);

  it.each([
    ["a seasonal badge", () => badge(WINS_TWO_IN_A_ROW), [1, 2]],
    ["a lifetime badge", () => badge(WINS_TWO_IN_A_ROW, "once"), null],
    ["a season counter", () => badge(countWins(2, "season")), [1, 2]],
    ["a discipline counter", () => badge(countWins(3, "discipline"), "once"), [0, 2]],
  ] as const)("names the same winners as the reconciliation for %s", async (_label, rule, expected) => {
    const simulated = await simulatedPlayers(rule());
    expect(simulated).toEqual(await reconciledWinners(rule()));
    if (expected) expect(seasonIds.map((id) => simulated[id])).toEqual([...expected]);
  });

  it("writes nothing", async () => {
    const before = await countRows();
    await rulesService.simulateOverSeasons({ rule: badge(WINS_TWO_IN_A_ROW) });
    await rulesService.simulateOverSeasons({ rule: message(WINS_TWO_IN_A_ROW) });
    expect(await countRows()).toEqual(before);
  });

  it("ignores the effective date, which would match nothing in the past", async () => {
    const dated = badge(withEffectiveDate(WINS_TWO_IN_A_ROW, "2027-01-01"));
    expect(await simulatedPlayers(dated)).toEqual(await simulatedPlayers(badge(WINS_TWO_IN_A_ROW)));
  });

  it("counts the matches and players a message would reach, and flags a small sample", async () => {
    const { next } = await rulesService.simulateOverSeasons({
      rule: message({ all: [{ fact: "isWinner", operator: "equal", value: true }] }),
      seasonIds: [seasonIds[0]],
    });
    expect(next.seasons).toEqual([
      expect.objectContaining({ activePlayers: 3, totalMatches: 3, players: 2, matches: 3, smallSample: true }),
    ]);
  });

  it("averages the hundred random draws instead of drawing once", async () => {
    const { next } = await rulesService.simulateOverSeasons({
      rule: message({
        all: [
          { fact: "isWinner", operator: "equal", value: true },
          { fact: "randomRoll", operator: "lessThan", value: 30 },
        ],
      }),
      seasonIds: [seasonIds[0]],
    });
    expect(next.averaged).toBe(true);
    expect(next.seasons[0]).toMatchObject({ players: 0.6, matches: 0.9 });
  });

  it("returns the stored rule's impact next to the new one, and counts higher rules", async () => {
    const stored = await rulesService.create(message(WINS_TWO_IN_A_ROW), admin);
    const rival = await rulesService.create({ ...message(WINS_TWO_IN_A_ROW), priority: 10 }, admin);
    const result = await rulesService.simulateOverSeasons({
      rule: message({ all: [{ fact: "winStreak", operator: "greaterThanInclusive", value: 9 }] }),
      ruleId: stored.id,
      seasonIds: [seasonIds[1]],
    });
    expect(result.current?.seasons[0].players).toBe(2);
    expect(result.next.seasons[0].players).toBe(0);
    expect(result.next.higherPriorityRules).toBe(1);
    for (const { id } of [stored, rival]) await testDb.delete(schema.rules).where(eq(schema.rules.id, id));
  });

  it("aggregates a season, rebuilding the facts that were never stored", async () => {
    await testDb.delete(schema.matchPlayerFacts);
    const [stats] = await seasonStatsService.getSeasonStats([seasonIds[1]]);
    expect(stats).toMatchObject({ players: 3, matches: 4, smallSample: true });
    expect(stats.longestWinStreak).toMatchObject({ min: 0, max: 2 });
    expect(stats.matchesPerPlayer).toEqual({ min: 1, p50: 3, p75: 4, p90: 4, max: 4 });
    expect(stats.scoreGap.p50).toBe(4);
  });

  it("gives a player five different texts over five firings of a five-variant rule", async () => {
    const variants = ["one", "two", "three", "four", "five"];
    const rule = await rulesService.create(
      message({ all: [{ fact: "playerId", operator: "equal", value: alice }] }, variants),
      admin,
    );
    const season = await seedRankedSeason(testDb, { createdBy: admin, disciplineId, startDate: "2026-05-01" });
    for (let i = 0; i < 5; i++)
      await rulesEvaluationService.evaluateMatchSubmitted(await season.play(alice, bob), season.id);

    const firings = await testDb
      .select()
      .from(schema.ruleFirings)
      .where(and(eq(schema.ruleFirings.ruleId, rule.id), eq(schema.ruleFirings.playerId, alice)));
    expect(firings.map((f) => f.variantText).sort()).toEqual([...variants].sort());
  });
});
