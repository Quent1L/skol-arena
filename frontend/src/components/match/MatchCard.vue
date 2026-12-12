<template>
  <div
    class="group relative overflow-hidden rounded-xl bg-surface-container-low border border-outline-variant hover:bg-surface-container transition duration-300 cursor-pointer flex flex-col"
    @click="navigateToMatch(entry.id)"
  >
    <div class="relative z-10 flex flex-1 flex-col px-3 pt-2.5 pb-2">
      <!-- One line of context: where the match stands, when, what format. Then the
           result pills. The sides follow as rows: the card reads like a scoreboard. -->
      <div class="mb-1.5 flex items-center justify-between gap-2">
        <div class="flex min-w-0 items-center gap-1.5 text-xs">
          <span
            class="flex h-1.5 w-1.5 shrink-0 rounded-full"
            :class="statusDotClass(entry.status)"
          />
          <span class="shrink-0 font-semibold" :class="statusTextClass(entry.status)">
            {{ statusLabel(entry.status) }}
          </span>
          <span class="min-w-0 truncate text-muted">
            · {{ formatDate(entry.playedAt) }} · {{ formatBadge
            }}<template v-if="entry.outcomeType"> · {{ entry.outcomeType.name }}</template>
          </span>
          <RouterLink
            v-if="entry.challengeId"
            :to="{
              name: 'challenge-detail',
              params: { id: entry.tournament.id, challengeId: entry.challengeId },
            }"
            class="shrink-0 rounded-full border border-tertiary/40 bg-tertiary-container px-1.5 text-xs text-tertiary"
            data-test="match-card-challenge"
            @click.stop
          >
            <i class="fa-solid fa-khanda"></i> {{ t('matchCard.challenge') }}
          </RouterLink>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <span
            v-if="currentPlayerId && entry.pointsDelta != null"
            class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full border font-headline font-semibold tabular-nums text-sm"
            :class="mmrPillClass(entry.pointsDelta)"
          >
            <i class="fa fa-star text-xs"></i>
            {{ entry.pointsDelta > 0 ? '+' : '' }}{{ entry.pointsDelta }}
          </span>
          <span
            v-if="currentPlayerId && entry.mmrDelta != null"
            class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full border font-headline font-semibold tabular-nums text-sm"
            :class="mmrPillClass(entry.mmrDelta)"
          >
            <i class="fa fa-bolt text-xs"></i>
            {{ entry.mmrDelta > 0 ? '+' : '' }}{{ entry.mmrDelta }}
          </span>
          <span
            v-if="currentPlayerId"
            class="font-headline text-xs font-semibold px-1.5 py-0.5 rounded border"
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
          :class="isMySide(side) ? 'bg-surface-container-high' : ''"
        >
          <span
            class="w-5 shrink-0 text-center font-headline font-semibold tabular-nums"
            :class="side.rank === 1 && entry.status !== 'cancelled' ? 'text-gold' : 'text-muted'"
            >{{ side.rank ?? '–' }}</span
          >
          <PlayerAvatarStack :players="side.players" size="sm" />
          <span
            class="min-w-0 flex-1 truncate font-label text-sm text-highlighted"
            :class="isMySide(side) ? 'font-semibold' : 'font-medium'"
            >{{ side.teamName ?? side.players.map((p) => p.displayName).join(' / ') }}</span
          >
          <MvpBadge v-if="side.players.some((p) => p.isMvp)" icon-only />
          <span
            v-if="showNwayScore"
            class="shrink-0 font-headline font-semibold tabular-nums text-highlighted"
            >{{ side.score ?? 0 }}</span
          >
        </li>
      </ol>

      <!-- Two sides: my side first in player mode, A then B otherwise -->
      <ul v-else class="flex flex-1 flex-col gap-0.5" data-testid="match-card-duel">
        <li
          v-for="side in duelSides"
          :key="side.position"
          class="flex items-center gap-2 rounded-md px-1.5 py-1"
          :class="isMySide(side) ? 'bg-surface-container-high' : ''"
        >
          <PlayerAvatarStack :players="side.players" size="sm" />
          <span
            class="min-w-0 flex-1 truncate text-sm"
            :class="
              side.isWinner || !hasWinner
                ? 'font-semibold text-highlighted'
                : 'font-medium text-muted'
            "
            >{{ side.teamName ?? side.players.map((p) => p.displayName).join(' / ') }}</span
          >
          <MvpBadge v-if="side.players.some((p) => p.isMvp)" icon-only />
          <i
            v-if="hasWinner && side.isWinner"
            class="fa fa-trophy shrink-0 text-xs text-gold"
            :aria-label="t('matchCard.winner')"
          />
          <span
            v-if="showScore"
            class="w-7 shrink-0 text-right font-headline text-lg font-semibold tabular-nums"
            :class="side.isWinner || !hasWinner ? 'text-highlighted' : 'text-muted'"
            >{{ side.score ?? 0 }}</span
          >
        </li>
      </ul>
    </div>

    <!-- Bottom accent bar -->
    <div
      class="absolute bottom-0 left-0 h-0.5 w-0 transition duration-500 group-hover:w-full"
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
const duelSides = computed(() => [leftSide.value, rightSide.value].filter((side) => !!side))
/** A cancelled match or a draw crowns nobody: both rows then read at full strength. */
const hasWinner = computed(
  () => props.entry.status !== 'cancelled' && duelSides.value.some((side) => side.isWinner),
)
const placedSides = computed(() => sortByPlacement(props.entry.sides))
/** A scheduled match is stored at 0-0, which would read as a result. */
const hasScore = computed(
  () => props.entry.tournament.scoreEnabled && props.entry.status !== 'scheduled',
)
const showNwayScore = computed(
  () => hasScore.value && props.entry.sides.every((s) => s.score != null),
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
  return 'bg-surface-container-high border-outline-variant text-muted'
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
  return hasScore.value && leftSide.value?.score != null && rightSide.value?.score != null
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
