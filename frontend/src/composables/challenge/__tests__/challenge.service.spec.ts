import { describe, it, expect, vi, beforeEach } from 'vitest'
import { effectScope, ref } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { useChallengeActions, useChallengeSummary } from '../challenge.service'

vi.mock('vue-i18n', () => ({ useI18n: () => ({ t: (key: string) => key }) }))

const toast = { add: vi.fn() }
vi.mock('@/composables/useAppToast', () => ({ useAppToast: () => toast }))

const ws = vi.hoisted(() => ({
  handler: undefined as ((d: unknown) => void) | undefined,
  stop: vi.fn(),
}))
vi.mock('@/composables/notification/notification.socket', () => ({
  onWsEvent: (_e: string, handler: (d: unknown) => void) => {
    ws.handler = handler
    return ws.stop
  },
}))

const api = vi.hoisted(() => ({ summary: vi.fn(), accept: vi.fn(), acceptOnBehalf: vi.fn() }))
vi.mock('../challenge.api', () => ({ challengeApi: api }))

const summary = { enabled: true, toAnswerCount: 2, blockers: [] }

describe('useChallengeSummary', () => {
  beforeEach(() => vi.clearAllMocks())

  it('loads the summary of the tournament and follows it when it changes', async () => {
    api.summary.mockResolvedValue(summary)
    const id = ref<string | null>(null)
    const scope = effectScope()
    const result = scope.run(() => useChallengeSummary(id))!
    await flushPromises()
    expect(api.summary).not.toHaveBeenCalled()

    id.value = 't1'
    await flushPromises()
    expect(result.summary.value).toEqual(summary)

    ws.handler?.({ tournamentId: 't2' })
    ws.handler?.({ tournamentId: 't1' })
    await flushPromises()
    expect(api.summary).toHaveBeenCalledTimes(2)

    scope.stop()
    expect(ws.stop).toHaveBeenCalled()
  })

  it('drops the challenges of a season once another tournament is opened', async () => {
    api.summary.mockResolvedValue(summary)
    const id = ref<string | null>('season')
    const scope = effectScope()
    const result = scope.run(() => useChallengeSummary(id))!
    await flushPromises()
    expect(result.summary.value).toEqual(summary)

    id.value = null
    await flushPromises()
    expect(result.summary.value).toBeNull()
    scope.stop()
  })

  it('ignores a summary that arrives after the season was left', async () => {
    let reply!: (value: unknown) => void
    api.summary.mockReturnValue(new Promise((resolve) => (reply = resolve)))
    const id = ref<string | null>('season')
    const scope = effectScope()
    const result = scope.run(() => useChallengeSummary(id))!

    id.value = null
    await flushPromises()
    reply(summary)
    await flushPromises()
    expect(result.summary.value).toBeNull()
    scope.stop()
  })

  it('falls back to no challenges when the summary is refused', async () => {
    api.summary.mockRejectedValue(new Error('forbidden'))
    const scope = effectScope()
    const result = scope.run(() => useChallengeSummary(ref('t1')))!
    await flushPromises()
    expect(result.summary.value).toBeNull()
    scope.stop()
  })
})

describe('useChallengeActions', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns the updated challenge and toasts the success', async () => {
    api.accept.mockResolvedValue({ id: 'c1' })
    const { act, busy } = useChallengeActions()
    const pending = act({ id: 'c1' }, 'accept')
    expect(busy.value).toBe(true)
    expect(await pending).toEqual({ id: 'c1' })
    expect(busy.value).toBe(false)
    expect(toast.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'success', summary: 'challengeActions.done.accept' }),
    )
  })

  it("returns null and toasts the server's message on a refusal", async () => {
    api.acceptOnBehalf.mockRejectedValue(new Error('Already answered'))
    const { acceptOnBehalf } = useChallengeActions()
    expect(await acceptOnBehalf({ id: 'c1' }, 'bob')).toBeNull()
    expect(api.acceptOnBehalf).toHaveBeenCalledWith('c1', 'bob')
    expect(toast.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'error', detail: 'Already answered' }),
    )
  })
})
