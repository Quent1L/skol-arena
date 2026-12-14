<template>
  <div class="rounded-2xl bg-surface-container-low border border-outline-variant p-4">
    <div class="font-label text-sm font-semibold text-white/85 mb-3 flex items-center">
      {{ t('h2hRivalries.title') }}
      <InfoTooltip v-if="tooltip" :text="tooltip" class="ml-1 shrink-0" />
    </div>
    <div class="space-y-1.5">
      <div
        v-for="h in stats"
        :key="h.opponentId"
        class="flex items-center justify-between py-1.5 border-b border-outline-variant last:border-0"
      >
        <RouterLink
          :to="playerLink(h.opponentId, tournamentId)"
          class="flex items-center gap-2 text-sm font-medium text-primary hover:text-primary min-w-0"
        >
          <PlayerAvatar
            :name="h.displayName"
            :player-id="h.opponentId"
            size="xs"
            shape="square"
            class="shrink-0"
          />
          <span class="truncate">{{ h.displayName }}</span>
        </RouterLink>
        <div class="flex items-center gap-2 text-xs shrink-0">
          <span class="text-match-win">{{ h.wins }}{{ t('h2hRivalries.winSuffix') }}</span>
          <span v-if="h.draws" class="text-muted"
            >{{ h.draws }}{{ t('h2hRivalries.drawSuffix') }}</span
          >
          <span class="text-match-loss">{{ h.losses }}{{ t('h2hRivalries.lossSuffix') }}</span>
          <span
            class="ml-1 px-1.5 py-0.5 rounded text-[10px] font-bold"
            :class="
              h.winRate > 55
                ? 'bg-success-container text-match-win'
                : h.winRate < 45
                  ? 'bg-error-container text-match-loss'
                  : 'bg-surface-container-high text-muted'
            "
            >{{ h.winRate }}%</span
          >
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import InfoTooltip from '@/components/InfoTooltip.vue'
import type { PlayerH2HStat } from '@skol-arena/shared/types/index'
import { playerLink } from '@/utils/player-link'

defineProps<{
  stats: PlayerH2HStat[]
  tooltip?: string
  tournamentId?: string
}>()

const { t } = useI18n()
</script>
