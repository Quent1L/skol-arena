<template>
  <div class="flex flex-col items-center gap-1.5" data-test="challenge-series-progress">
    <div class="flex items-center gap-3 text-xs font-semibold text-muted">
      <i class="fa-solid fa-khanda text-tertiary" aria-hidden="true" />
      {{ t('challengeSeriesProgress.title', { format: formatLabel(series.format) }) }}
    </div>
    <div class="flex items-center gap-3" :aria-label="scoreLabel" role="img">
      <ChallengePips :wins="series.myWins" :total="series.winsToDecide" aria-hidden="true" />
      <span class="h-4 w-px bg-surface-container-highest" aria-hidden="true" />
      <ChallengePips
        :wins="series.opponentWins"
        :total="series.winsToDecide"
        won-class="bg-match-loss"
        aria-hidden="true"
      />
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
import ChallengePips from '@/components/challenge/ChallengePips.vue'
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
