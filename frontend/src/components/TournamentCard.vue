<template>
  <div
    class="tournament-card group relative flex h-full cursor-pointer flex-col overflow-hidden rounded-xl border border-white/8 bg-slate-800 p-4 transition-[background-color,border-color,transform] duration-200 hover:border-white/12 hover:bg-slate-700/60 active:scale-[0.99]"
    :class="modeAccentClass"
    @click="$emit('click', tournament)"
  >
    <div class="flex flex-1 flex-col gap-3">
      <!-- Top row: status pill, only when the status says something the dates do not -->
      <div v-if="showStatusPill || showParticipantChip" class="flex items-center gap-2">
        <span
          v-if="showStatusPill"
          class="status-pill rounded-md px-2 py-0.5 text-xs font-medium"
          :class="statusPillClass"
        >
          {{ statusLabel }}
        </span>

        <!-- Unseen results outrank everything: the tournament page reveals them, and a
             place announced here would spoil it. -->
        <span
          v-if="showParticipantChip"
          class="ml-auto flex shrink-0 items-center gap-1.5 text-xs"
          :class="participantLine.class"
          data-testid="participant-line"
        >
          <i v-if="participantLine.icon" :class="participantLine.icon" aria-hidden="true" />
          {{ participantLine.text }}
        </span>
      </div>

      <!-- Body: icon + name + tags -->
      <div class="flex items-start gap-3">
        <div
          class="mode-icon-tile flex h-11 w-11 shrink-0 items-center justify-center rounded-lg"
          :class="modeIconBgClass"
        >
          <i :class="[displayIcon, modeIconColorClass, 'text-lg']"></i>
        </div>
        <div class="min-w-0 flex-1">
          <h3 class="mb-1.5 truncate text-base font-semibold leading-tight text-white">
            {{ tournament.name }}
          </h3>
          <div class="flex flex-wrap gap-1.5">
            <span
              v-if="tournament.discipline"
              class="tag rounded bg-white/10 px-2 py-0.5 text-xs text-gray-300"
            >
              {{ tournament.discipline.name }}
            </span>
            <span class="tag rounded bg-white/10 px-2 py-0.5 text-xs text-gray-300">
              {{ modeLabel }}
            </span>
          </div>
        </div>
      </div>

      <!-- Progress bar section, pinned to the bottom so cards line up whatever the title wraps to -->
      <div class="mt-auto space-y-1.5 pt-1">
        <div class="flex items-center justify-between text-xs">
          <span class="text-gray-400">{{ t('tournamentCard.period.label') }}</span>
          <span class="font-medium tabular-nums" :class="periodLabelClass">{{ periodLabel }}</span>
        </div>
        <div class="progress-track h-1.5 overflow-hidden rounded-full bg-white/10">
          <div
            class="progress-bar h-full rounded-full"
            :class="modeProgressClass"
            :style="{ width: `${timeProgress}%` }"
          ></div>
        </div>
      </div>

      <!-- Bottom: participants + dates, or the results affordance once finished -->
      <div class="flex items-center gap-2 border-t border-white/10 pt-2 text-xs text-gray-400">
        <i class="fa fa-users text-gray-600" aria-hidden="true"></i>
        <span class="tabular-nums">{{
          t('tournamentCard.participants', tournament.participantCount ?? 0)
        }}</span>

        <span v-if="isFinished" class="ml-auto flex items-center gap-1.5 font-medium text-gray-300">
          <i class="fa fa-chart-simple" aria-hidden="true"></i>
          {{ t('tournamentCard.viewResults') }}
        </span>
        <span v-else class="ml-auto flex items-center gap-1.5">
          <i class="fa fa-calendar-days text-gray-600" aria-hidden="true"></i>
          <span class="tabular-nums">{{ formatDate(tournament.startDate) }}</span>
          <span class="text-gray-600">→</span>
          <span class="tabular-nums">{{ formatDate(tournament.endDate) }}</span>
        </span>

        <i
          class="fa fa-chevron-right shrink-0 text-gray-600 opacity-0 transition-[opacity,transform] duration-200 group-hover:translate-x-0.5 group-hover:opacity-100"
          aria-hidden="true"
        ></i>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ClientTournamentSummary, TournamentHighlight } from '@skol-arena/shared/types/index'

const { t, locale } = useI18n()

interface Props {
  tournament: ClientTournamentSummary
  /** The player's news in this tournament, on the home screen's own events. */
  highlight?: TournamentHighlight
  /** `featured` is the richer treatment used for the player's own events */
  variant?: 'default' | 'featured'
}

const props = withDefaults(defineProps<Props>(), { variant: 'default' })

defineEmits<{
  click: [tournament: ClientTournamentSummary]
}>()

const isFinished = computed(() => props.tournament.status === 'finished')

/**
 * Still open or ongoing after its last day: nobody has closed it yet. Reading "Ongoing,
 * ending soon" on an event that ended weeks ago is what this state is for.
 */
const isOverdue = computed(
  () =>
    ['open', 'ongoing'].includes(props.tournament.status) &&
    new Date(props.tournament.endDate).getTime() <= Date.now(),
)

/** Ongoing is the normal state of a live event: a pill on every card would say nothing. */
const showStatusPill = computed(() => props.tournament.status !== 'ongoing' || isOverdue.value)

// Status pill
const statusConfig: Record<string, { pillClass: string }> = {
  draft: {
    pillClass: 'bg-gray-500/20 text-gray-400',
  },
  open: { pillClass: 'bg-blue-500/20 text-blue-400' },
  ongoing: {
    pillClass: 'bg-amber-500/20 text-amber-400',
  },
  finished: {
    pillClass: 'bg-gray-500/20 text-gray-500',
  },
}

const statusLabel = computed(() => {
  if (isOverdue.value) return t('tournamentCard.status.overdue')
  const labels: Record<string, string> = {
    draft: t('tournamentCard.status.draft'),
    open: t('tournamentCard.status.open'),
    ongoing: t('tournamentCard.status.ongoing'),
    finished: t('tournamentCard.status.finished'),
  }
  return labels[props.tournament.status] ?? props.tournament.status
})
const statusPillClass = computed(
  () => statusConfig[props.tournament.status]?.pillClass ?? statusConfig.draft.pillClass,
)

// Mode config
const modeConfig: Record<
  string,
  {
    icon: string
    accentClass: string
    iconColorClass: string
    iconBgClass: string
    progressClass: string
  }
> = {
  championship: {
    icon: 'fa fa-trophy',
    accentClass: 'mode-championship',
    iconColorClass: 'text-blue-400',
    iconBgClass: 'bg-blue-500/20',
    progressClass: 'bg-blue-500',
  },
  bracket: {
    icon: 'fa fa-sitemap',
    accentClass: 'mode-bracket',
    iconColorClass: 'text-gray-400',
    iconBgClass: 'bg-gray-500/20',
    progressClass: 'bg-gray-400',
  },
  ranked: {
    icon: 'fa fa-ranking-star',
    accentClass: 'mode-ranked',
    iconColorClass: 'text-violet-400',
    iconBgClass: 'bg-violet-500/20',
    progressClass: 'bg-violet-500',
  },
}

const modeLabel = computed(() => {
  const labels: Record<string, string> = {
    championship: t('tournamentCard.mode.championship'),
    bracket: t('tournamentCard.mode.bracket'),
    ranked: t('tournamentCard.mode.ranked'),
  }
  return labels[props.tournament.mode] ?? props.tournament.mode
})
const modeIcon = computed(() => modeConfig[props.tournament.mode]?.icon ?? 'fa fa-trophy')
const modeAccentClass = computed(() =>
  isFinished.value ? 'mode-finished' : (modeConfig[props.tournament.mode]?.accentClass ?? ''),
)

// A finished event keeps its mode icon but loses its accent: it should read as
// archive material next to the live cards it sits beside during the grace window.
const modeIconColorClass = computed(() =>
  isFinished.value
    ? 'text-gray-500'
    : (modeConfig[props.tournament.mode]?.iconColorClass ?? 'text-gray-400'),
)
const modeIconBgClass = computed(() =>
  isFinished.value
    ? 'bg-gray-500/10'
    : (modeConfig[props.tournament.mode]?.iconBgClass ?? 'bg-gray-500/20'),
)
const modeProgressClass = computed(() =>
  isFinished.value
    ? 'bg-gray-600'
    : (modeConfig[props.tournament.mode]?.progressClass ?? 'bg-gray-400'),
)

/** Below that, "unbeaten" is a coin toss rather than a feat. */
const UNBEATEN_MIN_MATCHES = 3

const participantLine = computed(() => {
  const h = props.highlight
  if (!isFinished.value && h) {
    if (h.unseenMatches > 0)
      return {
        text: t('tournamentCard.highlight.unseen', { count: h.unseenMatches }, h.unseenMatches),
        icon: 'fa fa-circle text-[6px]',
        class: 'font-semibold text-primary-300',
      }
    if (h.rank === 1)
      return {
        text: t('tournamentCard.highlight.first'),
        icon: 'fa fa-crown',
        class: 'font-semibold text-amber-300',
      }
    if (h.losses === 0 && h.matchesPlayed >= UNBEATEN_MIN_MATCHES)
      return {
        text: t('tournamentCard.highlight.unbeaten', { count: h.matchesPlayed }),
        icon: 'fa fa-shield-halved',
        class: 'font-semibold text-emerald-300',
      }
  }
  return {
    text: t(isFinished.value ? 'tournamentCard.youParticipated' : 'tournamentCard.youParticipate'),
    icon: null,
    class: 'text-primary-300',
  }
})

const showParticipantChip = computed(
  () => props.variant === 'featured' && props.tournament.isParticipant === true,
)

const displayIcon = computed(() => props.tournament.discipline?.icon || modeIcon.value)

// Time progress bar
const timeProgress = computed(() => {
  const { status, startDate, endDate } = props.tournament
  if (status === 'finished') return 100
  const now = Date.now()
  const start = new Date(startDate).getTime()
  const end = new Date(endDate).getTime()
  if (status !== 'ongoing' && status !== 'open') return 0
  if (end <= start) return 100
  return Math.min(100, Math.max(0, ((now - start) / (end - start)) * 100))
})

const periodLabel = computed(() => {
  const { status, startDate, endDate } = props.tournament
  const now = Date.now()
  if (status === 'finished' || isOverdue.value) return t('tournamentCard.period.finished')
  if (status === 'draft') {
    const daysUntil = Math.ceil((new Date(startDate).getTime() - now) / 86_400_000)
    if (daysUntil <= 0) return t('tournamentCard.period.soon')
    return t('tournamentCard.period.startsIn', { days: daysUntil })
  }
  if (status === 'open') {
    const daysUntil = Math.ceil((new Date(startDate).getTime() - now) / 86_400_000)
    const daysLeft = Math.ceil((new Date(endDate).getTime() - now) / 86_400_000)
    if (daysLeft <= 0) return t('tournamentCard.period.endingSoon')
    if (daysUntil <= 0) return t('tournamentCard.period.registrationsOpen')
    return t('tournamentCard.period.startsIn', { days: daysUntil })
  }
  if (status === 'ongoing') {
    const msLeft = new Date(endDate).getTime() - now
    if (msLeft < 86_400_000) return t('tournamentCard.period.endingSoon')
    return t('tournamentCard.period.daysLeft', { days: Math.ceil(msLeft / 86_400_000) })
  }
  return '-'
})

const periodLabelClass = computed(() => {
  const { status } = props.tournament
  if (status === 'finished') return 'text-gray-500'
  return 'text-gray-300'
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
