import { and, count, desc, eq, gte, sql } from "drizzle-orm";
import type { CreateRuleData, RuleChangeSource } from "@skol-arena/shared";
import { db, type Tx } from "../config/database";
import { ruleChanges } from "../db/schema";

export interface RuleChangeRow {
  ruleId: string;
  before: CreateRuleData | null;
  after: CreateRuleData;
  source: RuleChangeSource;
  createdBy: string;
}

export class RuleChangeRepository {
  async create(row: RuleChangeRow, tx: Tx): Promise<void> {
    await tx.insert(ruleChanges).values(row);
  }

  /** Newest first. Every one of them can be restored, so the list is not paginated away. */
  async list(limit: number) {
    return db.query.ruleChanges.findMany({
      orderBy: [desc(ruleChanges.createdAt)],
      limit,
      with: { author: { columns: { displayName: true } } },
    });
  }

  async getById(id: string) {
    return db.query.ruleChanges.findFirst({ where: eq(ruleChanges.id, id) });
  }

  /**
   * What the user wrote through the AI since `since`. Their own writes wait for each
   * other until the transaction ends, so parallel calls cannot slip past a limit.
   */
  async countWritesOf(userId: string, since: Date, tx: Tx): Promise<number> {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${`rule-changes:${userId}`}, 0))`);
    const [row] = await tx
      .select({ value: count() })
      .from(ruleChanges)
      .where(and(eq(ruleChanges.createdBy, userId), eq(ruleChanges.source, "mcp"), gte(ruleChanges.createdAt, since)));
    return row?.value ?? 0;
  }
}

export const ruleChangeRepository = new RuleChangeRepository();
