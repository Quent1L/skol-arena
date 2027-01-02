<template>
  <div class="flex flex-col gap-3">
    <p v-if="simulation.next.seasons.length === 0" class="text-sm text-muted">
      {{ t('ruleImpact.noSeason') }}
    </p>
    <ul v-else class="flex flex-col gap-2">
      <li
        v-for="row in rows"
        :key="row.seasonId"
        class="rounded-md border border-outline-variant bg-surface-container p-3"
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="font-semibold text-highlighted">{{ row.seasonName }}</span>
          <UBadge
            v-if="row.smallSample"
            :label="t('ruleImpact.smallSample')"
            color="warning"
            variant="subtle"
            size="sm"
          />
        </div>
        <p class="mt-1 text-sm">
          <span class="font-semibold">{{
            t(isBadge ? 'ruleImpact.winners' : 'ruleImpact.reached', { count: row.players })
          }}</span>
          {{ t('ruleImpact.active', { count: row.activePlayers }) }}
          <span v-if="row.before !== null" class="text-muted">
            · {{ t('ruleImpact.before', { count: row.before }) }}
          </span>
        </p>
        <p v-if="!isBadge" class="text-sm text-muted">
          {{ t('ruleImpact.matches', { count: row.matches, total: row.totalMatches }) }}
        </p>
      </li>
    </ul>
    <p v-if="simulation.next.averaged" class="text-sm text-muted">{{ t('ruleImpact.averaged') }}</p>
    <p v-if="simulation.next.higherPriorityRules > 0" class="text-sm text-muted">
      {{ t('ruleImpact.mayBeHidden', { count: simulation.next.higherPriorityRules }) }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { RuleSimulation } from '@skol-arena/shared/types/index'

const props = defineProps<{ simulation: RuleSimulation }>()
const { t } = useI18n()

const isBadge = computed(() => props.simulation.next.type === 'badge')

/** Each season of the new version, next to what the current one gives there. */
const rows = computed(() => {
  const before = new Map(props.simulation.current?.seasons.map((s) => [s.seasonId, s.players]))
  return props.simulation.next.seasons.map((s) => ({
    ...s,
    before: before.get(s.seasonId) ?? null,
  }))
})
</script>
