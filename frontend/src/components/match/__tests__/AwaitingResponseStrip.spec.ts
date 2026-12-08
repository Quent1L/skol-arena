import { describe, it, expect, vi, beforeEach } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import type { ClientMatchCard } from '@skol-arena/shared'
import { mountWithUi } from '@/test-support/mount'
import AwaitingResponseStrip from '../AwaitingResponseStrip.vue'

vi.mock('vue-i18n', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-i18n')>()),
  useI18n: () => ({ t: (key: string) => key, locale: { value: 'fr' } }),
}))

const confirm = vi.fn()
vi.mock('@/composables/useConfirmDialog', () => ({ useConfirmDialog: () => confirm }))

const service = vi.hoisted(() => ({ listMatches: vi.fn(), respondToMatch: vi.fn() }))
vi.mock('@/composables/match/match.service', () => ({ useMatchService: () => service }))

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

async function mountStrip() {
  const wrapper = mountWithUi(AwaitingResponseStrip)
  await flushPromises()
  return wrapper
}

const acceptButtons = (wrapper: Awaited<ReturnType<typeof mountStrip>>) =>
  wrapper.findAll('button').filter((b) => b.text() === 'matchConfirmation.acceptBtn')

describe('AwaitingResponseStrip', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    confirm.mockResolvedValue(true)
  })

  it('asks only for the results waiting on the viewer, by first name', async () => {
    service.listMatches.mockResolvedValue(page(['m1']))
    const wrapper = await mountStrip()

    expect(service.listMatches).toHaveBeenCalledWith({ awaitingMe: 'true', limit: 5 })
    expect(wrapper.text()).toContain('Lucas')
    expect(wrapper.text()).not.toContain('LFE')
  })

  it('renders nothing when no result waits', async () => {
    service.listMatches.mockResolvedValue(page([]))
    const wrapper = await mountStrip()
    expect(wrapper.find('section').exists()).toBe(false)
  })

  it('accepts after confirmation, then reloads the list', async () => {
    service.listMatches
      .mockResolvedValueOnce(page(['m1', 'm2']))
      .mockResolvedValueOnce(page(['m2']))
    const wrapper = await mountStrip()

    await acceptButtons(wrapper)[0]!.trigger('click')
    await flushPromises()

    expect(service.respondToMatch).toHaveBeenCalledWith('m1', { type: 'agree' })
    expect(acceptButtons(wrapper)).toHaveLength(1)
  })

  it('does nothing when the player backs out of the confirmation', async () => {
    confirm.mockResolvedValue(false)
    service.listMatches.mockResolvedValue(page(['m1']))
    const wrapper = await mountStrip()

    await acceptButtons(wrapper)[0]!.trigger('click')
    await flushPromises()

    expect(service.respondToMatch).not.toHaveBeenCalled()
  })
})
