import { describe, it, expect, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { computed, defineComponent, h, KeepAlive, ref, type VNode } from 'vue'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'

vi.mock('vue-i18n', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-i18n')>()),
  useI18n: () => ({ t: (key: string) => key, locale: ref('en') }),
}))
vi.mock('@/composables/useAppToast', () => ({ useAppToast: () => ({ add: vi.fn() }) }))
vi.mock('@/composables/useAuth', () => ({
  useAuth: () => ({
    isAuthenticated: computed(() => false),
    appUser: computed(() => null),
    userRole: computed(() => null),
  }),
}))
vi.mock('@/composables/notification/notification.socket', () => ({
  onWsEvent: () => () => {},
  onWsOpen: () => () => {},
  sendWsMessage: vi.fn(),
  useNotificationSocket: () => ({ hadUnexpectedDisconnect: ref(false) }),
}))
vi.mock('@/composables/tournament/tournament.service', () => ({
  useTournamentService: () => {
    const currentTournament = ref<{ id: string; mode: string } | null>(null)
    return {
      currentTournament,
      error: ref(null),
      loadTournamentWithErrorHandling: async (id: string) => {
        currentTournament.value = { id, mode: id === 'cup' ? 'bracket' : 'championship' }
      },
      isTournamentOpenForJoin: () => false,
      canLeaveTournament: () => false,
      canManageTournament: () => false,
      canCreateMatchInTournament: () => false,
    }
  },
}))
vi.mock('@/composables/participant.service', () => ({
  useParticipantService: () => ({
    participants: ref([]),
    participantCount: computed(() => 0),
    loading: ref(false),
    isUserParticipant: () => false,
    getTournamentParticipants: vi.fn(),
  }),
}))
let answerBracket: (data: unknown) => void
vi.mock('@/composables/bracket/bracket.api', () => ({
  bracketApi: { getBracket: () => new Promise((resolve) => (answerBracket = resolve)) },
}))

vi.mock('@/components/rewind/RewindLauncher.vue', () => ({
  __esModule: true,
  default: { render: () => null },
}))
// The mobile sub-tabs are the page's lightest shell around the tab under test.
vi.mock('@/composables/useViewport', () => ({ useViewport: () => ({ isMobile: ref(true) }) }))

import { useTournamentDetailStore } from '@/stores/tournamentDetail.store'
import TournamentDetailView from '../TournamentDetailView.vue'

/** A tab reads the store on its own, like every component under the page. */
const Tab = defineComponent({
  setup() {
    const store = useTournamentDetailStore()
    return () => `${store.tournament?.id} ${store.bracketLoading ? 'loading' : 'ready'}`
  },
})
const Home = defineComponent({ name: 'TournamentsView', render: () => 'home' })
const Player = defineComponent({ render: () => 'player' })

/** The same KeepAlive as AppWrapper's. */
async function mountApp() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: Home },
      { path: '/player', component: Player },
      {
        path: '/tournaments/:id',
        component: TournamentDetailView,
        children: [{ path: ':tab?', name: 'tournament-tab', component: Tab }],
      },
    ],
  })
  const App = defineComponent(
    () => () =>
      h(RouterView, null, {
        default: ({ Component, route }: { Component?: VNode; route: { path: string } }) =>
          h(KeepAlive, { include: ['TournamentsView', 'TournamentDetailView'], max: 2 }, [
            Component && h(Component, { key: route.path.split('/').slice(0, 3).join('/') }),
          ]),
      }),
  )
  const wrapper = mount(App, {
    global: {
      plugins: [createPinia(), router],
      stubs: {
        PageTitleBar: true,
        BackgroundRefreshIndicator: true,
        TournamentDetailSkeleton: true,
      },
    },
  })
  const open = async (path: string) => {
    await router.push(path)
    await flushPromises()
  }
  return { wrapper, open }
}

describe('TournamentDetailView', () => {
  it('finishes loading a bracket opened after another tournament', async () => {
    const { wrapper, open } = await mountApp()
    await open('/')
    await open('/tournaments/league/teams')
    await open('/')
    await open('/tournaments/cup/teams')
    expect(wrapper.text()).toContain('cup loading')

    answerBracket({ config: { id: 'b1' } })
    await flushPromises()
    expect(wrapper.text()).toContain('cup ready')
  })

  it('shows its own tournament again after another one was opened on top', async () => {
    const { wrapper, open } = await mountApp()
    await open('/tournaments/league/teams')
    await open('/player')
    await open('/tournaments/cup/teams')
    await open('/player')
    await open('/tournaments/league/teams')
    expect(wrapper.text()).toContain('league')
    expect(wrapper.text()).not.toContain('cup')
  })
})
