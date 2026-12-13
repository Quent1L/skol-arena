import { describe, it, expect, vi, beforeEach } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { defineComponent } from 'vue'
import { mountWithUi } from '@/test-support/mount'
import CreateChallengeView from '../CreateChallengeView.vue'

vi.mock('vue-i18n', async () => (await import('@/test-support/mock-modules')).i18nEchoMock())
const route = vi.hoisted(() => ({ params: { id: 't1' }, query: {} as Record<string, string> }))
const replace = vi.hoisted(() => vi.fn())
vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-router')>()),
  useRoute: () => route,
  useRouter: () => ({ replace, back: vi.fn() }),
}))
vi.mock('@/composables/useAppToast', () => ({ useAppToast: () => ({ add: vi.fn() }) }))
vi.mock('@/composables/notification/notification.socket', () => ({ onWsEvent: () => () => {} }))
vi.mock('@/composables/useAuth', () => ({ useAuth: () => ({ appUser: { value: { id: 'ann' } } }) }))
vi.mock('@/composables/tournament/tournament.api', () => ({
  tournamentApi: { getById: vi.fn(async () => ({ maxTeamSize: 2 })) },
}))
vi.mock('@/composables/participant.api', () => ({
  participantApi: {
    getTournamentParticipants: vi.fn(async () =>
      ['ann', 'bob', 'cid', 'dan'].map((id) => ({ userId: id, user: { displayName: id } })),
    ),
  },
}))
const api = vi.hoisted(() => ({
  availability: vi.fn(),
  create: vi.fn(),
}))
vi.mock('@/composables/challenge/challenge.api', () => ({ challengeApi: api }))

// The steps are the match form's own: only what the page hands them is checked here.
const stub = (name: string, props: string[]) =>
  defineComponent({ name, props, template: '<div />' })
const stubs = {
  ParticipantsStep: stub('ParticipantsStep', ['allPlayerIds', 'lockedIds', 'disabledReasons']),
  CompositionStep: stub('CompositionStep', ['sides', 'allPlayerIds']),
  ChallengeTermsStep: stub('ChallengeTermsStep', [
    'opponentIds',
    'partnerId',
    'challengerId',
    'sendable',
  ]),
}

async function mountView() {
  const wrapper = mountWithUi(CreateChallengeView, { global: { stubs } })
  await flushPromises()
  return wrapper
}
const button = (wrapper: Awaited<ReturnType<typeof mountView>>, test: string) =>
  wrapper.find(`[data-test="${test}"]`)

describe('CreateChallengeView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    route.query = {}
    api.availability.mockResolvedValue({
      players: [
        { id: 'cid', blockers: ['too_many_active'] },
        { id: 'ann', blockers: ['too_many_active'] },
      ],
    })
    api.create.mockResolvedValue({ id: 'c9' })
  })

  it('starts from me, locked, with the preset opponent, and greys out who is unavailable', async () => {
    route.query = { opponentId: 'bob' }
    const step = (await mountView()).findComponent({ name: 'ParticipantsStep' })
    expect(step.props('allPlayerIds')).toEqual(['ann', 'bob'])
    expect(step.props('lockedIds')).toEqual(['ann'])
    // My own blockers are the terms step's to explain, not a reason to grey myself out.
    expect(step.props('disabledReasons')).toEqual({ cid: 'challengeBlocker.too_many_active' })
  })

  it('refuses uneven sides', async () => {
    const wrapper = await mountView()
    await wrapper
      .findComponent({ name: 'ParticipantsStep' })
      .vm.$emit('update:allPlayerIds', ['ann', 'bob', 'cid'])
    expect(button(wrapper, 'challenge-uneven').exists()).toBe(true)
    expect(button(wrapper, 'challenge-next').attributes('disabled')).toBeDefined()
  })

  it('1v1: goes straight to the terms and sends the challenge', async () => {
    route.query = { opponentId: 'bob' }
    const wrapper = await mountView()
    await button(wrapper, 'challenge-next').trigger('click')
    const terms = wrapper.findComponent({ name: 'ChallengeTermsStep' })
    expect(terms.props('opponentIds')).toEqual(['bob'])
    expect(terms.props('partnerId')).toBeUndefined()

    await terms.vm.$emit('update:sendable', true)
    await button(wrapper, 'challenge-send').trigger('click')
    await flushPromises()
    expect(api.create).toHaveBeenCalledWith(
      't1',
      expect.objectContaining({ opponentIds: ['bob'], partnerId: null }),
    )
    expect(replace).toHaveBeenCalledWith({
      name: 'challenge-detail',
      params: { id: 't1', challengeId: 'c9' },
    })
  })

  it('2v2: my partner is whoever the composition puts on my side', async () => {
    const wrapper = await mountView()
    await wrapper
      .findComponent({ name: 'ParticipantsStep' })
      .vm.$emit('update:allPlayerIds', ['ann', 'bob', 'cid', 'dan'])
    await button(wrapper, 'challenge-next').trigger('click')
    await wrapper.findComponent({ name: 'CompositionStep' }).vm.$emit('update:sides', [
      { position: 1, playerIds: ['bob', 'cid'] },
      { position: 2, playerIds: ['dan', 'ann'] },
    ])
    await button(wrapper, 'challenge-next').trigger('click')
    const terms = wrapper.findComponent({ name: 'ChallengeTermsStep' })
    expect(terms.props('opponentIds')).toEqual(['bob', 'cid'])
    expect(terms.props('partnerId')).toBe('dan')
  })

  it('for others: an admin names the challenger, then can swap them', async () => {
    route.query = { forOthers: '1' }
    const wrapper = await mountView()
    const participants = () => wrapper.findComponent({ name: 'ParticipantsStep' })
    expect(participants().exists()).toBe(false)
    expect(button(wrapper, 'challenge-next').attributes('disabled')).toBeDefined()

    const select = wrapper.findComponent({ name: 'SelectMenu' })
    const blocked = (select.props('items') as { id: string; disabled?: boolean }[]).filter(
      (p) => p.disabled,
    )
    expect(blocked.map((p) => p.id)).toEqual(['ann', 'cid'])
    await select.vm.$emit('update:modelValue', 'bob')
    await participants().vm.$emit('update:allPlayerIds', ['bob', 'cid'])
    await select.vm.$emit('update:modelValue', 'dan')
    expect(participants().props('allPlayerIds')).toEqual(['dan', 'cid'])
    expect(participants().props('lockedIds')).toEqual(['dan'])

    await button(wrapper, 'challenge-next').trigger('click')
    const terms = wrapper.findComponent({ name: 'ChallengeTermsStep' })
    expect(terms.props('challengerId')).toBe('dan')
    await terms.vm.$emit('update:sendable', true)
    await button(wrapper, 'challenge-send').trigger('click')
    await flushPromises()
    expect(api.create).toHaveBeenCalledWith(
      't1',
      expect.objectContaining({ challengerId: 'dan', opponentIds: ['cid'], partnerId: null }),
    )
  })
})
