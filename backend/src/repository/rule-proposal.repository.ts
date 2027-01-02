import { and, asc, count, desc, eq } from "drizzle-orm";
import { db, type DbOrTx, type Tx } from "../config/database";
import { ruleProposals } from "../db/schema";
import type { CreateRuleData, RuleProposalKind, RuleProposalStatus, RuleSimulation } from "@skol-arena/shared";

export interface RuleProposalRow {
  kind: RuleProposalKind;
  ruleId: string | null;
  ruleUpdatedAt: Date | null;
  payload: CreateRuleData | null;
  reason: string;
  simulation: RuleSimulation;
  source: string;
  createdBy: string;
}

const WITH_PEOPLE = {
  rule: true,
  author: { columns: { displayName: true } },
  reviewer: { columns: { displayName: true } },
} as const;

export class RuleProposalRepository {
  async createMany(rows: RuleProposalRow[]): Promise<string[]> {
    const created = await db.insert(ruleProposals).values(rows).returning({ id: ruleProposals.id });
    return created.map((r) => r.id);
  }

  async list(status?: RuleProposalStatus) {
    return db.query.ruleProposals.findMany({
      where: status ? eq(ruleProposals.status, status) : undefined,
      // One submission shares its instant: the ids keep the order it was given in.
      orderBy: [desc(ruleProposals.createdAt), asc(ruleProposals.id)],
      with: WITH_PEOPLE,
    });
  }

  async getById(id: string) {
    return db.query.ruleProposals.findFirst({ where: eq(ruleProposals.id, id), with: WITH_PEOPLE });
  }

  async countPending(): Promise<number> {
    const [row] = await db.select({ value: count() }).from(ruleProposals).where(eq(ruleProposals.status, "pending"));
    return row?.value ?? 0;
  }

  /** The proposal, held until the transaction ends so it is decided only once. */
  async lock(id: string, tx: Tx) {
    const [row] = await tx.select().from(ruleProposals).where(eq(ruleProposals.id, id)).for("update");
    return row;
  }

  /** Writes only a pending proposal: false when someone decided it meanwhile. */
  async updatePending(
    id: string,
    data: Partial<RuleProposalRow> & { status?: RuleProposalStatus; reviewedBy?: string; reviewedAt?: Date },
    tx: DbOrTx = db,
  ): Promise<boolean> {
    const rows = await tx
      .update(ruleProposals)
      .set(data)
      .where(and(eq(ruleProposals.id, id), eq(ruleProposals.status, "pending")))
      .returning({ id: ruleProposals.id });
    return rows.length > 0;
  }
}

export const ruleProposalRepository = new RuleProposalRepository();
