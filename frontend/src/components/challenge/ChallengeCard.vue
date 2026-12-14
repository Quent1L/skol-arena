<template>
  <div
    class="group relative flex cursor-pointer flex-col overflow-hidden rounded-xl border border-outline-variant bg-surface-container-low transition duration-300 hover:bg-surface-container"
    data-test="challenge-card"
    @click="open"
  >
    <div class="relative z-10 flex flex-1 flex-col px-3 pt-2.5 pb-2">
      <!-- Same shape as the match card: one line of context, then the sides as
           scoreboard rows, the wins of each as dots at the end. -->
      <div class="mb-1.5 flex min-w-0 items-center gap-1.5 text-xs">
        <span
          class="flex h-1.5 w-1.5 shrink-0 rounded-full"
          :class="statusDotClass(challenge.status)"
        />
        <span class="shrink-0 font-semibold text-highlighted">
          {{ t(`challengeStatus.${challenge.status}`) }}
        </span>
        <span class="min-w-0 truncate text-muted" data-test="challenge-footer">
          · <i class="fa-solid fa-khanda text-tertiary" aria-hidden="true"></i>
          {{
            t('challengeCard.header', {
              format: formatLabel(challenge.format),
              stake: challenge.stake,
            })
          }}<template v-if="footer"> · {{ footer }}</template>
        </span>
      </div>

      <ul class="flex flex-1 flex-col gap-0.5">
        <li
          v-for="side in sides"
          :key="side.side"
          class="flex items-center gap-2 rounded-md px-1.5 py-1"
        >
          <PlayerAvatarStack :players="side.players" size="sm" />
          <span
            class="min-w-0 flex-1 truncate text-sm"
            :class="
              side.isWinner || !challenge.winnerSide
                ? 'font-semibold text-highlighted'
                : 'font-medium text-muted'
            "
            >{{ side.players.map((p) => p.displayName).join(' / ') }}</span
          >
          <i
            v-if="side.isWinner"
            class="fa fa-trophy shrink-0 text-xs text-gold"
            :aria-label="t('matchCard.winner')"
          />
          <span
            class="shrink-0 font-headline text-xs font-medium tabular-nums"
            data-test="challenge-side-stakes"
          >
            <span v-if="side.applied !== null" :class="stakeClass(side.applied)">{{
              formatSigned(side.applied)
            }}</span>
            <template v-else-if="showStakes">
              <span class="text-match-win">{{ formatSigned(side.stakes.win) }}</span>
              <span class="text-muted"> / </span>
              <span class="text-match-loss">{{ formatSigned(-side.stakes.lose) }}</span>
            </template>
          </span>
          <ChallengePips
            v-if="showScore"
            :wins="side.wins"
            :total="winsToDecide"
            :aria-label="t('challengeCard.wins', { n: side.wins, total: winsToDecide })"
            data-test="challenge-score"
          />
        </li>
      </ul>

      <slot name="actions" />
    </div>

    <div
      class="absolute bottom-0 left-0 h-0.5 w-0 bg-tertiary transition duration-500 group-hover:w-full"
    ></div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import {
  WINS_TO_DECIDE,
  type ChallengeSide,
  type ClientChallenge,
} from '@skol-arena/shared/types/index'
import PlayerAvatarStack from '@/components/PlayerAvatarStack.vue'
import ChallengePips from './ChallengePips.vue'
import {
  answeredCount,
  appliedStake,
  formatLabel,
  formatSigned,
  playersOf,
  sideStakes,
  statusDotClass,
  timeLeft,
} from '@/utils/challenge-display'

const props = defineProps<{ challenge: ClientChallenge }>()

const { t, locale } = useI18n()
const router = useRouter()

function open() {
  router.push({
    name: 'challenge-detail',
    params: { id: props.challenge.tournamentId, challengeId: props.challenge.id },
  })
}

const sides = computed(() =>
  (['A', 'B'] as ChallengeSide[]).map((side) => ({
    side,
    players: playersOf(props.challenge, side),
    stakes: sideStakes(props.challenge, side),
    applied: appliedStake(props.challenge, side),
    isWinner: props.challenge.winnerSide === side,
    wins: side === 'A' ? props.challenge.winsA : props.challenge.winsB,
  })),
)

const winsToDecide = computed(() => WINS_TO_DECIDE[props.challenge.format])

/** A series that never started has no score; a refused or withdrawn one neither. */
const showScore = computed(() =>
  ['active', 'completed', 'expired'].includes(props.challenge.status),
)
// An expired challenge settled nothing: no amount to show.
const showStakes = computed(() => ['pending', 'active'].includes(props.challenge.status))

const stakeClass = (n: number) => (n >= 0 ? 'text-match-win' : 'text-match-loss')

const footer = computed(() => {
  const c = props.challenge
  switch (c.status) {
    case 'pending': {
      const left = timeLeft(c.respondBy)
      return t('challengeCard.footer.pending', {
        answered: answeredCount(c),
        total: c.participants.length,
        left: t(`challengeCard.left.${left.unit}`, { n: left.count }),
      })
    }
    case 'active': {
      // Past the deadline a series stays open only while a match played in time awaits its result.
      if (c.deadline && new Date(c.deadline).getTime() <= Date.now()) {
        return t('challengeCard.footer.awaitingResult')
      }
      const left = timeLeft(c.deadline)
      return t('challengeCard.footer.active', {
        left: t(`challengeCard.left.${left.unit}`, { n: left.count }),
      })
    }
    case 'completed':
      return c.decidedAt
        ? t('challengeCard.footer.completed', {
            date: new Date(c.decidedAt).toLocaleDateString(locale.value, {
              day: 'numeric',
              month: 'short',
            }),
          })
        : ''
    case 'expired':
      return t('challengeCard.footer.expired')
    default:
      return ''
  }
})
</script>
