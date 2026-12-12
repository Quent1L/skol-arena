<template>
  <div class="rounded-xl p-3 text-center" data-test="win-rate-tile">
    <div
      class="text-2xl font-extrabold tabular-nums"
      :class="matches > 0 ? winRateClass(winRate) : 'text-muted'"
    >
      {{ winRate }}%
    </div>
    <div class="text-xs text-muted mt-0.5">{{ t('winRateTile.winRate') }}</div>
    <div class="mt-1.5 text-sm font-bold tabular-nums">
      <span class="text-match-win">{{ wins }}{{ t('winRateTile.winsShort') }}</span>
      <template v-if="showDraws || draws > 0">
        <span class="text-muted mx-1">/</span>
        <span class="text-default">{{ draws }}{{ t('winRateTile.drawsShort') }}</span>
      </template>
      <span class="text-muted mx-1">/</span>
      <span class="text-match-loss">{{ losses }}{{ t('winRateTile.lossesShort') }}</span>
      <span class="text-muted font-normal whitespace-nowrap">
        · {{ t('winRateTile.matchCount', matches) }}</span
      >
    </div>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { winRateClass } from '@/utils/win-rate-style'

/** A record in one tile: the win rate, and the wins, losses and matches it comes from. */
withDefaults(
  defineProps<{
    winRate: number
    wins: number
    losses: number
    matches: number
    draws?: number
    /** Draws are possible here: shows them even at zero. */
    showDraws?: boolean
  }>(),
  { draws: 0 },
)
const { t } = useI18n()
</script>
