<template>
  <div class="space-y-4">
    <div v-for="(item, i) in items" :key="i" class="space-y-1.5">
      <div class="flex items-center justify-between text-sm">
        <span class="text-default font-semibold">{{ item.label }}</span>
        <div class="flex items-baseline gap-1.5 tabular-nums">
          <span class="text-muted text-xs">{{
            t('matchOutcomeDistribution.matchCount', { count: item.count })
          }}</span>
          <span class="text-muted">•</span>
          <span class="text-muted text-xs">{{ pct(item.count) }} %</span>
        </div>
      </div>

      <div class="h-2 bg-white/10 rounded-full overflow-hidden">
        <div
          class="flex h-full gap-px overflow-hidden rounded-full"
          :style="{ width: `${pct(item.count)}%` }"
        >
          <div
            v-for="segment in segments(item)"
            :key="segment.color"
            :class="segment.color"
            :style="{ flexGrow: segment.count }"
            data-test="outcome-segment"
          />
        </div>
      </div>

      <template v-if="item.wins !== undefined">
        <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums">
          <span class="flex items-center gap-1.5 text-match-win">
            <span class="inline-block w-2 h-2 rounded-full bg-match-win shrink-0" />
            {{ t('matchOutcomeDistribution.winsLabel', { count: item.wins }) }} ({{
              segPct(item.wins, item.count)
            }}
            %)
          </span>
          <span v-if="item.draws" class="flex items-center gap-1.5 text-muted">
            <span class="inline-block w-2 h-2 rounded-full bg-slate-400 shrink-0" />
            {{ t('matchOutcomeDistribution.drawsLabel', { count: item.draws }) }} ({{
              segPct(item.draws, item.count)
            }}
            %)
          </span>
          <span class="flex items-center gap-1.5 text-match-loss">
            <span class="inline-block w-2 h-2 rounded-full bg-match-loss shrink-0" />
            {{ t('matchOutcomeDistribution.lossesLabel', { count: item.losses ?? 0 }) }} ({{
              segPct(item.losses ?? 0, item.count)
            }}
            %)
          </span>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

type Item = { label: string; count: number; wins?: number; losses?: number; draws?: number }

const props = defineProps<{
  items: Array<Item>
}>()

const total = computed(() => props.items.reduce((s, i) => s + i.count, 0))

function pct(count: number): number {
  if (total.value === 0) return 0
  return Math.round((count / total.value) * 100)
}

/** The record inside the bar when it is known, one plain fill otherwise. */
function segments(item: Item): { color: string; count: number }[] {
  if (item.wins === undefined) return [{ color: 'bg-primary-container', count: item.count }]
  return [
    { color: 'bg-match-win', count: item.wins },
    { color: 'bg-slate-400', count: item.draws ?? 0 },
    { color: 'bg-match-loss', count: item.losses ?? 0 },
  ].filter((segment) => segment.count > 0)
}

function segPct(val: number, count: number): number {
  if (count === 0) return 0
  return Math.round((val / count) * 100)
}
</script>
