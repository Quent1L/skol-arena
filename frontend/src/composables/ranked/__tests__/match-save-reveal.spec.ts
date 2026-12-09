import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import type { MmrAnimationWsPayload } from '@skol-arena/shared'

const handlers = new Set<(data: unknown) => void>()
vi.mock('@/composables/notification/notification.socket', () => ({
  onWsEvent: (_event: string, handler: (data: unknown) => void) => {
    handlers.add(handler)
    return () => handlers.delete(handler)
  },
}))

const { expectedReveal, listenForReveal } = await import('../match-save-reveal')

const send = (matchId: string, tournamentId = 't1') =>
  handlers.forEach((h) => h({ id: `e-${matchId}`, matchId, tournamentId }))
const event = (matchId: string) => ({ id: `e-${matchId}`, matchId, tournamentId: 't1' })

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  vi.useRealTimers()
  expectedReveal.value = null
  handlers.clear()
})

describe('listenForReveal', () => {
  it('keeps a reveal that landed before the save answered', () => {
    const reveal = listenForReveal('t1')
    send('m1')
    reveal.expect('m1')
    expect(expectedReveal.value?.event).toEqual(event('m1') as MmrAnimationWsPayload)
    expect(handlers.size).toBe(0)
  })

  it('fills in the reveal when it lands after the save, ignoring other tournaments', () => {
    const reveal = listenForReveal('t1')
    reveal.expect('m1')
    send('m1', 't2')
    expect(expectedReveal.value).toEqual({ tournamentId: 't1', matchId: 'm1', event: null })
    send('m1')
    expect(expectedReveal.value?.event?.matchId).toBe('m1')
  })

  it('gives up after a while, without clearing a later save', () => {
    const first = listenForReveal('t1')
    first.expect('m1')
    vi.advanceTimersByTime(10_000)
    expect(expectedReveal.value).toBeNull()

    listenForReveal('t1').expect('m2')
    first.cancel()
    expect(expectedReveal.value?.matchId).toBe('m2')
  })
})
