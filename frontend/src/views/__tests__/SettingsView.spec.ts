import { afterEach, describe, it, expect, beforeEach, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithUi } from '@/test-support/mount'
import SettingsView from '@/views/SettingsView.vue'
import { useAuth } from '@/composables/useAuth'
import { userApi } from '@/composables/user/user.api'
import { makeAuthMock, type AuthMockState } from '@/test-support/mock-modules'

vi.mock('vue-i18n', async () => (await import('@/test-support/mock-modules')).i18nEchoMock())
vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-router')>()),
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
}))
vi.mock('@/composables/useAuth', () => ({ useAuth: vi.fn() }))
vi.mock('@/composables/useLocale', async () => {
  const { ref } = await import('vue')
  return {
    useLocale: () => ({
      currentLocale: ref('fr'),
      availableLocales: [{ code: 'fr', label: 'Français', flag: '🇫🇷' }],
      setLocale: vi.fn(),
    }),
  }
})
vi.mock('@/composables/user/user.api', () => ({ userApi: { me: vi.fn(), updateProfile: vi.fn() } }))
vi.mock('@/composables/notification/notification.push', () => ({
  useNotificationPush: () => ({ enablePush: vi.fn(), disablePush: vi.fn() }),
}))
vi.mock('@/composables/pwa/pwa.install', () => ({
  usePWAInstall: () => ({
    isInstalled: { value: false },
    isIOS: { value: false },
    canInstall: { value: false },
    showIOSInstructions: { value: false },
    triggerInstall: vi.fn(),
  }),
}))
const invitation = vi.hoisted(() => ({ joinOrganization: vi.fn(), validateCode: vi.fn() }))
vi.mock('@/composables/invitation/invitation.service', () => ({
  useInvitationService: () => invitation,
}))

const viewport = vi.hoisted(() => ({ isMobile: { value: false } }))
vi.mock('@/composables/useViewport', async () => {
  const { ref } = await import('vue')
  const isMobile = ref(false)
  viewport.isMobile = isMobile
  return { useViewport: () => ({ isMobile }) }
})

const state: AuthMockState = {
  user: { id: 'u1', email: 'sso@example.com' },
  role: 'player',
  initialized: true,
}

function mountWith(providers: string[]) {
  const auth = makeAuthMock(state)
  auth.listAuthProviders = vi.fn(async () => providers)
  vi.mocked(useAuth).mockReturnValue(auth as never)
  return { auth, wrapper: mountWithUi(SettingsView, { global: { stubs: { AvatarEditor: true } } }) }
}

describe('SettingsView account section', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(userApi.me).mockResolvedValue({
      id: 'u1',
      displayName: 'Alice',
      shortName: 'ALI',
      betterAuth: { email: 'sso@example.com' },
    } as never)
  })

  it('offers the change-password flow when a native password exists', async () => {
    const { wrapper } = mountWith(['credential'])
    await flushPromises()

    expect(wrapper.text()).toContain('settings.account.changePassword')
    expect(wrapper.text()).not.toContain('settings.account.ssoOnlyNotice')
  })

  it('replaces it with the email flow for an SSO-only account', async () => {
    const { wrapper } = mountWith(['keycloak'])
    await flushPromises()

    expect(wrapper.text()).toContain('settings.account.ssoOnlyNotice')
    expect(wrapper.text()).toContain('settings.account.setPassword')
    expect(wrapper.text()).not.toContain('settings.account.changePassword')
  })

  it('mails a reset link to the signed-in address', async () => {
    const { auth, wrapper } = mountWith(['keycloak'])
    await flushPromises()

    const button = wrapper.findAll('button').find((b) => b.text().includes('setPassword'))
    await button?.trigger('click')
    await flushPromises()

    expect(auth.requestPasswordReset).toHaveBeenCalledWith('sso@example.com')
    expect(wrapper.text()).toContain('settings.account.setPasswordSent')
  })

  it('keeps the change-password flow when the provider lookup fails', async () => {
    const auth = makeAuthMock(state)
    auth.listAuthProviders = vi.fn(async () => {
      throw new Error('offline')
    })
    vi.mocked(useAuth).mockReturnValue(auth as never)

    const wrapper = mountWithUi(SettingsView, { global: { stubs: { AvatarEditor: true } } })
    await flushPromises()

    expect(wrapper.text()).toContain('settings.account.changePassword')
  })
})

describe('SettingsView appearance section', () => {
  afterEach(() => vi.restoreAllMocks())
  beforeEach(() => {
    vi.mocked(userApi.me).mockResolvedValue({ betterAuth: {} } as never)
  })

  it('is left out on desktop, which has no bottom nav', () => {
    viewport.isMobile.value = false
    const { wrapper } = mountWith(['credential'])
    expect(wrapper.find('[data-testid="appearance-section"]').exists()).toBe(false)
  })

  it('hides the level once the transparency is off', async () => {
    viewport.isMobile.value = true
    const { wrapper } = mountWith(['credential'])
    expect(wrapper.find('[data-testid="transparency-level"]').exists()).toBe(true)

    await wrapper.find('[data-testid="transparency-switch"]').trigger('click')
    expect(wrapper.find('[data-testid="transparency-level"]').exists()).toBe(false)
  })
})

describe('SettingsView groups section', () => {
  const me = (names?: string[]) =>
    ({ betterAuth: {}, organizations: names?.map((name) => ({ id: name, name })) }) as never

  it('lists the groups of the user', async () => {
    vi.mocked(userApi.me).mockResolvedValue(me(['Club A', 'Club B']))
    const { wrapper } = mountWith(['credential'])
    await flushPromises()

    const groups = wrapper.find('[data-testid="my-groups"]')
    expect(groups.findAll('li').map((li) => li.text())).toEqual(['Club A', 'Club B'])
    expect(groups.text()).not.toContain('settings.groups.none')
  })

  it('says so when the user is in none', async () => {
    vi.mocked(userApi.me).mockResolvedValue(me([]))
    const { wrapper } = mountWith(['credential'])
    await flushPromises()

    expect(wrapper.find('[data-testid="my-groups"]').text()).toContain('settings.groups.none')
  })

  it('claims nothing when the load fails', async () => {
    vi.mocked(userApi.me).mockRejectedValue(new Error('offline'))
    const { wrapper } = mountWith(['credential'])
    await flushPromises()

    expect(wrapper.find('[data-testid="my-groups"]').exists()).toBe(false)
  })

  it('shows a group as soon as it is joined', async () => {
    vi.useFakeTimers()
    try {
      vi.mocked(userApi.me).mockResolvedValue(me([]))
      invitation.validateCode.mockResolvedValue({
        organizationId: 'o1',
        organizationName: 'Club A',
      })
      invitation.joinOrganization.mockResolvedValue({ organizationName: 'Club A' })
      const { wrapper } = mountWith(['credential'])
      await flushPromises()

      const button = (root: ParentNode) =>
        [...root.querySelectorAll('button')].find((b) => b.textContent?.includes('common.join'))!
      button(wrapper.element as Element).click()
      await flushPromises()
      const input = document.querySelector<HTMLInputElement>('#org-code')!
      input.value = 'tigre-riviere-soleil-lune'
      input.dispatchEvent(new Event('input', { bubbles: true }))
      await vi.advanceTimersByTimeAsync(600)

      vi.mocked(userApi.me).mockResolvedValue(me(['Club A']))
      button(document.querySelector('[role="dialog"]')!).click()
      await flushPromises()

      expect(invitation.joinOrganization).toHaveBeenCalledWith('tigre-riviere-soleil-lune')
      expect(wrapper.find('[data-testid="my-groups"]').text()).toContain('Club A')
    } finally {
      vi.useRealTimers()
    }
  })
})
