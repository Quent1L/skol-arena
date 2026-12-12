<template>
  <!-- Outcome type distribution -->
  <div
    v-if="outcomeTypeStats?.length"
    class="rounded-xl p-4 bg-surface-container-low border border-outline-variant"
  >
    <div class="font-label text-sm font-semibold text-white/85 mb-3">
      {{ t('playerMmrProfile.outcomeDistribution') }}
    </div>
    <MatchOutcomeDistribution
      :items="
        outcomeTypeStats.map((s) => ({
          label: s.outcomeTypeName,
          count: s.matchesPlayed,
          wins: s.wins,
          losses: s.losses,
          draws: s.draws,
        }))
      "
    />
  </div>

  <!-- Win rate by format: compact rows, like the head-to-head split of the comparison -->
  <div
    v-if="!fixedTeam && formatStats?.length"
    class="rounded-xl p-4 bg-surface-container-low border border-outline-variant"
    data-test="format-stats"
  >
    <div class="font-label text-sm font-semibold text-white/85 mb-3 flex items-center gap-1.5">
      {{ t('playerMmrProfile.winrateByFormat') }}
      <InfoTooltip :text="t('playerMmrProfile.formatTooltip')" />
    </div>
    <div class="space-y-1">
      <div
        v-for="format in formatStats"
        :key="[format.teamSize, ...format.opponentSizes].join('v')"
        class="grid grid-cols-[4rem_1fr_3rem_3rem] items-center text-xs px-3 py-1.5 rounded-lg bg-surface-container-high"
        data-test="format-row"
      >
        <span class="text-muted">
          <i class="fa mr-1" :class="format.teamSize === 1 ? 'fa-user' : 'fa-users'" />
          {{ formatLabel(format) }}
        </span>
        <span class="tabular-nums font-bold text-center">
          <span class="text-match-win">{{ format.wins }}</span>
          <span class="text-muted mx-1">-</span>
          <template v-if="format.draws > 0">
            <span class="text-muted">{{ format.draws }}</span>
            <span class="text-muted mx-1">-</span>
          </template>
          <span class="text-match-loss">{{ format.losses }}</span>
        </span>
        <span class="tabular-nums font-extrabold text-right" :class="winRateClass(format.winRate)"
          >{{ format.winRate }}%</span
        >
        <span class="tabular-nums text-muted text-right">{{ format.matchesPlayed }} m</span>
      </div>
    </div>
  </div>

  <!-- Partner / nemesis stats: with fixed teams, the partners are always the teammates
       and every member of a rival team has the same record against them. -->
  <PlayerRelationStats
    v-if="!fixedTeam"
    :most-frequent-partners="mostFrequentPartners"
    :best-partners="bestPartners"
    :nemeses="nemeses"
    :tournament-id="tournamentId"
  />

  <!-- Earned badges -->
  <PlayerBadges :player-id="playerId" :tournament-id="tournamentId" />
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { compactMatchFormat } from '@skol-arena/shared/types/index'
import type {
  PlayerFormatStat,
  PlayerOutcomeTypeStat,
  PlayerRelationStat,
} from '@skol-arena/shared/types/index'
import InfoTooltip from '@/components/InfoTooltip.vue'
import PlayerRelationStats from '@/components/player/PlayerRelationStats.vue'
import PlayerBadges from '@/components/player/PlayerBadges.vue'
import MatchOutcomeDistribution from '@/components/stats/MatchOutcomeDistribution.vue'
import { winRateClass } from '@/utils/win-rate-style'

/** The profile sections that hold in any mode: none of them reads the MMR. */
defineProps<{
  playerId: string
  tournamentId?: string
  outcomeTypeStats?: PlayerOutcomeTypeStat[]
  /** Record split by match format (1v1, 2v2, 2v1…), even formats first. */
  formatStats?: PlayerFormatStat[]
  mostFrequentPartners?: PlayerRelationStat[]
  bestPartners?: PlayerRelationStat[]
  nemeses?: PlayerRelationStat[]
  /** Fixed teams: drops the sections where every teammate would read the same thing. */
  fixedTeam?: boolean
}>()

const { t } = useI18n()

/** "2v1", "1v1v1" or "8×1" for an N-way match: the player's side first. */
function formatLabel(format: PlayerFormatStat): string {
  return compactMatchFormat([format.teamSize, ...format.opponentSizes], (count) =>
    t('matchFormat.sideCount', { count }),
  )
}
</script>
