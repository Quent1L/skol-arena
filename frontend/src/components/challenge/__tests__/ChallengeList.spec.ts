import { describe, it, expect, vi, beforeEach } from 'vitest'
import { flushPromises, RouterLinkStub } from '@vue/test-utils'
import type { ChallengeListQuery, ChallengeSummary } from '@skol-arena/shared/types/index'
import { mountWithUi } from '@/test-support/mount'
import { makeChallenge, makeParticipant } from '@/test-support/challenge-factory'
import ChallengeCard from '../ChallengeCard.vue'
import ChallengeList from '../ChallengeList.vue'

vi.mock('vue-i18n', () => ({
  useI18n: () => ({
    t: (key: string, params?: { date?: string }) => (params?.date ? `${key} ${params.date}` : key),
    locale: { value: 'fr' },
  }),
}))
vi.mock('@/composables/useAppToast', () => ({ useAppToast: () => ({ add: vi.fn() }) }))
const viewer = vi.hoisted(() => ({ id: 'zoe' }))
vi.mock('@/composables/useAuth', () => ({ useAuth: () => ({ appUser: { value: viewer } }) }))

let wsHandler: ((data: unknown) => void) | undefined
vi.mock('@/composables/notification/notification.socket', () => ({
  onWsEvent: (_event: string, handler: (data: unknown) => void) => {
    wsHandler = handler
    return () => {}
  },
}))

let onIntersect: ((entries: { isIntersecting: boolean }[]) => void) | undefined
vi.mock('@vueuse/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@vueuse/core')>()),
  useIntersectionObserver: (_target: unknown, callback: typeof onIntersect) => {
    onIntersect = callback
  },
}))
async function reachListEnd() {
  onIntersect?.([{ isIntersecting: true }])
  await flushPromises()
}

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

async function mountList(
  canCreate = false,
  summary: ChallengeSummary | null = null,
  canManage = false,
) {
  const wrapper = mountWithUi(ChallengeList, {
    props: { tournamentId: 't1', canCreate, summary, canManage },
  })
  await flushPromises()
  return wrapper
}

const linkTo = (wrapper: Awaited<ReturnType<typeof mountList>>, test: string) =>
  wrapper
    .findAllComponents(RouterLinkStub)
    .find(
      (link) =>
        link.find(`[data-test="${test}"]`).exists() || link.attributes('data-test') === test,
    )
    ?.props('to')

const cardCount = (wrapper: Awaited<ReturnType<typeof mountList>>, section: string) =>
  wrapper.find(`[data-test="challenges-${section}"]`).findAll('[data-test="challenge-footer"]')
    .length

describe('ChallengeList', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    viewer.id = 'zoe'
  })

  it('sorts the challenges into their three sections', async () => {
    serve({ to_answer: [invitation], ongoing: [ongoing], finished: [finished('f1')] })
    const wrapper = await mountList()
    expect(cardCount(wrapper, 'to-answer')).toBe(1)
    expect(cardCount(wrapper, 'ongoing')).toBe(1)
    expect(cardCount(wrapper, 'finished')).toBe(1)
  })

  it('puts my challenges before the others, series under way first, without repeating invitations', async () => {
    viewer.id = 'bob'
    const sent = makeChallenge({ id: 'sent', status: 'pending' })
    const other = makeChallenge({
      id: 'other',
      participants: [makeParticipant('cat', 'A'), makeParticipant('dan', 'B')],
    })
    serve({ to_answer: [invitation], ongoing: [invitation, other, sent, ongoing] })
    const wrapper = await mountList()
    const ids = (section: string) =>
      wrapper
        .findAllComponents(ChallengeCard)
        .filter((c) =>
          wrapper.find(`[data-test="challenges-${section}"]`).element.contains(c.element),
        )
        .map((c) => c.props('challenge').id)
    expect(ids('to-answer')).toEqual(['inv'])
    expect(ids('mine')).toEqual(['on', 'sent'])
    expect(ids('ongoing')).toEqual(['other'])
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

  const finishedPage = (from: number, count: number) =>
    Array.from({ length: count }, (_, i) => finished(`f${from + i}`))

  it('loads the next finished challenges when the end of the list comes into view', async () => {
    serve({ finished: finishedPage(0, 20) }, true)
    const wrapper = await mountList()
    serve({ finished: finishedPage(20, 1) })
    await reachListEnd()
    expect(list).toHaveBeenLastCalledWith('t1', { section: 'finished', limit: 20, offset: 20 })
    expect(cardCount(wrapper, 'finished')).toBe(21)
    expect(wrapper.find('[data-test="challenges-list-end"]').exists()).toBe(false)
  })

  it('keeps every page shown when a live update reloads the list', async () => {
    const all = finishedPage(0, 70)
    list.mockImplementation(async (_t: string, q: ChallengeListQuery) => {
      if (q.section !== 'finished') return { data: [], hasMore: false }
      const end = q.offset + q.limit
      return { data: all.slice(q.offset, end), hasMore: all.length > end }
    })
    const wrapper = await mountList()
    for (let i = 0; i < 3; i++) await reachListEnd()
    expect(cardCount(wrapper, 'finished')).toBe(70)
    wsHandler?.({ tournamentId: 't1' })
    await flushPromises()
    expect(cardCount(wrapper, 'finished')).toBe(70)
  })

  it('offers to retry when the next page fails, without retrying on its own', async () => {
    serve({ finished: finishedPage(0, 20) }, true)
    const wrapper = await mountList()
    list.mockRejectedValue(new Error('offline'))
    await reachListEnd()
    expect(wrapper.find('[data-test="challenges-list-end"]').exists()).toBe(false)
    serve({ finished: finishedPage(20, 1) })
    const retry = wrapper.findAll('button').find((b) => b.text() === 'challengeList.loadMore')!
    await retry.trigger('click')
    await flushPromises()
    expect(cardCount(wrapper, 'finished')).toBe(21)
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

  it('leads to the challenge form, only for who can challenge', async () => {
    serve({})
    expect((await mountList()).find('[data-test="challenge-create"]').exists()).toBe(false)
    const wrapper = await mountList(true)
    expect(linkTo(wrapper, 'challenge-create')).toEqual({
      name: 'create-challenge',
      params: { id: 't1' },
    })
  })

  const summaryWith = (
    blocker: ChallengeSummary['blockers'][number],
    weeklyUsed: number,
  ): ChallengeSummary => ({
    enabled: true,
    toAnswerCount: 0,
    blockers: [blocker],
    quota: {
      weeklyUsed,
      weeklyMax: 1,
      weeklyResetsAt: new Date('2026-12-14T00:00:00'),
      active: 1,
      maxActive: 2,
    },
  })

  it('says my weekly challenge is spent and when it comes back, instead of a dead button', async () => {
    serve({})
    const wrapper = await mountList(true, summaryWith('quota_used', 1))
    const notice = wrapper.find('[data-test="challenge-quota-used"]')
    expect(notice.text()).toContain('challengeList.weeklyUsed')
    expect(notice.text()).toMatch(/lundi 14 décembre/)
    expect(wrapper.find('[data-test="challenge-create"]').exists()).toBe(false)
  })

  it('lets an admin set one up for others, even with their own weekly challenge spent', async () => {
    serve({})
    const wrapper = await mountList(true, summaryWith('quota_used', 1), true)
    expect(linkTo(wrapper, 'challenge-create-for-others')).toEqual({
      name: 'create-challenge',
      params: { id: 't1' },
      query: { forOthers: '1' },
    })
    const player = await mountList(true)
    expect(player.find('[data-test="challenge-create-for-others"]').exists()).toBe(false)
  })

  it('shows my quota, and why I cannot challenge when something else blocks me', async () => {
    serve({})
    const wrapper = await mountList(true, summaryWith('pending_sent', 0))
    expect(wrapper.find('[data-test="challenge-quota-used"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="challenge-quota"]').text()).toContain('challengeList.active')
    expect(wrapper.find('[data-test="challenge-create-blocked"]').text()).toBe(
      'challengeBlocker.pending_sent',
    )
    expect(linkTo(wrapper, 'challenge-create')).toBeUndefined()
  })

  it('links to the challenge rules on the Format page', async () => {
    serve({})
    expect(linkTo(await mountList(), 'challenge-how-it-works')).toEqual({
      name: 'tournament-tab',
      params: { id: 't1', tab: 'settings' },
      hash: '#challenge-rules',
    })
  })
})
