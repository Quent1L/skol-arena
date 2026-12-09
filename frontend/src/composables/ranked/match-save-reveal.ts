import { ref } from 'vue'
import type { MmrAnimationWsPayload } from '@skol-arena/shared'
import { onWsEvent } from '@/composables/notification/notification.socket'

/** A ranked match the user just saved and played in: its MMR reveal is on its way. */
export interface ExpectedReveal {
  tournamentId: string
  matchId: string
  /** The reveal itself, once the server sent it. */
  event: MmrAnimationWsPayload | null
}

/**
 * Module-level so the tournament page opens the reveal card the moment the save lands,
 * before the server has computed anything, and the page transition steps aside for it.
 */
export const expectedReveal = ref<ExpectedReveal | null>(null)

// shortcut: gives up after 10 s (stuck worker); the reveal then comes from the
// pending events on the next visit, as before.
const GIVE_UP_MS = 10_000

export function preloadReveal(): void {
  void import('@/components/ranked/MmrRevealAnimation.vue')
}

/**
 * Starts listening before the save: the server can send the reveal before the save's
 * own answer is read. `expect` keeps it for the match saved, `cancel` drops it all.
 */
export function listenForReveal(tournamentId: string) {
  const received: MmrAnimationWsPayload[] = []
  let savedMatchId: string | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  const off = onWsEvent<MmrAnimationWsPayload>('mmr_animation', (payload) => {
    if (payload.tournamentId !== tournamentId) return
    const expected = expectedReveal.value
    if (savedMatchId === null) received.push(payload)
    else if (expected?.matchId === payload.matchId) {
      expectedReveal.value = { ...expected, event: payload }
      off()
    }
  })
  const cancel = () => {
    off()
    clearTimeout(timer)
    // Only this save's expectation: a later save may have replaced it.
    if (savedMatchId && expectedReveal.value?.matchId === savedMatchId) expectedReveal.value = null
  }
  const expect = (matchId: string) => {
    savedMatchId = matchId
    const event = received.find((e) => e.matchId === matchId) ?? null
    expectedReveal.value = { tournamentId, matchId, event }
    if (event) off()
    timer = setTimeout(cancel, GIVE_UP_MS)
  }
  return { expect, cancel }
}

/** The tournament page took the reveal over (or no longer waits for it). */
export function clearExpectedReveal(): void {
  expectedReveal.value = null
}
