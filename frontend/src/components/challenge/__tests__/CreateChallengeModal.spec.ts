import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import type { ChallengeEligibility } from '@skol-arena/shared/types/index'
import { mountWithUi } from '@/test-support/mount'
import { makeChallenge } from '@/test-support/challenge-factory'
import UTabs from '@nuxt/ui/components/Tabs.vue'
import USelectMenu from '@nuxt/ui/components/SelectMenu.vue'
import CreateChallengeModal from '../CreateChallengeModal.vue'

vi.mock('vue-i18n', () => ({ useI18n: () => ({ t: (key: string) => key }) }))

const push = vi.fn()
vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-router')>()),
  useRouter: () => ({ push }),
}))

const toast = { add: vi.fn() }
vi.mock('@/composables/useAppToast', () => ({ useAppToast: () => toast }))
vi.mock('@/composables/notification/notification.socket', () => ({ onWsEvent: () => () => {} }))

const eligibility = vi.fn()
const create = vi.fn()
vi.mock('@/composables/challenge/challenge.api', () => ({
  challengeApi: {
    eligibility: (...a: unknown[]) => eligibility(...a),
    create: (...a: unknown[]) => create(...a),
  },
}))

const participants = vi.fn()
vi.mock('@/composables/participant.api', () => ({
  participantApi: { getTournamentParticipants: (...a: unknown[]) => participants(...a) },
}))

const terms = (format: 'bo1' | 'bo3', stake: number, stakeA: number) => ({
  format,
  stake,
  winProbabilityA: 0.5,
  stakeA,
  stakeB: stake - stakeA,
})

const eligible: ChallengeEligibility = {
  blockers: [],
  terms: [terms('bo1', 20, 8), terms('bo1', 40, 16), terms('bo3', 20, 4), terms('bo3', 40, 6)],
  defaultStake: 40,
}

// The modal teleports to body: query the document, not the wrapper.
const $ = (sel: string) => document.body.querySelector<HTMLElement>(sel)
const buttons = () => [...document.body.querySelectorAll<HTMLButtonElement>('button')]
const button = (label: string) => buttons().find((b) => b.textContent?.trim() === label)!
const sendButton = () => button('createChallengeModal.send')
const preview = () => $('[data-test="challenge-preview"]')?.textContent?.replace(/\s+/g, ' ')

async function mountModal(allowDoubles = false, opponent: string | null = 'bob') {
  const wrapper = mountWithUi(CreateChallengeModal, {
    props: {
      open: true,
      tournamentId: 't1',
      opponentId: opponent ?? undefined,
      opponentName: opponent ? 'Bob' : undefined,
      currentUserId: 'ann',
      allowDoubles,
    },
  })
  await flushPromises()
  return wrapper
}

describe('CreateChallengeModal', () => {
  let wrapper: Awaited<ReturnType<typeof mountModal>> | undefined

  beforeEach(() => {
    vi.clearAllMocks()
    eligibility.mockResolvedValue(eligible)
  })
  afterEach(() => wrapper?.unmount())

  it('prices the challenge against the opponent, preselecting Bo3 and the default stake', async () => {
    wrapper = await mountModal()
    expect(eligibility).toHaveBeenCalledWith('t1', ['bob'], undefined)
    expect(preview()).toContain('+6')
    expect(preview()).toContain('−34')
    expect(sendButton().disabled).toBe(false)
  })

  it('without a given opponent, waits for one to be picked before pricing', async () => {
    participants.mockResolvedValue([
      { userId: 'ann', user: { displayName: 'Ann' } },
      { userId: 'bob', user: { displayName: 'Bob' } },
    ])
    wrapper = await mountModal(false, null)
    expect(eligibility).not.toHaveBeenCalled()
    expect(sendButton().disabled).toBe(true)
    const picker = (wrapper.findAllComponents(USelectMenu) as unknown as VueWrapper[])[0]
    expect((picker.props() as { items: unknown }).items).toEqual([{ value: 'bob', label: 'Bob' }])
    picker.vm.$emit('update:modelValue', 'bob')
    await flushPromises()
    expect(eligibility).toHaveBeenCalledWith('t1', ['bob'], undefined)
    expect(sendButton().disabled).toBe(false)
  })

  it('shows the terms of the format and stake picked', async () => {
    wrapper = await mountModal()
    button('Bo1').click()
    button('20').click()
    await flushPromises()
    expect(preview()).toContain('+8')
    expect(preview()).toContain('−12')
  })

  it('lists what blocks the challenge and refuses to send it', async () => {
    eligibility.mockResolvedValue({
      ...eligible,
      blockers: [{ blocker: 'quota_used', playerIds: ['ann'] }],
    })
    wrapper = await mountModal()
    expect($('[data-test="challenge-blocker"]')?.textContent).toContain(
      'challengeBlocker.quota_used',
    )
    expect(sendButton().disabled).toBe(true)
  })

  it('sends the picked terms, then opens the new challenge', async () => {
    create.mockResolvedValue({ ...makeChallenge({ id: 'new' }), matches: [], canManage: false })
    wrapper = await mountModal()
    button('Bo1').click()
    await flushPromises()
    sendButton().click()
    await flushPromises()
    expect(create).toHaveBeenCalledWith('t1', {
      opponentIds: ['bob'],
      partnerId: null,
      format: 'bo1',
      stake: 40,
      message: null,
    })
    expect(push).toHaveBeenCalledWith({
      name: 'challenge-detail',
      params: { id: 't1', challengeId: 'new' },
    })
    expect(wrapper.findComponent(CreateChallengeModal).emitted('update:open')?.at(-1)).toEqual([
      false,
    ])
  })

  it('stays open and reports the error when the server refuses', async () => {
    create.mockRejectedValue(new Error('quota'))
    wrapper = await mountModal()
    sendButton().click()
    await flushPromises()
    expect(push).not.toHaveBeenCalled()
    expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }))
  })

  it('in 2v2, waits for the partner and the second opponent before pricing', async () => {
    participants.mockResolvedValue(
      ['ann', 'bob', 'cid', 'dan'].map((id) => ({ userId: id, user: { displayName: id } })),
    )
    wrapper = await mountModal(true)
    wrapper.findComponent(UTabs).vm.$emit('update:modelValue', '2v2')
    await flushPromises()
    expect(participants).toHaveBeenCalledWith('t1')
    expect(sendButton().disabled).toBe(true)

    eligibility.mockClear()
    // The select menu is generic: its wrapper type cannot be inferred from the import.
    const [partner, second] = wrapper.findAllComponents(USelectMenu) as unknown as VueWrapper[]
    partner!.vm.$emit('update:modelValue', 'cid')
    second!.vm.$emit('update:modelValue', 'dan')
    await flushPromises()
    expect(eligibility).toHaveBeenLastCalledWith('t1', ['bob', 'dan'], 'cid')
    expect(sendButton().disabled).toBe(false)
  })
})
