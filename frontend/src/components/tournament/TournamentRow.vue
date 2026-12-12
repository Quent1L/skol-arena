<template>
  <RouterLink
    :to="eventRoute(tournament)"
    class="flex items-center gap-3 border-t border-outline-variant px-4 py-2.5 transition-colors first:border-t-0 hover:bg-surface-container focus-visible:bg-surface-container focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
  >
    <div
      class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-container-highest"
      aria-hidden="true"
    >
      <i :class="[displayIcon, 'text-sm text-muted']"></i>
    </div>

    <div class="min-w-0 flex-1">
      <div
        :data-vt-title="tournament.id"
        class="w-fit max-w-full truncate text-sm font-semibold text-highlighted"
      >
        {{ tournament.name }}
      </div>
      <div class="truncate text-xs text-muted">
        {{ metaLine }}
      </div>
    </div>

    <span class="shrink-0 text-xs tabular-nums text-muted">{{
      formatDate(tournament.endDate)
    }}</span>
    <i class="fa fa-chevron-right shrink-0 text-xs text-muted" aria-hidden="true"></i>
  </RouterLink>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ClientTournamentSummary } from '@skol-arena/shared/types/index'
import { MODE_STYLE } from '@/utils/mode-style'
import { eventRoute } from '@/utils/event-route'

const { t, locale } = useI18n()

interface Props {
  tournament: ClientTournamentSummary
}

const props = defineProps<Props>()

const displayIcon = computed(
  () => props.tournament.discipline?.icon || MODE_STYLE[props.tournament.mode].icon,
)

const metaLine = computed(() => {
  const mode = t(`tournamentCard.mode.${props.tournament.mode}`)
  const discipline = props.tournament.discipline?.name
  return discipline ? `${mode} · ${discipline}` : mode
})

function formatDate(date: Date | string): string {
  const d = date instanceof Date ? date : new Date(date)
  return d.toLocaleDateString(locale?.value ?? 'fr', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
  })
}
</script>
