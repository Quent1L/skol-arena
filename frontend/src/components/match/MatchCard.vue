<template>
  <div
    class="group relative overflow-hidden rounded-xl bg-slate-800 border border-slate-700/10 hover:bg-slate-700 transition-all duration-300 cursor-pointer flex flex-col"
    @click="navigateToMatch(entry.id)"
  >
    <div class="px-3 pt-2.5 pb-2 relative z-10 flex flex-col flex-1">
      <!-- Top row: format badge + outcomeType + result badge + MMR -->
      <div class="flex items-center justify-between mb-2">
        <div class="flex items-center gap-1.5">
          <span class="font-label text-xs text-muted">{{ formatBadge }}</span>
          <span v-if="entry.outcomeType" class="font-label text-xs text-muted"
            >· {{ entry.outcomeType.name }}</span
          >
          <RouterLink
            v-if="entry.challengeId"
            :to="{
              name: 'challenge-detail',
              params: { id: entry.tournament.id, challengeId: entry.challengeId },
            }"
            class="font-label rounded-full border border-orange-400/30 bg-orange-400/10 px-1.5 text-xs text-orange-300"
            data-test="match-card-challenge"
            @click.stop
          >
            <i class="fa-solid fa-khanda"></i> {{ t('matchCard.challenge') }}
          </RouterLink>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <span
            v-if="currentPlayerId && entry.pointsDelta != null"
            class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full border font-headline font-black tabular-nums text-sm"
            :class="mmrPillClass(entry.pointsDelta)"
          >
            <i class="fa fa-star text-xs"></i>
            {{ entry.pointsDelta > 0 ? '+' : '' }}{{ entry.pointsDelta }}
          </span>
          <span
            v-if="currentPlayerId && entry.mmrDelta != null"
            class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full border font-headline font-black tabular-nums text-sm"
            :class="mmrPillClass(entry.mmrDelta)"
          >
            <i class="fa fa-bolt text-xs"></i>
            {{ entry.mmrDelta > 0 ? '+' : '' }}{{ entry.mmrDelta }}
          </span>
          <span
            v-if="currentPlayerId"
            class="font-headline text-xs font-black uppercase tracking-tighter px-1.5 py-0.5 rounded border"
            :class="resultBadgeClass"
          >
            {{ outcomeLabel }}
          </span>
        </div>
      </div>

      <!-- Three sides or more: the sides as a ranking, my side emphasised -->
      <ol v-if="isNway" class="flex flex-1 flex-col gap-1.5 pt-1" data-testid="match-card-ranking">
        <li
          v-for="side in placedSides"
          :key="side.position"
          class="flex items-center gap-2 rounded-md px-1.5 py-1"
          :class="isMySide(side) ? 'bg-slate-700/60' : ''"
        >
          <span
            class="w-5 shrink-0 text-center font-headline font-black tabular-nums"
            :class="
              side.rank === 1 && entry.status !== 'cancelled' ? 'text-yellow-500' : 'text-muted'
            "
            >{{ side.rank ?? '–' }}</span
          >
          <PlayerAvatarStack :players="side.players" size="sm" />
          <span
            class="min-w-0 flex-1 truncate font-label text-sm text-highlighted"
            :class="isMySide(side) ? 'font-bold' : 'font-semibold'"
            >{{ side.teamName ?? side.players.map((p) => p.displayName).join(' / ') }}</span
          >
          <MvpBadge v-if="side.players.some((p) => p.isMvp)" icon-only />
          <span
            v-if="showNwayScore"
            class="shrink-0 font-headline font-black tabular-nums text-highlighted"
            >{{ side.score ?? 0 }}</span
          >
        </li>
      </ol>

      <!-- Center: left side | score | right side -->
      <div v-else class="flex items-center gap-2 pt-3 flex-1 justify-center">
        <!-- Left side (my side when player mode, side A when neutral) -->
        <div class="flex-1 flex flex-col items-center gap-1 relative">
          <div
            v-if="entry.status !== 'cancelled' && leftSide?.isWinner"
            class="absolute -top-6 left-1/2 -translate-x-1/2"
          >
            <i class="fa fa-trophy text-yellow-500 flex-shrink-0 text-xs"></i>
          </div>
          <PlayerAvatarStack :players="leftSide?.players ?? []" size="md" />
          <span
            v-if="leftSide?.teamName"
            class="max-w-full truncate text-center text-xs font-semibold uppercase tracking-wide text-primary"
            >{{ leftSide.teamName }}</span
          >
          <div class="flex flex-col items-center gap-0.5">
            <span
              v-for="player in (leftSide?.players ?? []).slice(0, 2)"
              :key="player.id"
              class="flex max-w-full items-center justify-center gap-1"
            >
              <span
                class="font-label font-semibold tracking-tight truncate text-center text-highlighted min-w-0"
                >{{ player.displayName }}</span
              >
              <MvpBadge v-if="player.isMvp" icon-only />
            </span>
          </div>
        </div>

        <!-- Score (only when scoreEnabled and scores exist) -->
        <div
          v-if="showScore"
          class="font-headline text-2xl font-black tracking-tighter flex items-center gap-1.5 shrink-0"
          :class="scoreColorClass"
        >
          <span>{{ leftSide?.score ?? 0 }}</span>
          <span class="text-base">-</span>
          <span>{{ rightSide?.score ?? 0 }}</span>
        </div>
        <div
          v-else
          class="font-headline text-2xl tracking-tighter flex items-center gap-1.5 shrink-0"
        >
          {{ t('matchCard.vs') }}
        </div>

        <!-- Right side (opponent when player mode, side B when neutral) -->
        <div class="flex-1 flex flex-col items-center gap-1 relative">
          <div
            v-if="entry.status !== 'cancelled' && rightSide?.isWinner"
            class="absolute -top-6 left-1/2 -translate-x-1/2"
          >
            <i class="fa fa-trophy text-yellow-500 shrink-0 text-xs"></i>
          </div>
          <PlayerAvatarStack :players="rightSide?.players ?? []" size="md" />
          <span
            v-if="rightSide?.teamName"
            class="max-w-full truncate text-center text-xs font-semibold uppercase tracking-wide text-primary"
            >{{ rightSide.teamName }}</span
          >
          <div class="flex flex-col items-center gap-0.5">
            <span
              v-for="player in (rightSide?.players ?? []).slice(0, 2)"
              :key="player.id"
              class="flex max-w-full items-center justify-center gap-1"
            >
              <span
                class="font-label font-semibold tracking-tight truncate text-center text-highlighted min-w-0"
                >{{ player.displayName }}</span
              >
              <MvpBadge v-if="player.isMvp" icon-only />
            </span>
          </div>
        </div>
      </div>

      <!-- Footer: date + status + link -->
      <div class="flex justify-between items-center mt-auto pt-2 border-t border-slate-700/10">
        <div class="flex flex-wrap gap-3">
          <div class="flex items-center gap-1.5">
            <span
              class="flex h-1.5 w-1.5 rounded-full shrink-0"
              :class="statusDotClass(entry.status)"
            ></span>
            <span
              class="font-label text-[10px] uppercase font-bold tracking-tighter"
              :class="statusTextClass(entry.status)"
            >
              {{ statusLabel(entry.status) }}
            </span>
          </div>
          <span class="font-label text-xs text-muted uppercase">
            {{ formatDate(entry.playedAt) }}
          </span>
        </div>
        <RouterLink
          :to="`/matches/${entry.id}`"
          @click.stop
          class="text-muted hover:text-highlighted transition-colors active:scale-90"
        >
          <i class="fa fa-chevron-right text-xs leading-none"></i>
        </RouterLink>
      </div>
    </div>

    <!-- Bottom accent bar -->
    <div
      class="absolute bottom-0 left-0 h-0.5 w-0 transition-all duration-500 group-hover:w-full"
      :class="accentBarClass"
    ></div>
  </div>
</template>

<script setup lang="ts">
import MvpBadge from '@/components/votes/MvpBadge.vue'
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { ClientMatchCard } from '@skol-arena/shared/types/index'
import PlayerAvatarStack from '@/components/PlayerAvatarStack.vue'
import {
  isNwayMatch,
  matchFormatLabel,
  placementOutcome,
  sortByPlacement,
} from '@/utils/match-sides'
import { useMatchStatus } from '@/composables/match/match-status-style'

const props = defineProps<{
  entry: ClientMatchCard
  currentPlayerId?: string
}>()

const router = useRouter()
const { t, locale } = useI18n()
const { statusLabel, statusDotClass, statusTextClass } = useMatchStatus()

// Determine left/right sides
// Player mode: left = my side, right = opponent side
// Neutral mode: left = position 1 (A), right = position 2 (B)
const leftSide = computed(() => {
  if (props.currentPlayerId) {
    return props.entry.sides.find((s) => s.players.some((p) => p.id === props.currentPlayerId))
  }
  return props.entry.sides.find((s) => s.position === 1)
})

const rightSide = computed(() => {
  if (props.currentPlayerId) {
    return props.entry.sides.find((s) => !s.players.some((p) => p.id === props.currentPlayerId))
  }
  return props.entry.sides.find((s) => s.position === 2)
})

const isNway = computed(() => isNwayMatch(props.entry.sides))
const placedSides = computed(() => sortByPlacement(props.entry.sides))
const showNwayScore = computed(
  () => props.entry.tournament.scoreEnabled && props.entry.sides.every((s) => s.score != null),
)

function isMySide(side: ClientMatchCard['sides'][number]): boolean {
  return !!props.currentPlayerId && side.players.some((p) => p.id === props.currentPlayerId)
}

const outcome = computed((): 'WIN' | 'LOSS' | 'DRAW' => {
  // With three sides or more, a place can earn MMR without being a win: the
  // placement says it, not the sign of the delta.
  if (isNway.value) return placementOutcome(props.entry.sides, leftSide.value) ?? 'DRAW'
  if (props.entry.mmrDelta != null) {
    if (props.entry.mmrDelta > 0) return 'WIN'
    if (props.entry.mmrDelta < 0) return 'LOSS'
    return 'DRAW'
  }
  if (!leftSide.value) return 'DRAW'
  if (leftSide.value.isWinner) return 'WIN'
  if (rightSide.value?.isWinner) return 'LOSS'
  return 'DRAW'
})

const outcomeLabel = computed(() => {
  if (outcome.value === 'WIN') return t('matchCard.win')
  if (outcome.value === 'LOSS') return t('matchCard.loss')
  return t('matchCard.draw')
})

const resultBadgeClass = computed(() => {
  if (outcome.value === 'WIN') return 'bg-match-win/10 border-match-win/30 text-match-win'
  if (outcome.value === 'LOSS') return 'bg-match-loss/10 border-match-loss/30 text-match-loss'
  return 'bg-slate-700/50 border-slate-600 text-muted'
})

const accentBarClass = computed(() => {
  if (props.currentPlayerId) {
    if (outcome.value === 'WIN') return 'bg-match-win'
    if (outcome.value === 'LOSS') return 'bg-match-loss'
    return 'bg-match-neutral'
  }
  return 'bg-primary'
})

const showScore = computed(() => {
  return (
    props.entry.tournament.scoreEnabled &&
    leftSide.value?.score != null &&
    rightSide.value?.score != null
  )
})

const scoreColorClass = computed(() => {
  if (!props.currentPlayerId) return 'text-highlighted'
  if (outcome.value === 'WIN') return 'text-match-win'
  if (outcome.value === 'LOSS') return 'text-match-loss/80'
  return 'text-match-neutral'
})

const formatBadge = computed(() => {
  if (isNway.value) {
    const sidesLabel = (count: number) => t('matchFormat.sideCount', { count })
    return matchFormatLabel(props.entry.sides, sidesLabel, leftSide.value?.position)
  }
  const a = leftSide.value?.players.length ?? '?'
  const b = rightSide.value?.players.length ?? '?'
  return `${a}v${b}`
})

function mmrPillClass(delta: number) {
  if (delta > 0) return 'bg-match-win/15 text-match-win border-match-win/30'
  if (delta < 0) return 'bg-match-loss/15 text-match-loss border-match-loss/30'
  return 'bg-match-neutral/15 text-match-neutral border-match-neutral/30'
}

function formatDate(date: Date | string | undefined) {
  if (!date) return '-'
  return new Date(date).toLocaleDateString(locale.value, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function navigateToMatch(matchId: string) {
  router.push(`/matches/${matchId}`)
}
</script>
