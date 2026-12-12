<template>
  <div class="space-y-3">
    <WinRateTile
      class="bg-surface-container-low border border-outline-variant"
      :win-rate="stats.winRate"
      :wins="stats.wins"
      :draws="stats.draws"
      :losses="stats.losses"
      :matches="stats.totalMatches"
    />
    <div
      v-if="stats.averageScore > 0"
      class="rounded-xl p-3 text-center bg-surface-container-low border border-outline-variant"
    >
      <div class="text-xl font-extrabold text-white">{{ stats.averageScore }}</div>
      <div class="text-xs text-muted mt-0.5">{{ t('playerDetailView.avgScore') }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { PlayerDetailStats } from '@skol-arena/shared/types/index'
import WinRateTile from './WinRateTile.vue'

/** Matches, win rate, W/D/L and average score of a player in one competition. */
defineProps<{ stats: PlayerDetailStats }>()
const { t } = useI18n()
</script>
