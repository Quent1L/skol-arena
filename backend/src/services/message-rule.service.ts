import {
  createRuleSchema,
  MAX_DIRECT_WRITES_PER_HOUR,
  type CreateRuleData,
  type RuleChange,
  type RuleSimulation,
} from "@skol-arena/shared";
import { db, type Tx } from "../config/database";
import { ruleChangeRepository } from "../repository/rule-change.repository";
import { rulesRepository } from "../repository/rules.repository";
import { BadRequestError, ConflictError, ErrorCode, NotFoundError, TooManyRequestsError } from "../types/errors";
import { completeRule, rulesService } from "./rules.service";

type StoredRule = NonNullable<Awaited<ReturnType<typeof rulesRepository.getById>>>;

const HOUR_MS = 60 * 60 * 1000;
const JOURNAL_LENGTH = 100;

/** Only what a rule says and does: parsing drops its id, dates and author. */
const contentOf = (rule: StoredRule): CreateRuleData => createRuleSchema.parse(rule);

function validMessage(draft: CreateRuleData): CreateRuleData {
  const rule = completeRule(draft);
  if (rule.type !== "message" || rule.action.type !== "message") {
    throw new BadRequestError(ErrorCode.ONLY_MESSAGE_RULES);
  }
  rulesService.assertValid(rule);
  return rule;
}

/**
 * Messages published without a proposal. Never a badge, on either side of the change:
 * this is the only write an AI can make that reaches players unreviewed, so each one
 * is limited, journalled and reversible.
 */
export class MessageRuleService {
  async create(draft: CreateRuleData, userId: string) {
    const rule = validMessage(draft);
    const simulation = await rulesService.simulateOverSeasons({ rule });
    const stored = await db.transaction(async (tx) => {
      await this.assertUnderLimit(userId, tx);
      const created = await rulesRepository.create({ ...rule, createdBy: userId }, tx);
      await ruleChangeRepository.create(
        { ruleId: created.id, before: null, after: rule, source: "mcp", createdBy: userId },
        tx,
      );
      return created;
    });
    return { rule: stored, simulation };
  }

  async update(
    id: string,
    readAt: string,
    draft: CreateRuleData,
    userId: string,
  ): Promise<{ rule: StoredRule; simulation: RuleSimulation }> {
    const rule = validMessage(draft);
    if ((await rulesService.getById(id)).type !== "message") throw new BadRequestError(ErrorCode.ONLY_MESSAGE_RULES);
    const simulation = await rulesService.simulateOverSeasons({ rule, ruleId: id });
    const updated = await db.transaction(async (tx) => {
      await this.assertUnderLimit(userId, tx);
      const stored = await this.lockMessage(id, tx);
      if (stored.updatedAt.getTime() !== new Date(readAt).getTime()) throw new ConflictError(ErrorCode.RULE_CHANGED);
      return this.write(stored, rule, "mcp", userId, tx);
    });
    return { rule: updated, simulation };
  }

  async listChanges(): Promise<RuleChange[]> {
    const rows = await ruleChangeRepository.list(JOURNAL_LENGTH);
    return rows.map((row) => ({
      id: row.id,
      ruleId: row.ruleId,
      before: row.before,
      after: row.after,
      source: row.source,
      createdByName: row.author.displayName,
      createdAt: row.createdAt.toISOString(),
    }));
  }

  /**
   * Puts the rule back as it stood before that change; one the change created is
   * deactivated. Journalled in turn, so a restore can be undone the same way.
   */
  async restore(changeId: string, userId: string): Promise<void> {
    const change = await ruleChangeRepository.getById(changeId);
    if (!change?.ruleId) throw new NotFoundError(ErrorCode.NOT_FOUND);
    const { ruleId, before } = change;
    await db.transaction(async (tx) => {
      const stored = await this.lockMessage(ruleId, tx);
      // Checked again: the catalog may have moved since that version was stored.
      const target = validMessage(before ?? { ...contentOf(stored), isActive: false });
      await this.write(stored, target, "restore", userId, tx);
    });
  }

  private async write(
    stored: StoredRule,
    next: CreateRuleData,
    source: RuleChange["source"],
    userId: string,
    tx: Tx,
  ): Promise<StoredRule> {
    const updated = await rulesRepository.update(stored.id, next, tx);
    await ruleChangeRepository.create(
      { ruleId: stored.id, before: contentOf(stored), after: next, source, createdBy: userId },
      tx,
    );
    return updated;
  }

  private async lockMessage(id: string, tx: Tx): Promise<StoredRule> {
    const stored = await rulesRepository.lock(id, tx);
    if (!stored) throw new NotFoundError(ErrorCode.NOT_FOUND);
    if (stored.type !== "message") throw new BadRequestError(ErrorCode.ONLY_MESSAGE_RULES);
    return stored;
  }

  private async assertUnderLimit(userId: string, tx: Tx): Promise<void> {
    const since = new Date(Date.now() - HOUR_MS);
    const written = await ruleChangeRepository.countWritesOf(userId, since, tx);
    if (written >= MAX_DIRECT_WRITES_PER_HOUR) {
      throw new TooManyRequestsError(ErrorCode.DIRECT_WRITE_LIMIT, { max: MAX_DIRECT_WRITES_PER_HOUR });
    }
  }
}

export const messageRuleService = new MessageRuleService();
