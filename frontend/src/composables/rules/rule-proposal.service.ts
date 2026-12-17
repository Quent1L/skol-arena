import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type {
  AcceptProposalData,
  ClientRuleProposal,
  CreateRuleData,
  RuleProposalStatus,
} from '@skol-arena/shared/types/index'
import { restoreDateValues } from '@/components/rules/condition-tree'
import { ruleProposalApi } from './rule-proposal.api'

/** Date condition values, as stored: see `restoreDateValues`. */
function withStoredDates(proposal: ClientRuleProposal): ClientRuleProposal {
  const { payload, currentRule } = proposal
  return {
    ...proposal,
    payload: payload && { ...payload, conditions: restoreDateValues(payload.conditions) },
    currentRule: currentRule && {
      ...currentRule,
      conditions: restoreDateValues(currentRule.conditions),
    },
  }
}

/** Shared: the admin menu shows it, deciding a proposal changes it. */
const pendingCount = ref(0)

export function useRuleProposalService() {
  const { t } = useI18n()
  const proposals = ref<ClientRuleProposal[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)

  /** Runs a call, its failure told through `error`. */
  async function attempt<T>(call: () => Promise<T>): Promise<T | null> {
    loading.value = true
    error.value = null
    try {
      return await call()
    } catch (err) {
      error.value = err instanceof Error ? err.message : t('ruleProposals.errorFallback')
      return null
    } finally {
      loading.value = false
    }
  }

  async function loadProposals(status: RuleProposalStatus) {
    const loaded = await attempt(() => ruleProposalApi.list(status))
    proposals.value = (loaded ?? []).map(withStoredDates)
  }

  async function getProposal(id: string): Promise<ClientRuleProposal | null> {
    const proposal = await attempt(() => ruleProposalApi.getById(id))
    return proposal && withStoredDates(proposal)
  }

  async function loadPendingCount() {
    try {
      pendingCount.value = await ruleProposalApi.countPending()
    } catch {
      pendingCount.value = 0
    }
  }

  /** Without a rule, only checks the proposal against the rule as it stands today. */
  async function updateProposal(id: string, rule?: CreateRuleData): Promise<boolean> {
    const updated = await attempt(() => ruleProposalApi.update(id, { rule }))
    if (!updated) return false
    proposals.value = proposals.value.map((p) => (p.id === id ? withStoredDates(updated) : p))
    return true
  }

  /** In the background: the outcome of the decision is what has to be told. */
  async function refreshPending() {
    try {
      proposals.value = (await ruleProposalApi.list('pending')).map(withStoredDates)
    } catch {
      // The list on screen stays; the server still refuses what is stale.
    }
  }

  async function decide(id: string, call: () => Promise<ClientRuleProposal>): Promise<boolean> {
    const decided = await attempt(call)
    if (decided) proposals.value = proposals.value.filter((p) => p.id !== id)
    // Accepting one makes the others on the same rule stale, and a refusal means it moved.
    await Promise.all([refreshPending(), loadPendingCount()])
    return !!decided
  }

  return {
    proposals,
    pendingCount,
    loading,
    error,
    loadProposals,
    getProposal,
    loadPendingCount,
    updateProposal,
    acceptProposal: (id: string, data: AcceptProposalData) =>
      decide(id, () => ruleProposalApi.accept(id, data)),
    rejectProposal: (id: string) => decide(id, () => ruleProposalApi.reject(id)),
  }
}
