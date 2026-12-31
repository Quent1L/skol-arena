<template>
  <div
    class="tournament-card group relative flex h-full cursor-pointer flex-col gap-4 overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low p-4 transition-[background-color,transform] duration-[120ms] hover:bg-surface-container has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-primary active:scale-[0.99]"
    :class="modeAccentClass"
  >
    <!-- Header: what kind of event, then its name -->
    <div class="min-w-0">
      <div class="flex items-center gap-2 text-xs font-semibold">
        <span class="flex min-w-0 items-center gap-1.5" :class="modeTextClass">
          <i :class="displayIcon" aria-hidden="true"></i>
          <span class="truncate">{{ metaLine }}</span>
        </span>
        <span
          v-if="statusChip"
          class="status-pill ml-auto shrink-0 rounded-full bg-surface-container-highest px-2 py-0.5 text-muted"
        >
          {{ statusChip }}
        </span>
      </div>
      <h3
        :data-vt-title="tournament.id"
        class="font-headline mt-1.5 w-fit max-w-full truncate text-base font-bold leading-[22px]"
        :class="isEnded ? 'text-muted' : 'text-highlighted'"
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
        class="flex items-center gap-2 self-center rounded-full bg-gold-container px-3 py-1 text-sm font-semibold text-on-gold-container"
      >
        <span class="size-2 shrink-0 rounded-full bg-gold" aria-hidden="true"></span>
        {{ standing.text }}
      </p>

      <!-- Ranked: the tier is what a player climbs, the position only backs it up -->
      <template v-else-if="standing.kind === 'rank' && standing.tier">
        <p
          class="font-headline flex min-w-0 items-center gap-3 text-2xl font-extrabold text-highlighted"
          data-testid="standing-tier"
        >
          <span
            class="flex size-10 shrink-0 items-center justify-center rounded-xl text-lg"
            :class="standing.tier.iconClass"
            aria-hidden="true"
          >
            <i :class="standing.tier.icon"></i>
          </span>
          <span class="truncate">{{ standing.tier.label }}</span>
        </p>
        <div class="min-w-0 pb-0.5 text-sm leading-snug">
          <p class="text-muted tabular-nums">
            {{ standing.rank }}{{ standing.suffix }}
            {{ outOfLabel }}
          </p>
          <p class="truncate font-medium" :class="standing.detailClass">
            <i v-if="standing.detailIcon" :class="standing.detailIcon" aria-hidden="true"></i>
            {{ standing.text }}
          </p>
        </div>
      </template>

      <template v-else-if="standing.kind === 'rank'">
        <p
          class="font-headline flex items-start text-5xl leading-none font-extrabold tracking-tight tabular-nums"
          :class="standing.rank === 1 ? 'text-gold' : 'text-highlighted'"
        >
          {{ standing.rank
          }}<span class="mt-1 text-lg font-bold tracking-normal">{{ standing.suffix }}</span>
        </p>
        <div class="min-w-0 pb-0.5 text-sm leading-snug">
          <p class="text-muted">
            {{ outOfLabel }}
          </p>
          <p class="truncate font-medium" :class="standing.detailClass">
            <i v-if="standing.detailIcon" :class="standing.detailIcon" aria-hidden="true"></i>
            {{ standing.text }}
          </p>
        </div>
      </template>

      <!-- Bracket: the round the player is in, or where their run ended -->
      <div v-else-if="standing.kind === 'stage'" class="flex min-w-0 items-center gap-3">
        <span
          class="flex size-10 shrink-0 items-center justify-center rounded-xl text-lg"
          :class="standing.iconClass"
          aria-hidden="true"
        >
          <i :class="standing.icon"></i>
        </span>
        <div class="min-w-0">
          <p
            class="font-headline truncate text-xl leading-tight font-extrabold"
            :class="standing.titleClass"
          >
            {{ standing.title }}
          </p>
          <p class="truncate text-sm text-muted">{{ standing.text }}</p>
        </div>
      </div>

      <p v-else class="self-center text-sm text-muted">{{ standing.text }}</p>
    </div>

    <!-- Time left, then who plays and where to go next -->
    <div class="mt-auto space-y-2.5">
      <div
        v-if="!isEnded"
        class="progress-track h-1.5 overflow-hidden rounded-full bg-surface-container-highest"
        aria-hidden="true"
      >
        <div
          class="progress-bar h-full rounded-full"
          :class="modeProgressClass"
          :style="{ width: `${timeProgress}%` }"
        ></div>
      </div>

      <div class="flex items-center gap-2 text-xs text-muted">
        <!-- A ranked card already says "out of N" -->
        <span v-if="standing.kind !== 'rank'" class="flex items-center gap-1.5 tabular-nums">
          <i class="fa fa-users text-muted" aria-hidden="true"></i>
          {{ t('tournamentCard.participants', tournament.participantCount ?? 0) }}
        </span>

        <span v-if="isEnded" class="ml-auto flex items-center gap-1.5 font-semibold text-primary">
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
import { endOfDay } from 'date-fns'
import type {
  BracketStage,
  ClientTournamentSummary,
  TournamentHighlight,
} from '@skol-arena/shared/types/index'
import { MODE_STYLE } from '@/utils/mode-style'
import { eventRoute } from '@/utils/event-route'
import { getSubRank, getTierForMmr } from '@/composables/ranked/tier-math'
import { getTierIconClass, getTierIconTileClass } from '@/composables/ranked/tier-style'
import { useServerLabels } from '@/i18n/serverLabels'

const { t, locale } = useI18n()
const { tierLabel, roundName } = useServerLabels()

interface Props {
  tournament: ClientTournamentSummary
  /** The player's news in this tournament, on the home screen's own events. */
  highlight?: TournamentHighlight
  /** `featured` leads with the player's own standing, for the events they are in */
  variant?: 'default' | 'featured'
}

const props = withDefaults(defineProps<Props>(), { variant: 'default' })

const isFinished = computed(() => props.tournament.status === 'finished')

/** `endDate` is a calendar day, parsed to its midnight: the event runs until that day is over. */
const endTime = computed(() => endOfDay(props.tournament.endDate).getTime())

/**
 * Still open or ongoing after its last day: nobody has closed it yet. For a player it is
 * over all the same, so it reads as ended, with the pending close said in the chip.
 */
const isOverdue = computed(
  () => ['open', 'ongoing'].includes(props.tournament.status) && endTime.value <= Date.now(),
)
const isEnded = computed(() => isFinished.value || isOverdue.value)

/** Only the states the footer does not already say: ongoing and open speak for themselves. */
const statusChip = computed(() => {
  if (isOverdue.value) return t('tournamentCard.status.overdue')
  if (isFinished.value) return t('tournamentCard.status.finished')
  if (props.tournament.status === 'draft') return t('tournamentCard.status.draft')
  return null
})

const mode = computed(() => MODE_STYLE[props.tournament.mode])

// An ended event keeps its mode icon but loses its colour: archive material next to the
// live cards it sits beside during the grace window.
const modeAccentClass = computed(() =>
  isFinished.value ? 'mode-finished' : `mode-${props.tournament.mode}`,
)
const modeTextClass = computed(() => (isEnded.value ? 'text-muted' : mode.value.text))
const modeProgressClass = computed(() => mode.value.bar)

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

/** What the place is out of: the teams when they are the ones ranked, else the players. */
const outOfLabel = computed(() => {
  const teams = props.highlight?.teamCount
  return teams
    ? t('tournamentCard.standing.outOfTeams', { count: teams }, teams)
    : t('tournamentCard.standing.outOf', { count: props.tournament.participantCount })
})

function ordinalSuffix(n: number): string {
  const rule = new Intl.PluralRules(locale?.value ?? 'fr', { type: 'ordinal' }).select(n)
  return t(`tournamentCard.ordinal.${rule}`)
}

type Standing =
  | { kind: 'unseen' | 'plain'; text: string }
  | {
      kind: 'stage'
      title: string
      text: string
      icon: string
      iconClass: string
      titleClass: string
    }
  | {
      kind: 'rank'
      rank: number
      suffix: string
      text: string
      detailClass: string
      detailIcon: string | null
      tier: { label: string; iconClass: string; icon: string } | null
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
  if (h?.bracketStage) return stageStanding(h.bracketStage)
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
    iconClass: getTierIconTileClass(tier),
    icon: getTierIconClass(tier),
  }
}

function stageStanding({ status, round }: BracketStage): Standing {
  if (status === 'eliminated') {
    return {
      kind: 'stage',
      title: t('tournamentCard.stage.eliminated'),
      text: roundName(round),
      icon: 'fa fa-xmark',
      iconClass: 'bg-surface-container-highest text-muted',
      titleClass: 'text-muted',
    }
  }
  return {
    kind: 'stage',
    title: roundName(round),
    text: t('tournamentCard.stage.current'),
    icon: MODE_STYLE.bracket.icon,
    iconClass: 'bg-mode-bracket-container text-on-mode-bracket-container',
    titleClass: 'text-highlighted',
  }
}

function rankStanding(h: TournamentHighlight, rank: number): Standing {
  const base = { kind: 'rank' as const, rank, suffix: ordinalSuffix(rank), tier: tierOf(h) }
  if (isEnded.value) {
    return {
      ...base,
      text: t('tournamentCard.standing.final'),
      detailClass: 'text-muted',
      detailIcon: null,
    }
  }
  if (rank === 1) {
    return {
      ...base,
      text: t('tournamentCard.highlight.first'),
      detailClass: 'text-gold',
      detailIcon: 'fa fa-crown text-xs',
    }
  }
  if (h.losses === 0 && h.matchesPlayed >= UNBEATEN_MIN_MATCHES) {
    return {
      ...base,
      text: t('tournamentCard.highlight.unbeaten', { count: h.matchesPlayed }),
      detailClass: 'text-match-win',
      detailIcon: 'fa fa-shield-halved text-xs',
    }
  }
  return {
    ...base,
    text: t('tournamentCard.standing.played', { count: h.matchesPlayed }, h.matchesPlayed),
    detailClass: 'text-muted',
    detailIcon: null,
  }
}

const timeProgress = computed(() => {
  const { status, startDate } = props.tournament
  if (status !== 'ongoing' && status !== 'open') return 0
  const start = new Date(startDate).getTime()
  const end = endTime.value
  if (end <= start) return 100
  return Math.min(100, Math.max(0, ((Date.now() - start) / (end - start)) * 100))
})

const periodLabel = computed(() => {
  const { status, startDate } = props.tournament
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
  const msLeft = endTime.value - now
  if (msLeft < 86_400_000) return t('tournamentCard.period.endingSoon')
  if (status === 'open') return t('tournamentCard.period.registrationsOpen')
  return t('tournamentCard.period.daysLeft', { days: Math.ceil(msLeft / 86_400_000) })
})

const periodLabelClass = computed(() =>
  props.tournament.status === 'open' ? 'text-primary' : 'text-default',
)
</script>
