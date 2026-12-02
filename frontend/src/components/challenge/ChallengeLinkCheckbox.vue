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
const props = defineProps<{ tournamentId: string; sides: MatchSideInput[] }>()
const challengeId = defineModel<string | null | undefined>('challengeId')

const { t } = useI18n()
const active = ref<ClientChallenge[]>([])

const key = (ids: string[]) => [...ids].sort().join(',')

const match = computed(() => {
  if (props.sides.length !== 2) return null
  const [a, b] = props.sides.map((s) => key(s.playerIds ?? []))
  return (
    active.value.find((c) => {
      const [ca, cb] = [
        key(playersOf(c, 'A').map((p) => p.id)),
        key(playersOf(c, 'B').map((p) => p.id)),
      ]
      return (ca === a && cb === b) || (ca === b && cb === a)
    }) ?? null
  )
})

// Ticked by default the first time a challenge matches; the player's choice is kept after.
watch(match, (found) => {
  if (!found) challengeId.value = undefined
  else if (challengeId.value === undefined) challengeId.value = found.id
})

onMounted(async () => {
  const ongoing = await challengeApi.list(props.tournamentId, { section: 'ongoing' })
  active.value = ongoing.data.filter((c) => c.status === 'active')
})
</script>
