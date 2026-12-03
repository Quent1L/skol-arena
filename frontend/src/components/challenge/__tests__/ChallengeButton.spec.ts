import { describe, it, expect, vi, afterEach } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithUi } from '@/test-support/mount'
import { useChallengeDialog } from '@/composables/challenge/useChallengeDialog'
import ChallengeButton from '../ChallengeButton.vue'
import ChallengeDialogHost from '../ChallengeDialogHost.vue'
import CreateChallengeModal from '../CreateChallengeModal.vue'

vi.mock('vue-i18n', async () => (await import('@/test-support/mock-modules')).i18nEchoMock())
vi.mock('@/composables/useAppToast', () => ({ useAppToast: () => ({ add: vi.fn() }) }))
vi.mock('@/composables/notification/notification.socket', () => ({ onWsEvent: () => () => {} }))
vi.mock('@/composables/challenge/challenge.api', () => ({
  challengeApi: {
    eligibility: vi.fn(async () => ({ blockers: [], terms: [], defaultStake: 40 })),
  },
}))

const bob = { id: 'bob', displayName: 'Bob', tournamentId: 't1' }
const { target, closeChallenge } = useChallengeDialog()

describe('ChallengeButton', () => {
  afterEach(closeChallenge)

  it('opens the challenge dialog on the player', async () => {
    const wrapper = mountWithUi(ChallengeButton, { props: { player: bob } })
    await wrapper.find('[data-test="challenge-button"]').trigger('click')
    expect(target.value).toEqual(bob)
  })

  it('is disabled and says why when something blocks the challenge', () => {
    const wrapper = mountWithUi(ChallengeButton, {
      props: { player: bob, blockers: ['quota_used', 'in_placement'] },
    })
    expect(wrapper.find('[data-test="challenge-button"]').attributes('disabled')).toBeDefined()
    expect(wrapper.find('[data-test="challenge-blocked"]').text()).toBe(
      'challengeBlocker.quota_used',
    )
  })

  it('in a leaderboard row, always opens the dialog, which lists the blockers', async () => {
    const wrapper = mountWithUi(ChallengeButton, {
      props: { player: bob, blockers: ['quota_used'], compact: true },
    })
    expect(wrapper.find('[data-test="challenge-blocked"]').exists()).toBe(false)
    await wrapper.find('[data-test="challenge-button"]').trigger('click')
    expect(target.value).toEqual(bob)
  })
})

describe('ChallengeDialogHost', () => {
  const mountHost = (tournamentId = 't1') =>
    mountWithUi(ChallengeDialogHost, {
      props: { tournamentId, currentUserId: 'ann', allowDoubles: false },
    })

  afterEach(closeChallenge)

  it('opens the dialog for a player of its own season only', async () => {
    useChallengeDialog().openChallenge(bob)
    const other = mountHost('t2')
    await flushPromises()
    expect(other.findComponent(CreateChallengeModal).exists()).toBe(false)
    other.unmount()

    useChallengeDialog().openChallenge(bob)
    const wrapper = mountHost()
    await flushPromises()
    expect(wrapper.findComponent(CreateChallengeModal).props('opponentId')).toBe('bob')
    wrapper.unmount()
  })

  it('forgets the target when the dialog closes, and when the page goes', async () => {
    useChallengeDialog().openChallenge(bob)
    const wrapper = mountHost()
    await flushPromises()
    wrapper.findComponent(CreateChallengeModal).vm.$emit('update:open', false)
    expect(target.value).toBeNull()

    useChallengeDialog().openChallenge(bob)
    wrapper.unmount()
    expect(target.value).toBeNull()
  })
})
