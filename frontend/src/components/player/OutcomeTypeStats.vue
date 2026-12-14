<template>
  <div class="rounded-2xl bg-surface-container-low border border-outline-variant p-4">
    <div class="font-label text-sm font-semibold text-white/85 mb-3">
      {{ t('outcomeTypeStats.title') }}
    </div>
    <div class="space-y-2">
      <div
        v-for="s in stats"
        :key="s.outcomeTypeId"
        class="flex items-center justify-between py-1.5 border-b border-outline-variant last:border-0"
      >
        <span class="text-sm text-highlighted">{{ s.outcomeTypeName }}</span>
        <div class="flex items-center gap-2 text-xs shrink-0">
          <span class="text-match-win">{{ s.wins }}{{ t('outcomeTypeStats.winSuffix') }}</span>
          <span v-if="s.draws" class="text-muted"
            >{{ s.draws }}{{ t('outcomeTypeStats.drawSuffix') }}</span
          >
          <span class="text-match-loss">{{ s.losses }}{{ t('outcomeTypeStats.lossSuffix') }}</span>
          <span class="text-muted tabular-nums w-10 text-right">{{ s.winRate }}%</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { PlayerOutcomeTypeStat } from '@skol-arena/shared/types/index'

defineProps<{
  stats: PlayerOutcomeTypeStat[]
}>()

const { t } = useI18n()
</script>
