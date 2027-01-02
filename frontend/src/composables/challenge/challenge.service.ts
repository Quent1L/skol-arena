import { computed, onScopeDispose, ref, shallowRef, watch, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type {
  ChallengeAvailability,
  ChallengeBlocker,
  ChallengeDetail,
  ChallengeSummary,
  ClientChallenge,
} from '@skol-arena/shared/types/index'
import { useAppToast } from '@/composables/useAppToast'
import { onWsEvent } from '@/composables/notification/notification.socket'
import { challengeApi } from './challenge.api'

/** Runs `handler` whenever a challenge of the tournament changes on the server. */
export function onChallengesUpdated(tournamentId: () => string, handler: () => void): void {
  const stop = onWsEvent<{ tournamentId?: string }>('challenges_updated', (data) => {
    if (data?.tournamentId === tournamentId()) handler()
  })
  onScopeDispose(stop)
}

/**
 * Data belonging to one season, emptied as soon as the season changes: a bracket opened
 * after a ranked season must not inherit its challenges, nor a reply that lands late.
 */
function useSeasonData<T>(
  tournamentId: Ref<string | null | undefined>,
  load: (id: string) => Promise<T>,
) {
  const data = shallowRef<T | null>(null)

  async function refresh() {
    const id = tournamentId.value
    if (!id) return
    let loaded: T | null = null
    try {
      loaded = await load(id)
    } catch {
      // A visitor without access simply sees no challenges.
    }
    if (tournamentId.value === id) data.value = loaded
  }

  watch(
    tournamentId,
    () => {
      data.value = null
      return refresh()
    },
    { immediate: true },
  )
  onChallengesUpdated(() => tournamentId.value ?? '', refresh)
  return { data, refresh }
}

/**
 * The viewer's challenge state in a season: whether challenges are on, the invitations
 * waiting for an answer (the Matches tab badge) and what blocks a new challenge.
 */
export function useChallengeSummary(tournamentId: Ref<string | null | undefined>) {
  const { data: summary, refresh } = useSeasonData<ChallengeSummary>(tournamentId, (id) =>
    challengeApi.summary(id),
  )
  return { summary, refresh }
}

/**
 * Who cannot be put in a new challenge right now (too many in progress, still in
 * placement), and who cannot send one (weekly one used, one awaiting answers), keyed by
 * player id. Empty while unknown.
 */
export function useChallengeAvailability(tournamentId: Ref<string | null | undefined>) {
  const { data: availability, refresh } = useSeasonData<ChallengeAvailability>(tournamentId, (id) =>
    challengeApi.availability(id),
  )

  const byId = (list: ChallengeAvailability['players'] = []): Record<string, ChallengeBlocker[]> =>
    Object.fromEntries(list.map((p) => [p.id, p.blockers]))
  const blockersById = computed(() => byId(availability.value?.players))
  const challengerBlockersById = computed(() => byId(availability.value?.challengers))

  return { blockersById, challengerBlockersById, refresh }
}

type Action = 'accept' | 'decline' | 'withdraw' | 'cancel'

/** Challenge writes, each reported by a toast. Resolves to the updated challenge, or null. */
export function useChallengeActions() {
  const toast = useAppToast()
  const { t } = useI18n()
  const busy = ref(false)

  async function run(
    action: () => Promise<ChallengeDetail>,
    successKey: string,
  ): Promise<ChallengeDetail | null> {
    busy.value = true
    try {
      const result = await action()
      toast.add({ severity: 'success', summary: t(successKey), life: 3000 })
      return result
    } catch (err) {
      const detail = err instanceof Error ? err.message : t('common.error')
      toast.add({ severity: 'error', summary: t('common.error'), detail, life: 5000 })
      return null
    } finally {
      busy.value = false
    }
  }

  const act = (challenge: Pick<ClientChallenge, 'id'>, action: Action) =>
    run(() => challengeApi[action](challenge.id), `challengeActions.done.${action}`)

  const acceptOnBehalf = (challenge: Pick<ClientChallenge, 'id'>, playerId: string) =>
    run(() => challengeApi.acceptOnBehalf(challenge.id, playerId), 'challengeActions.done.accept')

  return { busy, act, acceptOnBehalf, run }
}

/**
 * Invitations waiting for the viewer's answer across several seasons, soonest to lapse
 * first. A season that fails to answer is left out rather than hiding the others.
 */
export async function listChallengesToAnswer(tournamentIds: string[]): Promise<ClientChallenge[]> {
  const pages = await Promise.allSettled(
    tournamentIds.map((id) => challengeApi.list(id, { section: 'to_answer' })),
  )
  return pages
    .flatMap((page) => (page.status === 'fulfilled' ? page.value.data : []))
    .sort((a, b) => a.respondBy.getTime() - b.respondBy.getTime())
}
