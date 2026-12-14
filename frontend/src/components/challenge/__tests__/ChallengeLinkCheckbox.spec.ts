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

async function mountBox(props: {
  sides: ReturnType<typeof sides>
  playedAt?: Date
  challengeId?: string
}) {
  const wrapper = mountWithUi(ChallengeLinkCheckbox, {
    props: { tournamentId: 't1', playedAt: new Date(), ...props },
  })
  await flushPromises()
  return wrapper
}

const lastEmitted = (wrapper: Awaited<ReturnType<typeof mountBox>>) =>
  wrapper.findComponent(ChallengeLinkCheckbox).emitted('update:challengeId')?.at(-1)

describe('ChallengeLinkCheckbox', () => {
  beforeEach(() => {
    list.mockResolvedValue({
      data: [makeChallenge(), makeChallenge({ id: 'c2', status: 'pending' })],
      hasMore: false,
    })
  })

  it('is ticked by default when the sides are those of an active challenge, whatever their order', async () => {
    const wrapper = await mountBox({ sides: sides(['bob'], ['ann']) })
    expect(lastEmitted(wrapper)).toEqual(['c1'])
    expect(wrapper.find('[data-test="challenge-link"]').exists()).toBe(true)
  })

  it('stays hidden for other sides', async () => {
    const wrapper = await mountBox({ sides: sides(['ann'], ['eve']) })
    expect(wrapper.find('[data-test="challenge-link"]').exists()).toBe(false)
  })

  it('leaves out a match played before the challenge was accepted', async () => {
    const wrapper = await mountBox({
      sides: sides(['ann'], ['bob']),
      playedAt: new Date('2026-10-01T10:00:00Z'),
    })
    expect(wrapper.find('[data-test="challenge-link"]').exists()).toBe(false)
  })

  it('clears an id kept from other sides when the step comes back', async () => {
    const wrapper = await mountBox({ sides: sides(['ann'], ['eve']), challengeId: 'c1' })
    expect(lastEmitted(wrapper)).toEqual([undefined])
  })
})
