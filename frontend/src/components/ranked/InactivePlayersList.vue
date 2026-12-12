<template>
  <div
    class="rounded-2xl overflow-hidden bg-surface-dim border border-outline-variant"
    data-testid="inactive-players"
  >
    <!-- Section header -->
    <div class="flex items-center gap-2.5 bg-surface-container px-4 py-3">
      <i class="fa fa-user-slash text-sm w-4 text-center shrink-0 text-muted" />
      <span class="font-bold text-sm text-default">{{
        t('rankedLeaderboard.inactiveSection')
      }}</span>
      <span class="text-xs text-muted ml-auto shrink-0">{{
        t('rankedLeaderboard.inactiveUnranked')
      }}</span>
    </div>

    <!-- Player rows: the MMR they earned stays visible, but they hold no rank. -->
    <RouterLink
      v-for="(player, idx) in props.players"
      :key="player.player?.id ?? idx"
      :to="player.player ? playerLink(player.player.id, props.tournamentId) : '#'"
      class="flex items-center gap-3 px-4 py-2.5 border-t border-outline-variant transition-colors opacity-60"
      :class="
        player.player?.id === props.currentUserId
          ? 'bg-mode-ranked-container'
          : 'hover:bg-surface-container'
      "
      data-testid="inactive-player-row"
    >
      <div class="font-mono w-6 text-center text-sm font-semibold text-muted shrink-0">—</div>

      <PlayerAvatar
        :name="player.player?.displayName ?? '?'"
        :player-id="player.player?.id"
        shape="square"
        size="sm"
        class="shrink-0"
      />

      <div class="flex-1 min-w-0">
        <div class="flex items-center gap-1.5 min-w-0">
          <span class="font-semibold text-sm truncate text-highlighted">{{
            player.player?.displayName ?? t('rankedLeaderboard.unknownPlayer')
          }}</span>
          <span
            v-if="player.player?.id === props.currentUserId"
            class="shrink-0 rounded-full bg-primary-container px-1.5 py-px text-[11px] font-semibold text-on-primary-container"
            >{{ t('rankedLeaderboard.you') }}</span
          >
        </div>
        <span class="text-[11px] text-muted tabular-nums">{{ playedLabel(player) }}</span>
      </div>

      <div class="font-mono text-base font-semibold tabular-nums text-highlighted shrink-0">
        {{ props.valueOf(player) }}
      </div>
    </RouterLink>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { playerLink } from '@/utils/player-link'
import type { ClientPlayerMmr } from '@skol-arena/shared/types/index'
import PlayerAvatar from '@/components/PlayerAvatar.vue'

const { t } = useI18n()

const props = defineProps<{
  players: ClientPlayerMmr[]
  /** The number the current view ranks on: current MMR or a season aggregate. */
  valueOf: (player: ClientPlayerMmr) => number
  currentUserId?: string
  tournamentId?: string
}>()

function playedLabel(player: ClientPlayerMmr): string {
  const number = player.matchesPlayed
  if (number === 1) return `${number} ${t('rankedLeaderboard.matchSingular')}`
  return `${number} ${t('rankedLeaderboard.matchPlural')}`
}
</script>
