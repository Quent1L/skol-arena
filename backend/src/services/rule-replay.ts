import type { Engine } from "json-rules-engine";
import { playerMmrRepository } from "../repository/player-mmr.repository";
import type { MatchSubmittedContexts } from "./rules-context.service";
import { createRulesEngine } from "./rules-operators";
import { DISCIPLINE_HISTORY_FACT, MATCH_HISTORY_FACT, registerMatchCountFact } from "./rules-match-count";
import { usesDisciplineWindow, type BadgeRecurrence, type RuleConditions } from "@skol-arena/shared";

/**
 * Replaying rules over past matches, without writing anything. The badge
 * reconciliation and the simulation both go through here: that is what makes a
 * simulated badge name the very players the reconciliation would award.
 */

export type Facts = Record<string, unknown>;

export interface ReplayMatch {
  matchId: string;
  seasonId: string;
}

/** Builds (or returns from memory) the historical facts of one match. */
export type ContextLoader = (matchId: string) => Promise<MatchSubmittedContexts>;

/** One player's evaluation of one past match. */
export interface ReplayStep extends ReplayMatch {
  playerId: string;
  playedAt?: Date;
  /** The match's facts plus the histories the `matchCount` condition counts over. */
  facts: Facts;
}

/** The match that earned an award: the badge is dated from when it was played. */
export interface EarningMatch {
  matchId: string;
  playedAt?: Date;
}

/** The award a replay says should exist, and the match that earned it. */
export interface DesiredAward extends EarningMatch {
  playerId: string;
  seasonId: string;
}

export interface ReplayBadgeRule {
  id: string;
  conditions: RuleConditions;
  recurrence: BadgeRecurrence;
}

/** An engine reporting, through `matchedRuleIds`, which of these rules a match meets. */
export function buildReplayEngine(rules: { id: string; conditions: RuleConditions }[]): Engine {
  const engine = createRulesEngine();
  registerMatchCountFact(engine);
  for (const rule of rules) {
    engine.addRule({
      conditions: rule.conditions as never,
      event: { type: "rule_matched", params: { ruleId: rule.id } },
    });
  }
  return engine;
}

export async function matchedRuleIds(engine: Engine, facts: Facts): Promise<Set<string>> {
  const { events } = await engine.run(facts);
  const ids = new Set<string>();
  for (const event of events) {
    const ruleId = event.params?.ruleId as string | undefined;
    if (ruleId) ids.add(ruleId);
  }
  return ids;
}

/**
 * What "the same award" means, which is the whole difference between the two
 * recurrences: a seasonal badge is one award per player per season, a lifetime one
 * is a single award per player whatever the season.
 */
export function awardKey(recurrence: BadgeRecurrence, playerId: string, seasonId: string | null): string {
  return recurrence === "per_season" ? `${seasonId}:${playerId}` : playerId;
}

export function appendTo(histories: Map<string, Facts[]>, key: string, facts: Facts): Facts[] {
  const history = histories.get(key) ?? [];
  history.push(facts);
  histories.set(key, history);
  return history;
}

/** A discipline-wide count needs true chronology across seasons, which may overlap. */
export async function replayOrder(conditions: RuleConditions, seasonIds: string[]): Promise<ReplayMatch[]> {
  if (usesDisciplineWindow(conditions)) return playerMmrRepository.getSeasonsMatchesOrdered(seasonIds);
  const order: ReplayMatch[] = [];
  for (const seasonId of seasonIds) {
    const matchIds = await playerMmrRepository.getSeasonMatchIdsOrdered(seasonId);
    order.push(...matchIds.map((matchId) => ({ matchId, seasonId })));
  }
  return order;
}

/** Building a match's facts is mostly waiting on queries: a few at once, evaluated in order. */
const LOADED_TOGETHER = 5;

/** Walks the matches in order, handing every player's facts and history so far to `visit`. */
export async function replayMatches(
  order: ReplayMatch[],
  loadContexts: ContextLoader,
  visit: (step: ReplayStep) => Promise<void>,
): Promise<void> {
  const seasonHistories = new Map<string, Facts[]>();
  const disciplineHistories = new Map<string, Facts[]>();
  for (let start = 0; start < order.length; start += LOADED_TOGETHER) {
    const batch = order.slice(start, start + LOADED_TOGETHER);
    const loaded = await Promise.all(batch.map(({ matchId }) => loadContexts(matchId)));
    for (const [index, { matchId, seasonId }] of batch.entries()) {
      const { contexts, playedAt } = loaded[index];
      for (const { playerId, context } of contexts) {
        const facts = context as unknown as Facts;
        const history = {
          [MATCH_HISTORY_FACT]: appendTo(seasonHistories, `${seasonId}:${playerId}`, facts),
          [DISCIPLINE_HISTORY_FACT]: appendTo(disciplineHistories, playerId, facts),
        };
        await visit({ matchId, seasonId, playerId, playedAt, facts: { ...facts, ...history } });
      }
    }
  }
}

/**
 * The awards a replay says should exist, keyed the way this recurrence defines
 * sameness: a seasonal badge is earned once per season, a lifetime one once ever.
 * In both cases the earliest matching match under that key is the one that earned it.
 */
export async function desiredAwards(
  rule: ReplayBadgeRule,
  seasonIds: string[],
  loadContexts: ContextLoader,
): Promise<Map<string, DesiredAward>> {
  const engine = buildReplayEngine([rule]);
  const desired = new Map<string, DesiredAward>();
  const order = await replayOrder(rule.conditions, seasonIds);
  await replayMatches(order, loadContexts, async ({ playerId, seasonId, matchId, playedAt, facts }) => {
    const key = awardKey(rule.recurrence, playerId, seasonId);
    if (desired.has(key)) return;
    if ((await matchedRuleIds(engine, facts)).has(rule.id)) desired.set(key, { playerId, seasonId, matchId, playedAt });
  });
  return desired;
}
