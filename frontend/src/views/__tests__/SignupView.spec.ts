import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ref } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { mountWithUi } from '@/test-support/mount'
import SignupView from '@/views/SignupView.vue'
import type { AppConfig } from '@skol-arena/shared/types/index'

const push = vi.fn()
const query: Record<string, string> = {}
const config = ref<Partial<AppConfig> | null>(null)

vi.mock('vue-i18n', async () => (await import('@/test-support/mock-modules')).i18nEchoMock())
vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-router')>()),
  useRouter: () => ({ push, replace: vi.fn() }),
  useRoute: () => ({ query }),
}))
vi.mock('@/composables/config/config.service', () => ({ useConfigService: () => ({ config }) }))
vi.mock('@/composables/invitation/invitation.service', () => ({
  useInvitationService: () => ({ validateCode: vi.fn() }),
}))
vi.mock('@/lib/auth-client', () => ({ authClient: { signIn: { oauth2: vi.fn() } } }))

const emailButton = (wrapper: ReturnType<typeof mountWithUi>) =>
  wrapper.findAll('button').find((b) => b.text().includes('signupView.emailPasswordButton'))

describe('SignupView', () => {
  beforeEach(() => {
    delete query.native
    delete query.login
    push.mockClear()
    // Open sign-up with no code typed: the method choice shows straight away.
    config.value = {
      auth: {
        emailPassword: { enabled: false },
        oidc: [{ id: 'keycloak', label: 'Keycloak' }],
        keycloak: { enabled: false, clientId: null, issuer: null, realm: null, loginLabel: null },
        invitationRequired: false,
      },
    }
  })

  it('offers only SSO when the native form is hidden', async () => {
    const wrapper = mountWithUi(SignupView)
    await flushPromises()
    expect(emailButton(wrapper)).toBeUndefined()
  })

  it('offers the native sign-up under ?native=true and keeps the flag', async () => {
    query.native = 'true'
    const wrapper = mountWithUi(SignupView)
    await flushPromises()
    await emailButton(wrapper)!.trigger('click')
    expect(push).toHaveBeenCalledWith({ path: '/register', query: { native: 'true' } })
  })

  it('takes ?login=native from a shared invitation link', async () => {
    query.login = 'native'
    const wrapper = mountWithUi(SignupView)
    await flushPromises()
    await emailButton(wrapper)!.trigger('click')
    expect(push).toHaveBeenCalledWith({ path: '/register', query: { native: 'true' } })
  })
})
