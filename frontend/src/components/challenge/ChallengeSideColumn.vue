<template>
  <div class="relative flex min-w-0 flex-1 flex-col items-center gap-1">
    <div v-if="isWinner" class="absolute -top-6 left-1/2 -translate-x-1/2">
      <i class="fa fa-trophy shrink-0 text-xs text-warning" aria-hidden="true"></i>
    </div>
    <PlayerAvatarStack :players="players" size="md" />
    <RouterLink
      v-for="player in players"
      :key="player.id"
      :to="{ path: `/players/${player.id}`, query: { tournamentId: challenge.tournamentId } }"
      class="font-label max-w-full min-w-0 truncate text-center font-semibold tracking-tight text-highlighted transition-colors hover:text-primary"
    >
      {{ player.displayName }}
    </RouterLink>
    <span class="font-headline text-xs font-medium tabular-nums" data-test="challenge-side-stakes">
      <template v-if="applied !== null">
        <span :class="applied >= 0 ? 'text-match-win' : 'text-match-loss'">{{
          formatSigned(applied)
        }}</span>
      </template>
      <template v-else-if="showStakes">
        <span class="text-match-win">{{ formatSigned(stakes.win) }}</span>
        <span class="text-muted"> / </span>
        <span class="text-match-loss">{{ formatSigned(-stakes.lose) }}</span>
      </template>
    </span>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import type { ChallengeSide, ClientChallenge } from '@skol-arena/shared/types/index'
import PlayerAvatarStack from '@/components/PlayerAvatarStack.vue'
import { appliedStake, formatSigned, playersOf, sideStakes } from '@/utils/challenge-display'

const props = defineProps<{ challenge: ClientChallenge; side: ChallengeSide }>()

const players = computed(() => playersOf(props.challenge, props.side))
const stakes = computed(() => sideStakes(props.challenge, props.side))
const applied = computed(() => appliedStake(props.challenge, props.side))
const isWinner = computed(() => props.challenge.winnerSide === props.side)
// An expired challenge settled nothing: no amount to show.
const showStakes = computed(() => ['pending', 'active'].includes(props.challenge.status))
</script>
