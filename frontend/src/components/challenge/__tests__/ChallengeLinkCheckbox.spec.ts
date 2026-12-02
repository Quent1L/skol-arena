import { describe, it, expect, vi, beforeEach } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithUi } from '@/test-support/mount'
import { makeChallenge } from '@/test-support/challenge-factory'
import ChallengeLinkCheckbox from '../ChallengeLinkCheckbox.vue'

vi.mock('vue-i18n', () => ({ useI18n: () => ({ t: (key: string) => key }) }))

const list = vi.fn()
vi.mock('@/composables/challenge/challenge.api', () => ({
  challengeApi: { list: (...a: unknown[]) => list(...a) },
}))

const sides = (a: string[], b: string[]) => [
  { position: 1, playerIds: a },
  { position: 2, playerIds: b },
]

describe('ChallengeLinkCheckbox', () => {
  beforeEach(() => {
    list.mockResolvedValue({
      data: [makeChallenge(), makeChallenge({ id: 'c2', status: 'pending' })],
      hasMore: false,
    })
  })

  it('is ticked by default when the sides are those of an active challenge, whatever their order', async () => {
    const wrapper = mountWithUi(ChallengeLinkCheckbox, {
      props: { tournamentId: 't1', sides: sides(['bob'], ['ann']) },
    })
    await flushPromises()
    const box = wrapper.findComponent(ChallengeLinkCheckbox)
    expect(box.emitted('update:challengeId')?.at(-1)).toEqual(['c1'])
    expect(wrapper.find('[data-test="challenge-link"]').exists()).toBe(true)
  })

  it('stays hidden for other sides', async () => {
    const wrapper = mountWithUi(ChallengeLinkCheckbox, {
      props: { tournamentId: 't1', sides: sides(['ann'], ['eve']) },
    })
    await flushPromises()
    expect(wrapper.find('[data-test="challenge-link"]').exists()).toBe(false)
  })
})
