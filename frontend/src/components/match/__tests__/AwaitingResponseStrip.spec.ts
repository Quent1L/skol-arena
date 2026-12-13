import { describe, it, expect, vi, beforeEach } from 'vitest'
import { flushPromises, RouterLinkStub } from '@vue/test-utils'
import type { ClientChallenge, ClientMatchCard } from '@skol-arena/shared'
import { mountWithUi } from '@/test-support/mount'
import AwaitingResponseStrip from '../AwaitingResponseStrip.vue'

vi.mock('vue-i18n', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-i18n')>()),
  useI18n: () => ({ t: (key: string) => key, locale: { value: 'fr' } }),
}))

const service = vi.hoisted(() => ({ listMatches: vi.fn() }))
vi.mock('@/composables/match/match.service', () => ({ useMatchService: () => service }))

const challenges = vi.hoisted(() => ({ list: vi.fn(), act: vi.fn() }))
vi.mock('@/composables/challenge/challenge.service', () => ({
  listChallengesToAnswer: challenges.list,
  useChallengeActions: () => ({ act: challenges.act }),
}))
vi.mock('@/composables/useAuth', () => ({ useAuth: () => ({ appUser: { value: { id: 't' } } }) }))

const challenge = (id: string): ClientChallenge =>
  ({
    id,
    tournamentId: 's1',
    challengerId: 'c',
    format: 'bo3',
    stake: 40,
    status: 'pending',
    respondBy: new Date(Date.now() + 86_400_000),
    stakeA: 31,
    stakeB: 9,
    participants: [
      { id: 'c', displayName: 'Camille Roussel', side: 'A', response: 'accepted' },
      { id: 't', displayName: 'Theo Marchand', side: 'B', response: 'pending' },
    ],
  }) as unknown as ClientChallenge

const card = (id: string): ClientMatchCard => ({
  id,
  playedAt: new Date(),
  status: 'reported',
  tournament: { id: 't1', name: 'Summer League', mode: 'championship', scoreEnabled: true },
  outcomeType: null,
  sides: [
    {
      position: 1,
      score: 6,
      rank: 2,
      isWinner: false,
      players: [{ id: 'l', displayName: 'Lucas Fernandes', shortName: 'LFE' }],
    },
    {
      position: 2,
      score: 10,
      rank: 1,
      isWinner: true,
      players: [{ id: 't', displayName: 'Theo Marchand', shortName: 'TMA' }],
    },
  ],
})

const page = (ids: string[]) => ({ data: ids.map(card), total: ids.length, hasMore: false })

async function mountStrip(seasonIds?: string[]) {
  const wrapper = mountWithUi(AwaitingResponseStrip, { props: { seasonIds } })
  await flushPromises()
  return wrapper
}

const sliders = (wrapper: Awaited<ReturnType<typeof mountStrip>>, label: string) =>
  wrapper.findAll(`[role="slider"][aria-label="${label}"]`)
// End is the slider's keyboard shortcut to the far edge: the same commit as a full drag.
const slideHome = async (slider: ReturnType<typeof sliders>[number]) => {
  await slider.trigger('keydown', { key: 'End' })
  await flushPromises()
}

describe('AwaitingResponseStrip', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    challenges.list.mockResolvedValue([])
  })

  it('asks only for the results waiting on the viewer, by first name', async () => {
    service.listMatches.mockResolvedValue(page(['m1']))
    const wrapper = await mountStrip()

    expect(service.listMatches).toHaveBeenCalledWith({ awaitingMe: 'true', limit: 5 })
    expect(wrapper.text()).toContain('Lucas')
    expect(wrapper.text()).not.toContain('LFE')
  })

  it('says how many matches wait beyond the first page', async () => {
    service.listMatches.mockResolvedValue({ ...page(['m1', 'm2']), total: 5 })
    const wrapper = await mountStrip()
    expect(wrapper.find('[data-test="awaiting-more"]').text()).toBe('awaitingResponse.moreMatches')
  })

  it('says nothing more when the page holds every match', async () => {
    service.listMatches.mockResolvedValue(page(['m1']))
    const wrapper = await mountStrip()
    expect(wrapper.find('[data-test="awaiting-more"]').exists()).toBe(false)
  })

  it('renders nothing when no result waits', async () => {
    service.listMatches.mockResolvedValue(page([]))
    const wrapper = await mountStrip()
    expect(wrapper.find('section').exists()).toBe(false)
  })

  it('opens a result on its match page instead of accepting it blind', async () => {
    service.listMatches.mockResolvedValue(page(['m1']))
    const wrapper = await mountStrip()

    expect(sliders(wrapper, 'matchConfirmation.slideToAccept')).toHaveLength(0)
    const links = wrapper.findAllComponents(RouterLinkStub).map((link) => link.props('to'))
    expect(links).toContain('/matches/m1')
  })

  describe('challenges waiting for an answer', () => {
    it('asks the seasons it is given, and none without any', async () => {
      service.listMatches.mockResolvedValue(page([]))
      await mountStrip()
      expect(challenges.list).not.toHaveBeenCalled()

      challenges.list.mockResolvedValue([challenge('c1')])
      const wrapper = await mountStrip(['s1'])
      expect(challenges.list).toHaveBeenCalledWith(['s1'])
      expect(wrapper.find('[data-test="awaiting-challenge"]').text()).toContain(
        'awaitingResponse.challengeFrom',
      )
    })

    it('names the opponents to a challenger an admin picked', async () => {
      service.listMatches.mockResolvedValue(page([]))
      challenges.list.mockResolvedValue([{ ...challenge('c1'), challengerId: 't' }])
      const wrapper = await mountStrip(['s1'])
      expect(wrapper.find('[data-test="awaiting-challenge"]').text()).toContain(
        'awaitingResponse.challengeAgainst',
      )
    })

    it('accepts once slid to the end, then reloads them', async () => {
      service.listMatches.mockResolvedValue(page([]))
      challenges.list.mockResolvedValueOnce([challenge('c1')]).mockResolvedValueOnce([])
      challenges.act.mockResolvedValue({})
      const wrapper = await mountStrip(['s1'])

      await slideHome(sliders(wrapper, 'awaitingResponse.slideToAcceptChallenge')[0]!)

      expect(challenges.act).toHaveBeenCalledWith(expect.objectContaining({ id: 'c1' }), 'accept')
      expect(wrapper.find('section').exists()).toBe(false)
    })
  })
})
