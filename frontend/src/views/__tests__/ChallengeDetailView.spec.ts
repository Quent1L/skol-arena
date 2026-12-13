import { describe, it, expect, vi, beforeEach } from 'vitest'
import { flushPromises, RouterLinkStub } from '@vue/test-utils'
import type { ChallengeDetail } from '@skol-arena/shared/types/index'
import { mountWithUi } from '@/test-support/mount'
import { makeChallenge, makeParticipant } from '@/test-support/challenge-factory'
import ChallengeDetailView from '../ChallengeDetailView.vue'

vi.mock('vue-i18n', () => ({
  useI18n: () => ({
    t: (key: string, params?: Record<string, unknown>) =>
      params ? `${key} ${JSON.stringify(params)}` : key,
    locale: { value: 'fr' },
  }),
}))
vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-router')>()),
  useRoute: () => ({ params: { id: 't1', challengeId: 'c1' } }),
}))
vi.mock('@/composables/useAppToast', () => ({ useAppToast: () => ({ add: vi.fn() }) }))
vi.mock('@/composables/notification/notification.socket', () => ({ onWsEvent: () => () => {} }))

const markChallengeRead = vi.hoisted(() => vi.fn(async () => {}))
vi.mock('@/composables/notification/notification.service', () => ({
  useNotificationService: () => ({ markChallengeRead }),
}))

const me = vi.hoisted(() => ({ value: 'bob' }))
vi.mock('@/composables/useAuth', () => ({
  useAuth: () => ({ appUser: { value: { id: me.value } } }),
}))

const confirm = vi.fn()
vi.mock('@/composables/useConfirmDialog', () => ({ useConfirmDialog: () => confirm }))

const api = vi.hoisted(() => ({
  get: vi.fn(),
  accept: vi.fn(),
  decline: vi.fn(),
  withdraw: vi.fn(),
  cancel: vi.fn(),
  acceptOnBehalf: vi.fn(),
}))
vi.mock('@/composables/challenge/challenge.api', () => ({ challengeApi: api }))
const matchList = vi.hoisted(() => vi.fn())
vi.mock('@/composables/match/match.api', () => ({ matchApi: { list: matchList } }))
vi.mock('@/components/match/MatchCard.vue', () => ({
  default: { props: ['entry'], template: '<div data-test="match-card">{{ entry.id }}</div>' },
}))

const pending = () =>
  makeChallenge({
    status: 'pending',
    acceptedAt: null,
    participants: [
      makeParticipant('ann', 'A'),
      makeParticipant('bob', 'B', { response: 'pending' }),
    ],
  })

function detail(over: Partial<ChallengeDetail> = {}): ChallengeDetail {
  return { ...makeChallenge(), matches: [], canManage: false, ...over }
}

async function mountView(challenge: ChallengeDetail, viewer = 'bob') {
  me.value = viewer
  api.get.mockResolvedValue(challenge)
  matchList.mockResolvedValue({
    data: challenge.matches.map((m) => ({ id: m.id })),
    total: challenge.matches.length,
    hasMore: false,
  })
  const wrapper = mountWithUi(ChallengeDetailView)
  await flushPromises()
  return wrapper
}

const buttonLabels = (wrapper: Awaited<ReturnType<typeof mountView>>) =>
  wrapper.findAll('button').map((b) => b.text())
const click = async (wrapper: Awaited<ReturnType<typeof mountView>>, label: string) => {
  await wrapper
    .findAll('button')
    .find((b) => b.text() === label)!
    .trigger('click')
  await flushPromises()
}

describe('ChallengeDetailView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    confirm.mockResolvedValue(true)
  })

  it("reads the challenge's notifications, only once the page is on screen", async () => {
    const state = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    await mountView(detail())
    expect(markChallengeRead).not.toHaveBeenCalled()
    state.mockReturnValue('visible')
    document.dispatchEvent(new Event('visibilitychange'))
    await flushPromises()
    expect(markChallengeRead).toHaveBeenCalledExactlyOnceWith('c1')
    state.mockRestore()
  })

  it('links every player to their profile in the season, under the score and in the list', async () => {
    const wrapper = await mountView(detail())
    const targets = wrapper.findAllComponents(RouterLinkStub).map((link) => link.props('to'))
    for (const id of ['ann', 'bob']) {
      const profile = { path: `/players/${id}`, query: { tournamentId: 't1' } }
      expect(targets.filter((to) => JSON.stringify(to) === JSON.stringify(profile))).toHaveLength(2)
    }
  })

  it('lets an invited player accept or decline', async () => {
    const wrapper = await mountView(detail(pending()))
    api.accept.mockResolvedValue(detail())
    await click(wrapper, 'challengeActions.accept')
    expect(api.accept).toHaveBeenCalledWith('c1')
    expect(buttonLabels(wrapper)).not.toContain('challengeActions.decline')
  })

  it('lets the challenger withdraw a pending challenge, once slid to the end', async () => {
    const wrapper = await mountView(detail(pending()), 'ann')
    expect(buttonLabels(wrapper)).not.toContain('challengeActions.accept')
    const slider = wrapper.find('[role="slider"][aria-label="challengeDetailView.slideToWithdraw"]')
    await slider.trigger('keydown', { key: 'ArrowRight' })
    await flushPromises()
    expect(api.withdraw).not.toHaveBeenCalled()
    await slider.trigger('keydown', { key: 'End' })
    await flushPromises()
    expect(api.withdraw).toHaveBeenCalledWith('c1')
  })

  it('lets an admin accept for a player who has not answered', async () => {
    const wrapper = await mountView(detail({ ...pending(), canManage: true }), 'admin')
    api.acceptOnBehalf.mockResolvedValue(detail())
    await click(wrapper, 'challengeDetailView.acceptFor')
    expect(api.acceptOnBehalf).toHaveBeenCalledWith('c1', 'bob')
  })

  it('offers the admin cancel only while no match of the series stands', async () => {
    const played = { id: 'm1', playedAt: new Date(), status: 'finalized', winnerSide: 'A' as const }
    let wrapper = await mountView(detail({ canManage: true, matches: [played] }), 'admin')
    expect(buttonLabels(wrapper)).not.toContain('challengeActions.cancel')
    wrapper.unmount()

    wrapper = await mountView(
      detail({ canManage: true, matches: [{ ...played, status: 'cancelled' }] }),
      'admin',
    )
    await click(wrapper, 'challengeActions.cancel')
    expect(api.cancel).toHaveBeenCalledWith('c1')
  })

  it('lets an admin cancel a challenge still waiting for answers', async () => {
    const wrapper = await mountView(detail({ ...pending(), canManage: true }), 'admin')
    await click(wrapper, 'challengeActions.cancel')
    expect(api.cancel).toHaveBeenCalledWith('c1')
  })

  it('asks a challenger named by an admin to answer, not to withdraw', async () => {
    const participants = ['A', 'B'].map((side, i) =>
      makeParticipant(['ann', 'bob'][i], side as 'A' | 'B', { response: 'pending' }),
    )
    const wrapper = await mountView(detail({ ...pending(), participants }), 'ann')
    expect(buttonLabels(wrapper)).toContain('challengeActions.decline')
    expect(wrapper.find('[role="slider"]').exists()).toBe(false)
  })

  it("shows the odds from the viewer's side, and the challenger's to a spectator", async () => {
    let wrapper = await mountView(detail(), 'bob')
    expect(wrapper.find('[data-test="challenge-odds"]').text()).toBe('85 %')
    wrapper.unmount()
    wrapper = await mountView(detail(), 'eve')
    expect(wrapper.find('[data-test="challenge-odds"]').text()).toBe('15 %')
  })

  it('marks the matches the series did not count', async () => {
    const acceptedAt = new Date('2026-11-01T12:00:00Z')
    const wrapper = await mountView(
      detail({
        acceptedAt,
        matches: [
          {
            id: 'early',
            playedAt: new Date('2026-11-01T08:00:00Z'),
            status: 'finalized',
            winnerSide: 'A',
          },
          {
            id: 'in',
            playedAt: new Date('2026-11-02T08:00:00Z'),
            status: 'finalized',
            winnerSide: 'B',
          },
          {
            id: 'open',
            playedAt: new Date('2026-11-02T09:00:00Z'),
            status: 'pending',
            winnerSide: null,
          },
        ],
      }),
    )
    expect(matchList).toHaveBeenCalledWith({ challengeId: 'c1', limit: 50 })
    const cards = wrapper.findAll('[data-test="challenge-matches"] > div > div')
    expect(cards.map((c) => c.find('[data-test="match-card"]').text())).toEqual([
      'early',
      'in',
      'open',
    ])
    const notCounted = cards.map((c) =>
      c.find('[data-test="challenge-match-not-counted"]').exists(),
    )
    expect(notCounted).toEqual([true, false, false])
  })

  it('offers to record a match of an open series to its players only', async () => {
    const selector = '[data-test="challenge-record-match"]'
    let wrapper = await mountView(detail(), 'bob')
    expect(wrapper.find(selector).exists()).toBe(true)
    wrapper.unmount()
    wrapper = await mountView(detail(), 'eve')
    expect(wrapper.find(selector).exists()).toBe(false)
    wrapper.unmount()
    wrapper = await mountView(detail(pending()), 'bob')
    expect(wrapper.find(selector).exists()).toBe(false)
  })
})
