import { describe, it, expect, vi, beforeEach } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import type { ChallengeListQuery } from '@skol-arena/shared/types/index'
import { mountWithUi } from '@/test-support/mount'
import { makeChallenge, makeParticipant } from '@/test-support/challenge-factory'
import { useChallengeDialog } from '@/composables/challenge/useChallengeDialog'
import ChallengeList from '../ChallengeList.vue'

vi.mock('vue-i18n', () => ({
  useI18n: () => ({ t: (key: string) => key, locale: { value: 'fr' } }),
}))
vi.mock('@/composables/useAppToast', () => ({ useAppToast: () => ({ add: vi.fn() }) }))

let wsHandler: ((data: unknown) => void) | undefined
vi.mock('@/composables/notification/notification.socket', () => ({
  onWsEvent: (_event: string, handler: (data: unknown) => void) => {
    wsHandler = handler
    return () => {}
  },
}))

const list = vi.fn()
const accept = vi.fn()
vi.mock('@/composables/challenge/challenge.api', () => ({
  challengeApi: {
    list: (...a: unknown[]) => list(...a),
    accept: (...a: unknown[]) => accept(...a),
    decline: vi.fn(),
  },
}))

const invitation = makeChallenge({
  id: 'inv',
  status: 'pending',
  participants: [makeParticipant('ann', 'A'), makeParticipant('bob', 'B', { response: 'pending' })],
})
const ongoing = makeChallenge({ id: 'on' })
const finished = (id: string) => makeChallenge({ id, status: 'completed', winnerSide: 'A' })

function serve(pages: Partial<Record<ChallengeListQuery['section'], unknown[]>>, more = false) {
  list.mockImplementation(async (_t: string, q: ChallengeListQuery) => ({
    data: pages[q.section] ?? [],
    hasMore: q.section === 'finished' && more,
  }))
}

async function mountList(canCreate = false) {
  const wrapper = mountWithUi(ChallengeList, { props: { tournamentId: 't1', canCreate } })
  await flushPromises()
  return wrapper
}

const cardCount = (wrapper: Awaited<ReturnType<typeof mountList>>, section: string) =>
  wrapper.find(`[data-test="challenges-${section}"]`).findAll('[data-test="challenge-footer"]')
    .length

describe('ChallengeList', () => {
  beforeEach(() => vi.clearAllMocks())

  it('sorts the challenges into their three sections', async () => {
    serve({ to_answer: [invitation], ongoing: [ongoing], finished: [finished('f1')] })
    const wrapper = await mountList()
    expect(cardCount(wrapper, 'to-answer')).toBe(1)
    expect(cardCount(wrapper, 'ongoing')).toBe(1)
    expect(cardCount(wrapper, 'finished')).toBe(1)
  })

  it('hides the answer section and says when nothing is going on', async () => {
    serve({})
    const wrapper = await mountList()
    expect(wrapper.find('[data-test="challenges-to-answer"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('challengeList.noOngoing')
    expect(wrapper.text()).toContain('challengeList.noFinished')
  })

  it('accepts an invitation, then reloads the lists', async () => {
    serve({ to_answer: [invitation] })
    accept.mockResolvedValue(invitation)
    const wrapper = await mountList()
    list.mockClear()
    const button = wrapper.findAll('button').find((b) => b.text() === 'challengeActions.accept')!
    await button.trigger('click')
    await flushPromises()
    expect(accept).toHaveBeenCalledWith('inv')
    expect(list).toHaveBeenCalledTimes(3)
  })

  it('pages the finished challenges', async () => {
    serve({ finished: [finished('f1')] }, true)
    const wrapper = await mountList()
    serve({ finished: [finished('f2')] })
    const more = wrapper.findAll('button').find((b) => b.text() === 'challengeList.loadMore')!
    await more.trigger('click')
    await flushPromises()
    expect(list).toHaveBeenLastCalledWith('t1', { section: 'finished', limit: 20, offset: 1 })
    expect(cardCount(wrapper, 'finished')).toBe(2)
    expect(wrapper.text()).not.toContain('challengeList.loadMore')
  })

  it('reloads on a live update of its own tournament only', async () => {
    serve({})
    await mountList()
    list.mockClear()
    wsHandler?.({ tournamentId: 'other' })
    expect(list).not.toHaveBeenCalled()
    wsHandler?.({ tournamentId: 't1' })
    await flushPromises()
    expect(list).toHaveBeenCalledTimes(3)
  })

  it('opens the challenge dialog without an opponent, only for who can challenge', async () => {
    serve({})
    expect((await mountList()).find('[data-test="challenge-create"]').exists()).toBe(false)
    const wrapper = await mountList(true)
    await wrapper.find('[data-test="challenge-create"]').trigger('click')
    expect(useChallengeDialog().target.value).toEqual({ tournamentId: 't1' })
    useChallengeDialog().closeChallenge()
  })
})
