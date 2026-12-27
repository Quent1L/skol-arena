import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DOMWrapper, flushPromises } from '@vue/test-utils'
import { mountWithUi } from '@/test-support/mount'
import OrganizationsView from '@/views/admin/OrganizationsView.vue'
import { organizationApi } from '@/composables/organization/organization.api'
import { userApi } from '@/composables/user/user.api'

vi.mock('vue-i18n', async () => (await import('@/test-support/mock-modules')).i18nEchoMock())
vi.mock('@/composables/organization/organization.api', () => ({
  organizationApi: { list: vi.fn(), getMembers: vi.fn(), addMember: vi.fn() },
}))
vi.mock('@/composables/user/user.api', () => ({ userApi: { list: vi.fn() } }))
vi.mock('@/composables/avatar/avatar.service', () => ({
  useAvatarService: () => ({ versionFor: () => null, removeFor: vi.fn() }),
}))

const user = (id: string, externalId: string | null = `auth-${id}`) => ({
  id,
  externalId,
  displayName: id,
  shortName: id,
})
const member = (id: string) => ({
  id: `m-${id}`,
  userId: id,
  role: 'member',
  joinedAt: '2026-01-01',
  user: user(id),
})

const body = () => new DOMWrapper(document.body)
const toggle = () => body().find('[data-testid="toggle-all-users"]')
const addButton = () =>
  body()
    .findAll('button')
    .find((b) => b.text() === 'organizationsView.add')!

async function openPanel() {
  const wrapper = mountWithUi(OrganizationsView, { global: { stubs: { PlayerAvatar: true } } })
  await flushPromises()
  await wrapper
    .findAll('button')
    .find((b) => b.text().includes('organizationsView.manage'))!
    .trigger('click')
  await flushPromises()
}

describe('OrganizationsView member picker', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    document.body.innerHTML = ''
    vi.mocked(organizationApi.list).mockResolvedValue([
      { id: 'o1', name: 'Club', createdBy: 'x', createdAt: '2026-01-01', memberCount: 1 },
    ])
    vi.mocked(organizationApi.getMembers).mockResolvedValue([member('ann')] as never)
    vi.mocked(organizationApi.addMember).mockResolvedValue(undefined)
    vi.mocked(userApi.list).mockResolvedValue([
      user('ann'),
      user('bob'),
      user('cat'),
      user('archived', null),
    ] as never)
  })

  it('selects everyone who can be added, then nobody', async () => {
    await openPanel()
    await toggle().trigger('click')
    expect(toggle().text()).toBe('organizationsView.deselectAll')

    await toggle().trigger('click')
    expect(addButton().attributes('disabled')).toBeDefined()

    await toggle().trigger('click')
    await addButton().trigger('click')
    await flushPromises()
    expect(vi.mocked(organizationApi.addMember).mock.calls).toEqual([
      ['o1', 'bob'],
      ['o1', 'cat'],
    ])
  })

  it('retries only the people who could not be added', async () => {
    await openPanel()
    await toggle().trigger('click')
    vi.mocked(organizationApi.addMember).mockImplementation(async (_org, id) => {
      if (id === 'cat') throw new Error('offline')
    })
    vi.mocked(organizationApi.getMembers).mockResolvedValue([member('ann'), member('bob')] as never)
    await addButton().trigger('click')
    await flushPromises()

    vi.mocked(organizationApi.addMember).mockClear()
    await addButton().trigger('click')
    await flushPromises()
    expect(vi.mocked(organizationApi.addMember).mock.calls).toEqual([['o1', 'cat']])
  })
})
