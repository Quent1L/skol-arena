import { describe, it, expect, vi } from 'vitest'
import { RouterLinkStub } from '@vue/test-utils'
import { mountWithUi } from '@/test-support/mount'
import ChallengeButton from '../ChallengeButton.vue'

vi.mock('vue-i18n', async () => (await import('@/test-support/mock-modules')).i18nEchoMock())

const bob = { id: 'bob', tournamentId: 't1', displayName: 'Bob' }

describe('ChallengeButton', () => {
  it('leads to the challenge form with the player preselected', () => {
    const wrapper = mountWithUi(ChallengeButton, { props: { player: bob } })
    expect(wrapper.findComponent(RouterLinkStub).props('to')).toEqual({
      name: 'create-challenge',
      params: { id: 't1' },
      query: { opponentId: 'bob' },
    })
  })

  it('is disabled and says why when something blocks the challenge', () => {
    const wrapper = mountWithUi(ChallengeButton, {
      props: { player: bob, blockers: ['quota_used', 'in_placement'] },
    })
    expect(wrapper.find('[data-test="challenge-blocked"]').text()).toBe(
      'challengeBlocker.quota_used',
    )
    expect(wrapper.findComponent(RouterLinkStub).exists()).toBe(false)
  })
})
