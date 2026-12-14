import { describe, it, expect, vi, beforeEach } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { reactive } from 'vue'
import { mountWithPlugins } from '@/test-support/mount'
import BracketView from '../BracketView.vue'

const GENERATE = '[data-test="generate-bracket"]'

const store = reactive({
  tournamentId: 't1',
  tournament: { mode: 'bracket' },
  canManageTournament: true,
  participantCount: 8,
  bracketData: null as unknown,
  bracketLoading: false,
  bracketDialog: null as string | null,
  reloadBracket: vi.fn(),
  checkCanGenerateBracket: vi.fn(async () => ({ currentParticipants: store.participantCount })),
})

vi.mock('vue-i18n', async () => (await import('@/test-support/mock-modules')).i18nEchoMock())
vi.mock('@/stores/tournamentDetail.store', () => ({ useTournamentDetailStore: () => store }))

async function mountView() {
  const wrapper = mountWithPlugins(BracketView, {
    global: { stubs: { TournamentBracket: true, GenerateBracketDialog: true } },
  })
  await flushPromises()
  return wrapper
}

beforeEach(() => {
  Object.assign(store, {
    canManageTournament: true,
    participantCount: 8,
    bracketData: null,
    bracketDialog: null,
  })
})

describe('BracketView', () => {
  it('puts generating in plain sight while there is no bracket', async () => {
    const wrapper = await mountView()
    await wrapper.find(GENERATE).trigger('click')
    expect(store.bracketDialog).toBe('generate')

    store.bracketDialog = null
    store.bracketData = { config: { id: 'c1' } }
    await flushPromises()
    expect(wrapper.find('button').exists()).toBe(false)
  })

  it('follows the number of participants, and hides generating from a player', async () => {
    store.participantCount = 7
    const wrapper = await mountView()
    expect(wrapper.find(GENERATE).attributes('disabled')).toBeDefined()

    store.participantCount = 8
    await flushPromises()
    expect(wrapper.find(GENERATE).attributes('disabled')).toBeUndefined()

    store.canManageTournament = false
    await flushPromises()
    expect(wrapper.find(GENERATE).exists()).toBe(false)
  })
})
