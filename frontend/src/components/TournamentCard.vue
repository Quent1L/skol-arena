<template>
  <div
    class="tournament-card group relative flex h-full cursor-pointer flex-col gap-4 overflow-hidden rounded-xl border border-white/8 bg-slate-800 p-4 transition-[background-color,border-color,transform] duration-200 hover:border-white/15 hover:bg-slate-700/60 has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-primary active:scale-[0.99]"
    :class="modeAccentClass"
  >
    <!-- Header: what kind of event, then its name -->
    <div class="min-w-0">
      <div class="flex items-center gap-2 text-xs font-medium">
        <span class="flex min-w-0 items-center gap-1.5" :class="modeTextClass">
          <i :class="displayIcon" aria-hidden="true"></i>
          <span class="truncate">{{ metaLine }}</span>
        </span>
        <span
          v-if="statusChip"
          class="status-pill ml-auto shrink-0 rounded-md bg-white/8 px-1.5 py-0.5 text-gray-400"
        >
          {{ statusChip }}
        </span>
      </div>
      <h3
        :data-vt-title="tournament.id"
        class="font-headline mt-1.5 w-fit max-w-full truncate text-lg font-bold leading-tight text-white"
        :class="{ 'text-gray-300': isEnded }"
      >
        <!-- Stretched over the whole card, but named by the title alone: a screen
             reader announces the event, then reads the standing as plain text. -->
        <RouterLink
          :to="eventRoute(tournament)"
          class="after:absolute after:inset-0 focus-visible:outline-none"
          >{{ tournament.name }}</RouterLink
        >
      </h3>
    </div>

    <!-- The player's own standing: the reason to open one of their events -->
    <div v-if="showStanding" class="flex min-h-14 items-end gap-3" data-testid="participant-line">
      <p
        v-if="standing.kind === 'unseen'"
        class="flex items-center gap-2 self-center text-base font-semibold text-primary-300"
      >
        <span class="size-2 shrink-0 rounded-full bg-primary-400" aria-hidden="true"></span>
        {{ standing.text }}
      </p>

      <!-- Ranked: the tier is what a player climbs, the position only backs it up -->
      <template v-else-if="standing.kind === 'rank' && standing.tier">
        <p
          class="font-headline flex items-center gap-2 text-3xl leading-none font-black tracking-tight"
          :style="{ color: standing.tier.color }"
          data-testid="standing-tier"
        >
          <i :class="standing.tier.icon" class="text-2xl" aria-hidden="true"></i>
          <span class="truncate">{{ standing.tier.label }}</span>
        </p>
        <div class="min-w-0 pb-0.5 text-sm leading-snug">
          <p class="text-gray-400 tabular-nums">
            {{ standing.rank }}{{ standing.suffix }}
            {{ t('tournamentCard.standing.outOf', { count: tournament.participantCount }) }}
          </p>
          <p class="truncate font-medium" :class="standing.detailClass">
            <i v-if="standing.detailIcon" :class="standing.detailIcon" aria-hidden="true"></i>
            {{ standing.text }}
          </p>
        </div>
      </template>

      <template v-else-if="standing.kind === 'rank'">
        <p
          class="font-headline flex items-start text-5xl leading-none font-black tracking-tight tabular-nums"
          :class="standing.rank === 1 ? 'text-amber-300' : 'text-white'"
        >
          {{ standing.rank
          }}<span class="mt-1 text-lg font-bold tracking-normal">{{ standing.suffix }}</span>
        </p>
        <div class="min-w-0 pb-0.5 text-sm leading-snug">
          <p class="text-gray-400">
            {{ t('tournamentCard.standing.outOf', { count: tournament.participantCount }) }}
          </p>
          <p class="truncate font-medium" :class="standing.detailClass">
            <i v-if="standing.detailIcon" :class="standing.detailIcon" aria-hidden="true"></i>
            {{ standing.text }}
          </p>
        </div>
      </template>

      <p v-else class="self-center text-sm text-gray-400">{{ standing.text }}</p>
    </div>

    <!-- Time left, then who plays and where to go next -->
    <div class="mt-auto space-y-2.5">
      <div
        v-if="!isEnded"
        class="progress-track h-1 overflow-hidden rounded-full bg-white/8"
        aria-hidden="true"
      >
        <div
          class="progress-bar h-full rounded-full"
          :class="modeProgressClass"
          :style="{ width: `${timeProgress}%` }"
        ></div>
      </div>

      <div class="flex items-center gap-2 text-xs text-gray-400">
        <!-- A ranked card already says "out of N" -->
        <span v-if="standing.kind !== 'rank'" class="flex items-center gap-1.5 tabular-nums">
          <i class="fa fa-users text-gray-500" aria-hidden="true"></i>
          {{ t('tournamentCard.participants', tournament.participantCount ?? 0) }}
        </span>

        <span v-if="isEnded" class="ml-auto flex items-center gap-1.5 font-medium text-gray-200">
          {{ t('tournamentCard.viewResults') }}
          <i
            class="fa fa-chevron-right text-[10px] transition-transform duration-200 group-hover:translate-x-0.5"
            aria-hidden="true"
          ></i>
        </span>
        <span v-else class="ml-auto font-medium tabular-nums" :class="periodLabelClass">
          {{ periodLabel }}
        </span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ClientTournamentSummary, TournamentHighlight } from '@skol-arena/shared/types/index'
import { eventRoute } from '@/utils/event-route'
import { getSubRank, getTierForMmr } from '@/composables/ranked/tier-math'
import { getTierIconClass, getTierTextHex } from '@/composables/ranked/tier-style'
import { useServerLabels } from '@/i18n/serverLabels'

const { t, locale } = useI18n()
const { tierLabel } = useServerLabels()

interface Props {
  tournament: ClientTournamentSummary
  /** The player's news in this tournament, on the home screen's own events. */
  highlight?: TournamentHighlight
  /** `featured` leads with the player's own standing, for the events they are in */
  variant?: 'default' | 'featured'
}

const props = withDefaults(defineProps<Props>(), { variant: 'default' })

const isFinished = computed(() => props.tournament.status === 'finished')

/**
 * Still open or ongoing after its last day: nobody has closed it yet. For a player it is
 * over all the same, so it reads as ended, with the pending close said in the chip.
 */
const isOverdue = computed(
  () =>
    ['open', 'ongoing'].includes(props.tournament.status) &&
    new Date(props.tournament.endDate).getTime() <= Date.now(),
)
const isEnded = computed(() => isFinished.value || isOverdue.value)

/** Only the states the footer does not already say: ongoing and open speak for themselves. */
const statusChip = computed(() => {
  if (isOverdue.value) return t('tournamentCard.status.overdue')
  if (isFinished.value) return t('tournamentCard.status.finished')
  if (props.tournament.status === 'draft') return t('tournamentCard.status.draft')
  return null
})

const modeConfig: Record<string, { icon: string; text: string; progress: string }> = {
  championship: { icon: 'fa fa-trophy', text: 'text-blue-300', progress: 'bg-blue-500' },
  bracket: { icon: 'fa fa-sitemap', text: 'text-emerald-300', progress: 'bg-emerald-500' },
  ranked: { icon: 'fa fa-ranking-star', text: 'text-violet-300', progress: 'bg-violet-500' },
}

const mode = computed(() => modeConfig[props.tournament.mode] ?? modeConfig.championship)

// An ended event keeps its mode icon but loses its colour: archive material next to the
// live cards it sits beside during the grace window.
const modeAccentClass = computed(() =>
  isFinished.value ? 'mode-finished' : `mode-${props.tournament.mode}`,
)
const modeTextClass = computed(() => (isEnded.value ? 'text-gray-400' : mode.value.text))
const modeProgressClass = computed(() => mode.value.progress)

const displayIcon = computed(() => props.tournament.discipline?.icon || mode.value.icon)

const metaLine = computed(() => {
  const modeLabel = t(`tournamentCard.mode.${props.tournament.mode}`)
  const discipline = props.tournament.discipline?.name
  return discipline ? `${modeLabel} · ${discipline}` : modeLabel
})

/** Below that, "unbeaten" is a coin toss rather than a feat. */
const UNBEATEN_MIN_MATCHES = 3

const showStanding = computed(
  () => props.variant === 'featured' && props.tournament.isParticipant === true,
)

function ordinalSuffix(n: number): string {
  const rule = new Intl.PluralRules(locale?.value ?? 'fr', { type: 'ordinal' }).select(n)
  return t(`tournamentCard.ordinal.${rule}`)
}

type Standing =
  | { kind: 'unseen' | 'plain'; text: string }
  | {
      kind: 'rank'
      rank: number
      suffix: string
      text: string
      detailClass: string
      detailIcon: string | null
      tier: { label: string; color: string; icon: string } | null
    }

/**
 * Unseen results outrank everything: the tournament page reveals them, and a place
 * announced here would spoil it.
 */
const standing = computed<Standing>(() => {
  const h = props.highlight
  if (h && !isEnded.value && h.unseenMatches > 0) {
    return {
      kind: 'unseen',
      text: t('tournamentCard.highlight.unseen', { count: h.unseenMatches }, h.unseenMatches),
    }
  }
  if (h?.rank) return rankStanding(h, h.rank)
  if (h && !isEnded.value) {
    return { kind: 'plain', text: t('tournamentCard.standing.notRanked') }
  }
  return {
    kind: 'plain',
    text: t(isFinished.value ? 'tournamentCard.youParticipated' : 'tournamentCard.youParticipate'),
  }
})

function tierOf({ mmr, tiers }: TournamentHighlight) {
  const tier = mmr === null ? null : getTierForMmr(mmr, tiers)
  if (mmr === null || !tier) return null
  return {
    label: tierLabel(tier, getSubRank(mmr, tier, tiers)),
    color: getTierTextHex(tier),
    icon: getTierIconClass(tier),
  }
}

function rankStanding(h: TournamentHighlight, rank: number): Standing {
  const base = { kind: 'rank' as const, rank, suffix: ordinalSuffix(rank), tier: tierOf(h) }
  if (isEnded.value) {
    return {
      ...base,
      text: t('tournamentCard.standing.final'),
      detailClass: 'text-gray-400',
      detailIcon: null,
    }
  }
  if (rank === 1) {
    return {
      ...base,
      text: t('tournamentCard.highlight.first'),
      detailClass: 'text-amber-300',
      detailIcon: 'fa fa-crown text-xs',
    }
  }
  if (h.losses === 0 && h.matchesPlayed >= UNBEATEN_MIN_MATCHES) {
    return {
      ...base,
      text: t('tournamentCard.highlight.unbeaten', { count: h.matchesPlayed }),
      detailClass: 'text-emerald-300',
      detailIcon: 'fa fa-shield-halved text-xs',
    }
  }
  return {
    ...base,
    text: t('tournamentCard.standing.played', { count: h.matchesPlayed }, h.matchesPlayed),
    detailClass: 'text-gray-400',
    detailIcon: null,
  }
}

const timeProgress = computed(() => {
  const { status, startDate, endDate } = props.tournament
  if (status !== 'ongoing' && status !== 'open') return 0
  const start = new Date(startDate).getTime()
  const end = new Date(endDate).getTime()
  if (end <= start) return 100
  return Math.min(100, Math.max(0, ((Date.now() - start) / (end - start)) * 100))
})

const periodLabel = computed(() => {
  const { status, startDate, endDate } = props.tournament
  const now = Date.now()
  const daysUntil = Math.ceil((new Date(startDate).getTime() - now) / 86_400_000)
  if (status === 'draft') {
    return daysUntil <= 0
      ? t('tournamentCard.period.soon')
      : t('tournamentCard.period.startsIn', { days: daysUntil })
  }
  if (status === 'open' && daysUntil > 0) {
    return t('tournamentCard.period.startsIn', { days: daysUntil })
  }
  const msLeft = new Date(endDate).getTime() - now
  if (msLeft < 86_400_000) return t('tournamentCard.period.endingSoon')
  if (status === 'open') return t('tournamentCard.period.registrationsOpen')
  return t('tournamentCard.period.daysLeft', { days: Math.ceil(msLeft / 86_400_000) })
})

const periodLabelClass = computed(() =>
  props.tournament.status === 'open' ? 'text-primary-300' : 'text-gray-300',
)
</script>
