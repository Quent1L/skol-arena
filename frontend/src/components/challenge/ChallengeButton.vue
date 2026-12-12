<template>
  <ActionTile
    icon="fa-solid fa-khanda"
    icon-class="bg-tertiary-container text-tertiary"
    :title="t('challengeButton.title', { name: player.displayName })"
    :description="blockedLabel ?? t('challengeButton.description')"
    :disabled="!!blockedLabel"
    :description-test="blockedLabel ? 'challenge-blocked' : undefined"
    :to="{
      name: 'create-challenge',
      params: { id: player.tournamentId },
      query: { opponentId: player.id },
    }"
    data-test="challenge-button"
  />
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ChallengeBlocker } from '@skol-arena/shared/types/index'
import ActionTile from '@/components/ui/ActionTile.vue'

/** "Challenge" entry point on a profile (spec §9.1): says why it is disabled. */
const props = defineProps<{
  /** The player to challenge, in the season challenged in. */
  player: { id: string; tournamentId: string; displayName: string }
  blockers?: ChallengeBlocker[]
}>()

const { t } = useI18n()

const blockedLabel = computed(() => {
  const first = props.blockers?.[0]
  return first ? t(`challengeBlocker.${first}`) : null
})
</script>
