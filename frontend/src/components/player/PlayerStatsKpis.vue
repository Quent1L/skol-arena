<template>
  <div class="space-y-3">
    <div class="grid grid-cols-3 gap-3">
      <div
        class="rounded-xl p-3 text-center bg-surface-container-low border border-outline-variant"
      >
        <div class="text-xl font-extrabold text-white">{{ stats.totalMatches }}</div>
        <div class="text-xs text-muted mt-0.5">{{ t('playerDetailView.matches') }}</div>
      </div>
      <div
        class="rounded-xl p-3 text-center bg-surface-container-low border border-outline-variant"
      >
        <div class="text-xl font-extrabold text-white">{{ stats.winRate }}%</div>
        <div class="text-xs text-muted mt-0.5">{{ t('playerDetailView.winrate') }}</div>
      </div>
      <div
        class="rounded-xl p-3 text-center bg-surface-container-low border border-outline-variant"
      >
        <div class="text-xl font-extrabold">
          <span class="text-match-win">{{ stats.wins }}</span>
          <span class="text-muted text-base mx-0.5">/</span>
          <span class="text-muted">{{ stats.draws }}</span>
          <span class="text-muted text-base mx-0.5">/</span>
          <span class="text-match-loss">{{ stats.losses }}</span>
        </div>
        <div class="text-xs text-muted mt-0.5">{{ t('playerDetailView.wldLabel') }}</div>
      </div>
    </div>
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

/** Matches, win rate, W/D/L and average score of a player in one competition. */
defineProps<{ stats: PlayerDetailStats }>()
const { t } = useI18n()
</script>
