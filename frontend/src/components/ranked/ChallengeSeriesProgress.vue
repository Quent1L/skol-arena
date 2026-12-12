<template>
  <div class="flex flex-col items-center gap-1.5" data-test="challenge-series-progress">
    <div class="flex items-center gap-3 text-xs font-semibold text-muted">
      <i class="fa-solid fa-khanda text-tertiary" aria-hidden="true" />
      {{ t('challengeSeriesProgress.title', { format: formatLabel(series.format) }) }}
    </div>
    <div class="flex items-center gap-3" :aria-label="scoreLabel" role="img">
      <span class="flex gap-1" aria-hidden="true">
        <span
          v-for="i in series.winsToDecide"
          :key="`me-${i}`"
          class="size-2.5 rounded-full"
          :class="i <= series.myWins ? 'bg-match-win' : 'bg-surface-container-highest'"
        />
      </span>
      <span
        class="font-mono text-sm font-extrabold tabular-nums text-highlighted"
        aria-hidden="true"
      >
        {{ series.myWins }} – {{ series.opponentWins }}
      </span>
      <span class="flex gap-1" aria-hidden="true">
        <span
          v-for="i in series.winsToDecide"
          :key="`them-${i}`"
          class="size-2.5 rounded-full"
          :class="i <= series.opponentWins ? 'bg-match-loss' : 'bg-surface-container-highest'"
        />
      </span>
    </div>
    <div class="text-xs font-semibold" :class="outcome.class" data-test="challenge-series-outcome">
      {{ outcome.label }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ChallengeSeriesSnapshot } from '@skol-arena/shared/types/index'
import { formatLabel } from '@/utils/challenge-display'

/** Where the challenge series stands after this match, and what is left to win it. */
const props = defineProps<{ series: ChallengeSeriesSnapshot }>()

const { t } = useI18n()

const scoreLabel = computed(() =>
  t('challengeSeriesProgress.score', {
    mine: props.series.myWins,
    theirs: props.series.opponentWins,
  }),
)

const outcome = computed(() => {
  const { myWins, opponentWins, winsToDecide } = props.series
  if (myWins >= winsToDecide)
    return { label: t('challengeSeriesProgress.won'), class: 'text-match-win' }
  if (opponentWins >= winsToDecide)
    return { label: t('challengeSeriesProgress.lost'), class: 'text-match-loss' }
  const left = winsToDecide - myWins
  return { label: t('challengeSeriesProgress.toGo', { n: left }, left), class: 'text-muted' }
})
</script>
