import { rankedSeasonRepository } from "../repository/ranked-season.repository";
import { rulesRepository } from "../repository/rules.repository";
import { rulesContextService } from "./rules-context.service";
import { createRulesEngine } from "./rules-operators";
import {
  buildReplayEngine,
  desiredAwards,
  matchedRuleIds,
  replayMatches,
  replayOrder,
  type ContextLoader,
} from "./rule-replay";
import {
  NON_DETERMINISTIC_FACTS,
  SMALL_SAMPLE_PLAYERS,
  stripEffectiveDate,
  usesDisciplineWindow,
  type BadgeRecurrence,
  type ConditionLeaf,
  type RuleAction,
  type RuleConditions,
  type RuleImpact,
  type RuleScope,
  type RuleSeasonImpact,
} from "@skol-arena/shared";

/** Seasons reported on when the caller names none. */
const DEFAULT_SEASONS = 3;
const RANDOM_DRAWS = 100;
const SIMULATED = "simulated";

export interface SimulatedRule {
  /** The stored rule this one is or replaces, so it does not count as its own rival. */
  id?: string | null;
  scope: RuleScope;
  disciplineId?: string | null;
  priority: number;
  conditions: RuleConditions;
  action: RuleAction;
}

interface Season {
  id: string;
  name: string;
}

/** Figures of one season, before rounding. */
interface Tally {
  players: number;
  matches: number;
}

/** A group of random draws giving every condition the same verdict. */
interface DrawGroup {
  draw: number;
  weight: number;
}

function randomLeaves(conditions: RuleConditions): ConditionLeaf[] {
  if ("all" in conditions) return conditions.all.flatMap(randomLeaves);
  if ("any" in conditions) return conditions.any.flatMap(randomLeaves);
  return (NON_DETERMINISTIC_FACTS as readonly string[]).includes(conditions.fact) ? [conditions] : [];
}

/**
 * The 100 possible draws, grouped by the verdicts they give the rule's random
 * conditions: one evaluation per group, weighted, equals evaluating all of them.
 */
async function drawGroups(conditions: RuleConditions): Promise<DrawGroup[]> {
  const leaves = randomLeaves(conditions);
  if (leaves.length === 0) return [{ draw: 0, weight: 1 }];
  const engine = createRulesEngine();
  leaves.forEach((leaf, index) =>
    engine.addRule({
      conditions: { all: [leaf] } as never,
      event: { type: "leaf", params: { ruleId: String(index) } },
    }),
  );
  const groups = new Map<string, DrawGroup>();
  for (let draw = 0; draw < RANDOM_DRAWS; draw++) {
    const verdicts = [...(await matchedRuleIds(engine, { randomRoll: draw }))].sort().join(",");
    const group = groups.get(verdicts) ?? { draw, weight: 0 };
    group.weight += 1 / RANDOM_DRAWS;
    groups.set(verdicts, group);
  }
  return [...groups.values()];
}

const round = (value: number): number => Math.round(value * 10) / 10;

/** One replay shared by every rule of a simulation: each match is built once. */
function memoizedLoader(): ContextLoader {
  const loaded = new Map<string, ReturnType<ContextLoader>>();
  return (matchId) => {
    const known = loaded.get(matchId) ?? rulesContextService.buildMatchSubmittedContexts(matchId, true);
    loaded.set(matchId, known);
    return known;
  };
}

/**
 * What a rule would have done over past seasons. Reads only: no badge, no firing,
 * no notification.
 */
export class RuleSimulationService {
  /** Impacts in the order of the rules given. */
  async simulate(rules: SimulatedRule[], seasonIds?: string[]): Promise<RuleImpact[]> {
    const loadContexts = memoizedLoader();
    const impacts: RuleImpact[] = [];
    for (const rule of rules) impacts.push(await this.simulateOne(rule, seasonIds, loadContexts));
    return impacts;
  }

  private async simulateOne(
    rule: SimulatedRule,
    seasonIds: string[] | undefined,
    loadContexts: ContextLoader,
  ): Promise<RuleImpact> {
    const conditions = stripEffectiveDate(rule.conditions);
    const seasons = await this.seasonsOf(rule);
    const reported = seasonIds ? seasons.filter((s) => seasonIds.includes(s.id)) : seasons.slice(0, DEFAULT_SEASONS);
    const tallies =
      rule.action.type === "badge"
        ? await this.badgeTallies(conditions, rule.action.recurrence ?? "per_season", seasons, reported, loadContexts)
        : await this.messageTallies(conditions, seasons, reported, loadContexts);

    const impact: RuleSeasonImpact[] = [];
    for (const season of reported) {
      impact.push(await this.seasonImpact(season, tallies.get(season.id), loadContexts));
    }
    return {
      type: rule.action.type,
      seasons: impact,
      averaged: randomLeaves(conditions).length > 0,
      higherPriorityRules: rule.action.type === "message" ? await this.countRivals(rule) : 0,
    };
  }

  /** Seasons the rule applies to, latest first: the order the reconciliation replays them in. */
  private async seasonsOf(rule: SimulatedRule): Promise<Season[]> {
    const seasons = await rankedSeasonRepository.listSeasons(
      rule.scope === "discipline" && rule.disciplineId ? { disciplineId: rule.disciplineId } : undefined,
    );
    return seasons.filter((s) => s.status !== "draft");
  }

  private async badgeTallies(
    conditions: RuleConditions,
    recurrence: BadgeRecurrence,
    seasons: Season[],
    reported: Season[],
    loadContexts: ContextLoader,
  ): Promise<Map<string, Tally>> {
    // A lifetime badge goes to the first season that earns it, and a discipline-wide
    // count spans them all: neither can be decided from the reported seasons alone.
    const needsEverySeason = recurrence === "once" || usesDisciplineWindow(conditions);
    const ids = (needsEverySeason ? seasons : reported).map((s) => s.id);
    const awards = await desiredAwards({ id: SIMULATED, conditions, recurrence }, ids, loadContexts);

    const tallies = new Map<string, Tally>();
    for (const [seasonId, earned] of Map.groupBy(awards.values(), (award) => award.seasonId)) {
      tallies.set(seasonId, { players: earned.length, matches: new Set(earned.map((a) => a.matchId)).size });
    }
    return tallies;
  }

  private async messageTallies(
    conditions: RuleConditions,
    seasons: Season[],
    reported: Season[],
    loadContexts: ContextLoader,
  ): Promise<Map<string, Tally>> {
    const ids = (usesDisciplineWindow(conditions) ? seasons : reported).map((s) => s.id);
    const engine = buildReplayEngine([{ id: SIMULATED, conditions }]);
    const groups = await drawGroups(conditions);
    const reportedIds = new Set(reported.map((s) => s.id));
    const matched = new Map<string, { players: Set<string>; matches: Set<string> }[]>();

    await replayMatches(
      await replayOrder(conditions, ids),
      loadContexts,
      async ({ seasonId, playerId, matchId, facts }) => {
        if (!reportedIds.has(seasonId)) return;
        const perGroup = matched.get(seasonId) ?? groups.map(() => ({ players: new Set(), matches: new Set() }));
        matched.set(seasonId, perGroup);
        for (const [index, { draw }] of groups.entries()) {
          if (!(await matchedRuleIds(engine, { ...facts, randomRoll: draw })).has(SIMULATED)) continue;
          perGroup[index].players.add(playerId);
          perGroup[index].matches.add(matchId);
        }
      },
    );

    const tallies = new Map<string, Tally>();
    for (const [seasonId, perGroup] of matched) {
      const average = (size: (g: (typeof perGroup)[number]) => number) =>
        perGroup.reduce((sum, g, index) => sum + size(g) * groups[index].weight, 0);
      tallies.set(seasonId, { players: average((g) => g.players.size), matches: average((g) => g.matches.size) });
    }
    return tallies;
  }

  private async seasonImpact(
    season: Season,
    tally: Tally | undefined,
    loadContexts: ContextLoader,
  ): Promise<RuleSeasonImpact> {
    const order = await replayOrder({ all: [] }, [season.id]);
    const active = new Set<string>();
    for (const { matchId } of order) {
      for (const { playerId } of (await loadContexts(matchId)).contexts) active.add(playerId);
    }
    return {
      seasonId: season.id,
      seasonName: season.name,
      activePlayers: active.size,
      totalMatches: order.length,
      players: round(tally?.players ?? 0),
      matches: round(tally?.matches ?? 0),
      smallSample: active.size < SMALL_SAMPLE_PLAYERS,
    };
  }

  /** Active message rules that can win over this one on the same match. */
  private async countRivals(rule: SimulatedRule): Promise<number> {
    const messages = await rulesRepository.list({ type: "message", isActive: true });
    return messages.filter(
      (other) =>
        other.id !== rule.id &&
        other.priority > rule.priority &&
        (rule.scope === "global" || other.scope === "global" || other.disciplineId === rule.disciplineId),
    ).length;
  }
}

export const ruleSimulationService = new RuleSimulationService();
