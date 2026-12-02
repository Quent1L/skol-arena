<template>
  <UButton
    v-if="compact"
    icon="i-fa7-solid:khanda"
    size="xs"
    variant="ghost"
    color="warning"
    :aria-label="t('challengeButton.label')"
    data-test="challenge-button"
    @click.stop.prevent="openChallenge(player)"
  />
  <div v-else class="flex flex-col items-start gap-1">
    <UButton
      icon="i-fa7-solid:khanda"
      variant="soft"
      color="warning"
      :label="t('challengeButton.label')"
      :disabled="!!blockedLabel"
      data-test="challenge-button"
      @click="openChallenge(player)"
    />
    <span v-if="blockedLabel" class="text-xs text-muted" data-test="challenge-blocked">{{
      blockedLabel
    }}</span>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ChallengeBlocker } from '@skol-arena/shared/types/index'
import {
  useChallengeDialog,
  type ChallengeTarget,
} from '@/composables/challenge/useChallengeDialog'

/**
 * "Challenge" entry point (spec §9.1). The full button says why it is disabled; the compact
 * one, in the leaderboard rows, always opens the dialog, which lists what blocks the challenge.
 */
const props = defineProps<{
  player: ChallengeTarget
  blockers?: ChallengeBlocker[]
  compact?: boolean
}>()

const { t } = useI18n()
const { openChallenge } = useChallengeDialog()

const blockedLabel = computed(() => {
  const first = props.blockers?.[0]
  return first ? t(`challengeBlocker.${first}`) : null
})
</script>
