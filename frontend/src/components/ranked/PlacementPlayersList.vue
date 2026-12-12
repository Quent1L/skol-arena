<template>
  <div class="rounded-2xl overflow-hidden bg-surface-dim border border-outline-variant">
    <!-- Section header -->
    <div class="flex items-center gap-2.5 bg-surface-container px-4 py-3">
      <i class="fa fa-hourglass-half text-sm w-4 text-center shrink-0 text-muted" />
      <span class="font-bold text-sm text-default">{{
        t('rankedLeaderboard.placementSection')
      }}</span>
      <span class="text-xs text-muted ml-auto shrink-0">{{
        t('rankedLeaderboard.placementUnranked')
      }}</span>
    </div>

    <!-- Player rows: progress only, no MMR and no rank — they are not ranked yet. -->
    <RouterLink
      v-for="(player, idx) in props.players"
      :key="player.player?.id ?? idx"
      :to="player.player ? playerLink(player.player.id, props.tournamentId) : '#'"
      class="flex items-center gap-3 px-4 py-2.5 border-t border-outline-variant transition-colors duration-[120ms]"
      :class="
        player.player?.id === props.currentUserId
          ? 'bg-mode-ranked-container'
          : 'hover:bg-surface-container'
      "
    >
      <div class="font-mono w-6 text-center text-sm font-semibold text-muted shrink-0">
        <i class="fa fa-question" />
      </div>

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
        <div class="flex items-center justify-between gap-2">
          <span class="text-[11px] text-muted tabular-nums">{{ progressLabel(player) }}</span>
          <RecentFormBadges
            v-if="player.recentResults?.length"
            :results="
              player.recentResults.map((r) =>
                r.outcome === 'win' ? 'V' : r.outcome === 'loss' ? 'D' : 'N',
              )
            "
          />
        </div>
        <div class="mt-1.5 h-1 rounded-full bg-surface-container-highest overflow-hidden">
          <div
            class="h-full rounded-full bg-slate-400"
            :style="{ width: `${placementProgress(player)}%` }"
          />
        </div>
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
import RecentFormBadges from '@/components/player/RecentFormBadges.vue'

const { t } = useI18n()

const props = defineProps<{
  players: ClientPlayerMmr[]
  /** Matches needed to be ranked — the denominator of the progress shown here. */
  placementMatches: number
  currentUserId?: string
  tournamentId?: string
}>()

function progressLabel(player: ClientPlayerMmr): string {
  return t('rankedLeaderboard.placementProgress', {
    played: player.matchesPlayed,
    total: props.placementMatches,
  })
}

function placementProgress(player: ClientPlayerMmr): number {
  if (props.placementMatches <= 0) return 100
  return Math.min(100, Math.round((player.matchesPlayed / props.placementMatches) * 100))
}
</script>
