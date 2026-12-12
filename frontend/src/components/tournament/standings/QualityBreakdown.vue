<template>
  <div class="p-3 min-w-[260px]">
    <p class="font-semibold text-sm mb-2 text-highlighted">
      {{ entry.name }} — {{ t('standingsTable.victoryQualityLabel') }}
    </p>
    <div v-if="entry.victoryQualityBreakdown.length > 0" class="text-sm text-default">
      <div
        v-for="detail in entry.victoryQualityBreakdown"
        :key="detail.outcomeTypeName"
        class="flex items-center justify-between gap-4 py-0.5"
      >
        <span class="text-muted">
          {{ detail.outcomeTypeName }}
          <span class="text-xs text-muted"
            >({{ detail.points }} {{ t('standingsTable.ptPerResult') }})</span
          >
        </span>
        <span class="flex gap-2 items-center">
          <span v-if="detail.wins > 0" class="text-match-win"
            >{{ detail.wins }}{{ t('standingsTable.columnWins') }}</span
          >
          <span v-if="detail.losses > 0" class="text-match-loss"
            >{{ detail.losses }}{{ t('standingsTable.columnLosses') }}</span
          >
          <span
            class="font-medium"
            :class="detail.contribution >= 0 ? 'text-match-win' : 'text-match-loss'"
          >
            {{ detail.contribution >= 0 ? '+' : '' }}{{ detail.contribution }}
          </span>
        </span>
      </div>
      <div
        class="border-t border-outline-variant mt-2 pt-2 flex justify-between font-semibold text-sm"
      >
        <span>{{ t('standingsTable.total') }}</span>
        <span :class="entry.victoryQuality >= 0 ? 'text-match-win' : 'text-match-loss'">
          {{ entry.victoryQuality >= 0 ? '+' : '' }}{{ entry.victoryQuality.toFixed(1) }}
        </span>
      </div>
    </div>
    <p v-else class="text-sm text-muted">
      {{ t('standingsTable.noMatchesPlayed') }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { StandingsEntry } from '@skol-arena/shared'

/** Victory quality breakdown of one standings row, shown on hover of its value. */
defineProps<{ entry: StandingsEntry }>()

const { t } = useI18n()
</script>
