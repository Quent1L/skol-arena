import { describe, it, expect, vi, beforeEach } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { CalendarDate } from '@internationalized/date'
import {
  MATCH_SUBMITTED_FACTS,
  OPERATORS_BY_TYPE,
  type ClientRuleProposal,
} from '@skol-arena/shared/types/index'
import { mountWithUi } from '@/test-support/mount'
import { ruleProposalApi } from '@/composables/rules/rule-proposal.api'
import RuleProposalsView from '../RuleProposalsView.vue'

const confirm = vi.fn()

vi.mock('vue-i18n', async () => (await import('@/test-support/mock-modules')).i18nEchoMock())
vi.mock('@/composables/useAppToast', () => ({ useAppToast: () => ({ add: vi.fn() }) }))
vi.mock('@/composables/useConfirmDialog', () => ({ useConfirmDialog: () => confirm }))
vi.mock('@/composables/rules/rule-proposal.api', () => ({
  ruleProposalApi: {
    list: vi.fn(),
    countPending: vi.fn().mockResolvedValue(0),
    update: vi.fn(),
    accept: vi.fn(),
    reject: vi.fn(),
  },
}))
vi.mock('@/composables/rules/rules.api', () => ({ rulesApi: { getCatalog: vi.fn() } }))
vi.mock('@/composables/user/user.api', () => ({
  userApi: { list: vi.fn().mockResolvedValue([{ id: 'p1', displayName: 'Alice' }]) },
}))
vi.mock('@/composables/outcome-type.api', () => ({
  outcomeTypeApi: { list: vi.fn().mockRejectedValue(new Error('down')) },
}))
vi.mock('@/composables/outcome-reason.api', () => ({
  outcomeReasonApi: { list: vi.fn().mockResolvedValue([]) },
}))
vi.mock('@/composables/discipline/discipline.api', () => ({
  disciplineApi: { list: vi.fn().mockResolvedValue([]) },
}))
vi.mock('@/composables/organization/organization.api', () => ({
  organizationApi: { list: vi.fn().mockResolvedValue([]) },
}))

function proposal(overrides: Partial<ClientRuleProposal> = {}): ClientRuleProposal {
  return {
    id: 'a',
    kind: 'create',
    status: 'pending',
    ruleId: null,
    payload: {
      triggerEvent: 'match_submitted',
      type: 'badge',
      scope: 'global',
      disciplineId: null,
      priority: 0,
      name: 'Nemesis',
      description: null,
      conditions: {
        all: [
          { fact: 'opponentIds', operator: 'contains', value: 'p1' },
          { fact: 'matchMinuteOfDay', operator: 'greaterThan', value: 1205 },
        ],
      },
      action: {
        type: 'badge',
        icon: 'fa fa-fire',
        label: 'Nemesis',
        description: 'Beat them',
        recurrence: 'once',
      },
      isActive: true,
    },
    reason: 'Nobody wins it',
    simulation: {
      current: null,
      next: { type: 'badge', averaged: false, higherPriorityRules: 0, seasons: [] },
    },
    source: 'mcp',
    currentRule: null,
    stale: false,
    startsBadge: true,
    createdByName: 'Admin',
    createdAt: new Date(2026, 5, 1),
    reviewedByName: null,
    reviewedAt: null,
    ...overrides,
  }
}

async function mountView(shown: ClientRuleProposal) {
  vi.mocked(ruleProposalApi.list).mockResolvedValue([shown])
  const wrapper = mountWithUi(RuleProposalsView)
  await flushPromises()
  return wrapper
}

type Wrapper = Awaited<ReturnType<typeof mountView>>

const buttons = (wrapper: Wrapper, label: string) =>
  wrapper.findAllComponents({ name: 'Button' }).filter((b) => b.props('label') === label)

async function click(wrapper: Wrapper, label: string) {
  await buttons(wrapper, label).at(-1)!.trigger('click')
  await flushPromises()
}

beforeEach(async () => {
  vi.clearAllMocks()
  confirm.mockResolvedValue(true)
  const { rulesApi } = await import('@/composables/rules/rules.api')
  vi.mocked(rulesApi.getCatalog).mockResolvedValue({
    facts: MATCH_SUBMITTED_FACTS.map((f) => ({ ...f, operators: OPERATORS_BY_TYPE[f.type] })),
  })
  vi.mocked(ruleProposalApi.accept).mockResolvedValue(proposal({ status: 'accepted' }))
  vi.mocked(ruleProposalApi.reject).mockResolvedValue(proposal({ status: 'rejected' }))
})

describe('RuleProposalsView', () => {
  it('shows names and times instead of what the condition stores', async () => {
    const wrapper = await mountView(proposal())
    expect(wrapper.text()).toContain('Alice')
    expect(wrapper.text()).toContain('20:05')
    expect(wrapper.text()).not.toContain('p1')
    wrapper.unmount()
  })

  it('asks from when a new badge counts, today by default', async () => {
    const wrapper = await mountView(proposal())
    await click(wrapper, 'ruleProposals.accept')
    expect(ruleProposalApi.accept).not.toHaveBeenCalled()

    const input = wrapper.findComponent({ name: 'InputDate' })
    input.vm.$emit('update:modelValue', new CalendarDate(2027, 1, 5))
    await flushPromises()
    vi.mocked(ruleProposalApi.list).mockResolvedValue([])
    await click(wrapper, 'ruleProposals.accept')

    expect(ruleProposalApi.accept).toHaveBeenCalledWith('a', { effectiveDate: '2027-01-05' })
    expect(wrapper.text()).not.toContain('Nemesis')
    wrapper.unmount()
  })

  it('accepts a change to the text without asking for a date', async () => {
    const wrapper = await mountView(proposal({ startsBadge: false }))
    await click(wrapper, 'ruleProposals.accept')
    expect(ruleProposalApi.accept).toHaveBeenCalledWith('a', {})
    wrapper.unmount()
  })

  it('leaves the proposal alone when ignoring it is not confirmed', async () => {
    confirm.mockResolvedValue(false)
    const wrapper = await mountView(proposal())
    await click(wrapper, 'ruleProposals.ignore')
    expect(ruleProposalApi.reject).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('offers to refresh a stale proposal, not to accept it', async () => {
    const currentRule = {
      ...proposal().payload!,
      id: 'r1',
      disciplineId: null,
      description: null,
      engineVersion: 5,
      disabledReason: null,
      createdBy: 'u1',
      createdAt: new Date(),
      updatedAt: new Date(),
    }
    const stale = proposal({ kind: 'rewrite', ruleId: 'r1', currentRule, stale: true })
    vi.mocked(ruleProposalApi.update).mockResolvedValue({ ...stale, stale: false })
    const wrapper = await mountView(stale)
    expect(buttons(wrapper, 'ruleProposals.accept')).toHaveLength(0)

    await click(wrapper, 'ruleProposals.refresh')
    expect(buttons(wrapper, 'ruleProposals.accept')).toHaveLength(1)
    wrapper.unmount()
  })
})
