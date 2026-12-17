import { isDeepStrictEqual } from "node:util";
import {
  stripEffectiveDate,
  withEffectiveDate,
  type CreateRuleData,
  type RuleAction,
  type RuleConditions,
  type RuleProposal,
  type RuleProposalDraft,
  type RuleProposalKind,
  type RuleProposalStatus,
  type RuleSimulation,
} from "@skol-arena/shared";
import { db, type Tx } from "../config/database";
import { ruleProposalRepository, type RuleProposalRow } from "../repository/rule-proposal.repository";
import { rulesRepository } from "../repository/rules.repository";
import { AppError, BadRequestError, ConflictError, ErrorCode, NotFoundError } from "../types/errors";
import { t } from "../utils/i18n-context";
import { ruleSimulationService, type SimulatedRule } from "./rule-simulation.service";
import { completeRule, rulesService } from "./rules.service";

type StoredRule = NonNullable<Awaited<ReturnType<typeof rulesRepository.getById>>>;
type ProposalWithPeople = NonNullable<Awaited<ReturnType<typeof ruleProposalRepository.getById>>>;

/** A proposal checked against the rules, before its impact is known. */
interface Prepared {
  kind: RuleProposalKind;
  stored: StoredRule | null;
  payload: CreateRuleData | null;
}

export interface DraftError {
  index: number;
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

export type SubmissionResult =
  | { ok: true; proposals: { id: string; kind: RuleProposalKind; simulation: RuleSimulation }[] }
  | { ok: false; errors: DraftError[] };

/** Through JSON, so an absent key and an undefined one compare equal. */
const same = (a: unknown, b: unknown): boolean =>
  isDeepStrictEqual(JSON.parse(JSON.stringify(a ?? null)), JSON.parse(JSON.stringify(b ?? null)));

const recurrenceOf = (action: RuleAction) =>
  action.type === "badge" ? (action.recurrence ?? "per_season") : undefined;

/** Whether the rule would apply to other matches, or award other players. */
export function changesWhenItApplies(stored: StoredRule, next: CreateRuleData): boolean {
  return !(
    same(stored.conditions, next.conditions) &&
    stored.scope === next.scope &&
    stored.disciplineId === (next.disciplineId ?? null) &&
    stored.triggerEvent === next.triggerEvent &&
    recurrenceOf(stored.action as RuleAction) === recurrenceOf(next.action)
  );
}

function isUnchanged(stored: StoredRule, next: CreateRuleData): boolean {
  return (
    !changesWhenItApplies(stored, next) &&
    same(stored.action, next.action) &&
    stored.priority === next.priority &&
    stored.name === next.name &&
    (stored.description ?? null) === (next.description ?? null)
  );
}

/** A new badge rule is created: either a creation, or conditions too different to keep the old one. */
const startsBadge = (kind: RuleProposalKind, payload: CreateRuleData | null): boolean =>
  payload?.type === "badge" && (kind === "create" || kind === "adjust");

const sameInstant = (a: Date | null, b: Date | null): boolean => a?.getTime() === b?.getTime();

function simulated(rule: StoredRule | CreateRuleData, id?: string | null): SimulatedRule {
  return {
    id,
    scope: rule.scope,
    disciplineId: rule.disciplineId,
    priority: rule.priority,
    conditions: rule.conditions as RuleConditions,
    action: rule.action as RuleAction,
  };
}

export class RuleProposalService {
  /** Stores every draft, or none: a faulty one comes back with what to correct. */
  async submit(drafts: RuleProposalDraft[], createdBy: string, source: string): Promise<SubmissionResult> {
    const prepared: Prepared[] = [];
    const errors: DraftError[] = [];
    for (const [index, draft] of drafts.entries()) {
      try {
        prepared.push(await this.prepare(draft));
      } catch (err) {
        if (!(err instanceof AppError)) throw err;
        errors.push({
          index,
          code: err.code,
          message: t(`errors.${err.code}`, err.details ?? {}),
          details: err.details,
        });
      }
    }
    if (errors.length > 0) return { ok: false, errors };

    const simulations = await this.simulate(prepared);
    const rows = prepared.map(({ kind, stored, payload }, i): RuleProposalRow => ({
      kind,
      ruleId: stored?.id ?? null,
      ruleUpdatedAt: stored?.updatedAt ?? null,
      payload,
      reason: drafts[i].reason,
      simulation: simulations[i],
      source,
      createdBy,
    }));
    const ids = await ruleProposalRepository.createMany(rows);
    return { ok: true, proposals: ids.map((id, i) => ({ id, kind: rows[i].kind, simulation: rows[i].simulation })) };
  }

  async list(status?: RuleProposalStatus): Promise<RuleProposal[]> {
    return (await ruleProposalRepository.list(status)).map((row) => this.toWire(row));
  }

  async getById(id: string): Promise<RuleProposal> {
    const row = await ruleProposalRepository.getById(id);
    if (!row) throw new NotFoundError(ErrorCode.NOT_FOUND);
    return this.toWire(row);
  }

  countPending(): Promise<number> {
    return ruleProposalRepository.countPending();
  }

  /**
   * Replaces the proposed rule, or only re-reads the one it targets. Either way the
   * proposal is checked and simulated again, which is what makes a stale one decidable.
   */
  async update(id: string, rule?: CreateRuleData): Promise<RuleProposal> {
    const proposal = await ruleProposalRepository.getById(id);
    if (!proposal) throw new NotFoundError(ErrorCode.NOT_FOUND);
    if (proposal.kind !== "create" && !proposal.rule) throw new NotFoundError(ErrorCode.NOT_FOUND);
    const prepared = await this.prepare({
      ruleId: proposal.ruleId ?? undefined,
      ruleUpdatedAt: proposal.rule?.updatedAt.toISOString(),
      disable: proposal.kind === "disable",
      rule: rule ?? proposal.payload ?? undefined,
      reason: proposal.reason,
    });
    const [simulation] = await this.simulate([prepared]);
    const written = await ruleProposalRepository.updatePending(id, {
      kind: prepared.kind,
      ruleUpdatedAt: prepared.stored?.updatedAt ?? null,
      payload: prepared.payload,
      simulation,
    });
    if (!written) throw new ConflictError(ErrorCode.PROPOSAL_ALREADY_REVIEWED);
    return this.getById(id);
  }

  async reject(id: string, reviewerId: string): Promise<RuleProposal> {
    await this.getById(id);
    const written = await ruleProposalRepository.updatePending(id, {
      status: "rejected",
      reviewedBy: reviewerId,
      reviewedAt: new Date(),
    });
    if (!written) throw new ConflictError(ErrorCode.PROPOSAL_ALREADY_REVIEWED);
    return this.getById(id);
  }

  /** Applies the proposal and closes it, in one transaction: both happen or neither does. */
  async accept(
    id: string,
    reviewerId: string,
    options: { effectiveDate?: string; includePastSeasons: boolean },
  ): Promise<RuleProposal> {
    const badgeStarted = await db.transaction(async (tx) => {
      const proposal = await ruleProposalRepository.lock(id, tx);
      if (!proposal) throw new NotFoundError(ErrorCode.NOT_FOUND);
      if (proposal.status !== "pending") throw new ConflictError(ErrorCode.PROPOSAL_ALREADY_REVIEWED);

      const stored = await this.lockTarget(proposal, tx);
      const starts = startsBadge(proposal.kind, proposal.payload);
      if (stored && (proposal.kind === "disable" || starts)) {
        await rulesRepository.update(stored.id, { isActive: false }, tx);
      }
      if (proposal.payload) {
        // The catalog may have moved since the proposal was written.
        rulesService.assertValid(proposal.payload);
        const rule = starts
          ? { ...proposal.payload, conditions: this.dated(proposal.payload, options) }
          : proposal.payload;
        if (stored && !starts) await rulesRepository.update(stored.id, rule, tx);
        else await rulesRepository.create({ ...rule, createdBy: proposal.createdBy }, tx);
      }
      await ruleProposalRepository.updatePending(
        id,
        { status: "accepted", reviewedBy: reviewerId, reviewedAt: new Date() },
        tx,
      );
      return starts;
    });
    // Like a rule saved by hand: the nightly pass, or the manual one, awards it.
    if (badgeStarted) await rulesRepository.markBadgeRulesDirty();
    return this.getById(id);
  }

  /** The targeted rule, held for this transaction, refused if it moved since it was read. */
  private async lockTarget(
    proposal: { kind: RuleProposalKind; ruleId: string | null; ruleUpdatedAt: Date | null },
    tx: Tx,
  ) {
    if (proposal.kind === "create") return null;
    const stored = proposal.ruleId ? await rulesRepository.lock(proposal.ruleId, tx) : undefined;
    if (!stored || !sameInstant(stored.updatedAt, proposal.ruleUpdatedAt)) {
      throw new ConflictError(ErrorCode.RULE_CHANGED);
    }
    return stored;
  }

  private dated(payload: CreateRuleData, options: { effectiveDate?: string; includePastSeasons: boolean }) {
    if (options.includePastSeasons) return payload.conditions;
    if (!options.effectiveDate) throw new BadRequestError(ErrorCode.BADGE_EFFECTIVE_DATE_REQUIRED);
    return withEffectiveDate(stripEffectiveDate(payload.conditions), options.effectiveDate);
  }

  private async prepare(draft: RuleProposalDraft): Promise<Prepared> {
    const stored = draft.ruleId ? await rulesService.getById(draft.ruleId) : null;
    if (stored && !sameInstant(stored.updatedAt, new Date(draft.ruleUpdatedAt!))) {
      throw new ConflictError(ErrorCode.RULE_CHANGED);
    }
    if (stored && draft.disable) {
      if (!stored.isActive) throw new BadRequestError(ErrorCode.RULE_ALREADY_INACTIVE);
      return { kind: "disable", stored, payload: null };
    }
    const rule = completeRule(draft.rule!);
    // A rule whose type and action disagree is neither a message nor a badge.
    if (rule.type !== rule.action.type) throw new BadRequestError(ErrorCode.RULE_TYPE_CHANGE);
    rulesService.assertValid(rule);
    if (!stored) return { kind: "create", stored: null, payload: { ...rule, isActive: true } };

    if (stored.type !== rule.type) throw new BadRequestError(ErrorCode.RULE_TYPE_CHANGE);
    if (isUnchanged(stored, rule)) throw new BadRequestError(ErrorCode.RULE_UNCHANGED);
    const kind = changesWhenItApplies(stored, rule) ? "adjust" : "rewrite";
    // Switching a rule on is not among the changes a proposal makes: an edit in place
    // leaves it as it is, and only a rule that gets created starts active.
    return { kind, stored, payload: { ...rule, isActive: startsBadge(kind, rule) || stored.isActive } };
  }

  /** One replay for the whole batch, each rule next to the one it replaces. */
  private async simulate(prepared: Prepared[]): Promise<RuleSimulation[]> {
    const rules = prepared.flatMap(({ stored, payload }) => [
      ...(stored ? [simulated(stored, stored.id)] : []),
      ...(payload ? [simulated(payload, stored?.id)] : []),
    ]);
    const impacts = await ruleSimulationService.simulate(rules);
    return prepared.map(({ stored, payload }) => {
      const current = stored ? impacts.shift()! : null;
      return payload ? { current, next: impacts.shift()! } : { current: null, next: current! };
    });
  }

  private toWire(row: ProposalWithPeople): RuleProposal {
    const stale = row.kind !== "create" && !sameInstant(row.rule?.updatedAt ?? null, row.ruleUpdatedAt);
    return {
      id: row.id,
      kind: row.kind,
      status: row.status,
      ruleId: row.ruleId,
      payload: row.payload,
      reason: row.reason,
      simulation: row.simulation,
      source: row.source,
      currentRule: row.rule
        ? ({
            ...row.rule,
            createdAt: row.rule.createdAt.toISOString(),
            updatedAt: row.rule.updatedAt.toISOString(),
          } as RuleProposal["currentRule"])
        : null,
      stale: row.status === "pending" && stale,
      startsBadge: startsBadge(row.kind, row.payload),
      createdByName: row.author.displayName,
      createdAt: row.createdAt.toISOString(),
      reviewedByName: row.reviewer?.displayName ?? null,
      reviewedAt: row.reviewedAt?.toISOString() ?? null,
    };
  }
}

export const ruleProposalService = new RuleProposalService();
