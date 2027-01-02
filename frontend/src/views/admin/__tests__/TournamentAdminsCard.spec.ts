import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { flushPromises } from '@vue/test-utils'
import type { TournamentAdmin } from '@skol-arena/shared/types/index'
import { mountWithUi } from '@/test-support/mount'
import TournamentAdminsCard from '../components/TournamentAdminsCard.vue'

const viewer = vi.hoisted(() => ({ id: 'owner' }))
const service = vi.hoisted(() => ({ removeAdmin: vi.fn(), listUsers: vi.fn() }))

vi.mock('vue-i18n', async () => (await import('@/test-support/mock-modules')).i18nEchoMock())
vi.mock('@/composables/useAuth', () => ({
  useAuth: () => ({ appUser: ref({ id: viewer.id }), isSuperAdmin: ref(false) }),
}))
vi.mock('@/composables/useConfirmDialog', () => ({ useConfirmDialog: () => async () => true }))
vi.mock('@/composables/user/user.service', () => ({
  useUserService: () => ({
    users: ref([
      { id: 'co', displayName: 'Co', role: 'tournament_admin' },
      { id: 'free', displayName: 'Free', role: 'tournament_admin' },
      { id: 'player', displayName: 'Player', role: 'player' },
    ]),
    loading: ref(false),
    listUsers: service.listUsers,
  }),
}))
vi.mock('@/composables/tournament/tournament-admins.service', () => ({
  useTournamentAdminsService: () => ({
    admins: ref<TournamentAdmin[]>([
      { userId: 'owner', displayName: 'Owner', shortName: 'OWN', role: 'owner' },
      { userId: 'co', displayName: 'Co', shortName: 'CO', role: 'co_admin' },
    ]),
    loading: ref(false),
    loadAdmins: vi.fn(),
    addAdmin: vi.fn(),
    removeAdmin: service.removeAdmin,
  }),
}))

async function mountCard() {
  const wrapper = await mountWithUi(TournamentAdminsCard, { props: { tournamentId: 't1' } })
  await flushPromises()
  return wrapper
}

describe('TournamentAdminsCard', () => {
  beforeEach(() => vi.clearAllMocks())

  it('lets the owner remove a co-admin and pick another tournament admin', async () => {
    viewer.id = 'owner'
    const wrapper = await mountCard()

    const items = wrapper.findComponent({ name: 'SelectMenu' }).props('items') as { id: string }[]
    expect(items.map((item) => item.id)).toEqual(['free'])

    const removeButtons = wrapper.findAll('li button')
    expect(removeButtons).toHaveLength(1)
    await removeButtons[0].trigger('click')
    await flushPromises()
    expect(service.removeAdmin).toHaveBeenCalledWith('co')
  })

  it('shows a co-admin the list only', async () => {
    viewer.id = 'co'
    const wrapper = await mountCard()
    expect(wrapper.findAll('li')).toHaveLength(2)
    expect(wrapper.find('li button').exists()).toBe(false)
    expect(wrapper.findComponent({ name: 'SelectMenu' }).exists()).toBe(false)
    expect(service.listUsers).not.toHaveBeenCalled()
  })
})
