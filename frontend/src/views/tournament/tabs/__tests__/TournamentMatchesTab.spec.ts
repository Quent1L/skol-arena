import { describe, it, expect, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { reactive } from 'vue'
import { mountWithUi } from '@/test-support/mount'
import TournamentMatchesTab from '../TournamentMatchesTab.vue'

vi.mock('vue-i18n', async () => (await import('@/test-support/mock-modules')).i18nEchoMock())

const route = vi.hoisted(() => ({ query: {} as Record<string, string> }))
vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-router')>()),
  useRoute: () => route,
  useRouter: () => ({ replace: vi.fn() }),
}))

const store = vi.hoisted(() => ({ value: {} as Record<string, unknown> }))
vi.mock('@/stores/tournamentDetail.store', () => ({ useTournamentDetailStore: () => store.value }))

const stubs = { MatchList: true, ChallengeList: true, SubTabSidebar: true }

async function mountTab(challengesEnabled: boolean, query: Record<string, string> = {}) {
  store.value = reactive({
    challengesEnabled,
    tournamentId: 't1',
    tournament: { mode: 'ranked', allowDraw: false },
    participants: [],
    appUser: null,
    canManageTournament: false,
    matchesRefreshKey: 0,
  })
  route.query = query
  const wrapper = mountWithUi(TournamentMatchesTab, { global: { stubs } })
  await flushPromises()
  return wrapper
}

describe('TournamentMatchesTab', () => {
  it('shows the matches alone while challenges are off', async () => {
    const wrapper = await mountTab(false, { matchesSub: 'challenges' })
    expect(wrapper.find('sub-tab-sidebar-stub').exists()).toBe(false)
    expect(wrapper.find('match-list-stub').exists()).toBe(true)
    expect(wrapper.find('challenge-list-stub').exists()).toBe(false)
  })

  it('switches between matches and challenges once they are on', async () => {
    expect((await mountTab(true)).find('match-list-stub').exists()).toBe(true)
    const wrapper = await mountTab(true, { matchesSub: 'challenges' })
    expect(wrapper.find('sub-tab-sidebar-stub').exists()).toBe(true)
    expect(wrapper.find('challenge-list-stub').exists()).toBe(true)
    expect(wrapper.find('match-list-stub').exists()).toBe(false)
  })
})
