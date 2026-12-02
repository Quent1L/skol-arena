<template>
  <UCheckbox
    v-if="match"
    :model-value="challengeId === match.id"
    :label="
      t('challengeLinkCheckbox.label', {
        format: formatLabel(match.format),
        score: `${match.winsA}-${match.winsB}`,
      })
    "
    data-test="challenge-link"
    @update:model-value="(on) => (challengeId = on ? match!.id : null)"
  />
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ClientChallenge, MatchSideInput } from '@skol-arena/shared/types/index'
import { challengeApi } from '@/composables/challenge/challenge.api'
import { formatLabel, playersOf } from '@/utils/challenge-display'

/**
 * "Counts for the challenge" (spec §5.3): offered, and ticked by default, when the match
 * opposes exactly the sides of an active challenge. Unticked, it is a plain ranked match.
 */
const props = defineProps<{
  tournamentId: string
  sides: MatchSideInput[]
  /** The match date: only a challenge whose window holds it can count the match. */
  playedAt: Date | null
}>()
const challengeId = defineModel<string | null | undefined>('challengeId')

const { t } = useI18n()
const active = ref<ClientChallenge[]>([])

const key = (ids: string[]) => [...ids].sort().join(',')

/** Accepted up to its deadline: the server refuses a match played outside that window. */
function inWindow(c: ClientChallenge): boolean {
  const at = (props.playedAt ?? new Date()).getTime()
  return (
    !!c.acceptedAt &&
    !!c.deadline &&
    at >= new Date(c.acceptedAt).getTime() &&
    at <= new Date(c.deadline).getTime()
  )
}

const match = computed(() => {
  if (props.sides.length !== 2) return null
  const [a, b] = props.sides.map((s) => key(s.playerIds ?? []))
  return (
    active.value.find((c) => {
      if (!inWindow(c)) return false
      const [ca, cb] = [
        key(playersOf(c, 'A').map((p) => p.id)),
        key(playersOf(c, 'B').map((p) => p.id)),
      ]
      return (ca === a && cb === b) || (ca === b && cb === a)
    }) ?? null
  )
})

/**
 * Ticked by default whenever the sides land on a challenge. Runs on mount too: the step is
 * unmounted while the player edits the line-up, and an id kept from other sides would be
 * sent with a match the server refuses. An untick (null) holds while the challenge stays.
 */
watch(
  match,
  (found, previous) => {
    if (!found) challengeId.value = undefined
    else if (challengeId.value === null && previous?.id === found.id) return
    else challengeId.value = found.id
  },
  { immediate: true },
)

onMounted(async () => {
  const ongoing = await challengeApi.list(props.tournamentId, { section: 'ongoing' })
  active.value = ongoing.data.filter((c) => c.status === 'active')
})
</script>
