import { ref } from 'vue'

export interface ChallengeTarget {
  /** Omitted for a challenge started from the list: the opponent is picked in the dialog. */
  id?: string
  displayName?: string
  /** The season challenged in: a kept-alive page of another season must not open it. */
  tournamentId: string
}

// One challenge dialog per page, opened from wherever a "Challenge" button sits.
const target = ref<ChallengeTarget | null>(null)

export function useChallengeDialog() {
  return {
    target,
    openChallenge: (player: ChallengeTarget) => (target.value = player),
    closeChallenge: () => (target.value = null),
  }
}
