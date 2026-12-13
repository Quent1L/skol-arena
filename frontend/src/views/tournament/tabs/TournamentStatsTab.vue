<template>
  <div>
    <!-- Loading. A background refresh reuses this same flag, so the guard keeps the
         stats already on screen instead of blanking them mid-read. -->
    <div
      v-if="store.tournamentStatsLoading && !store.tournamentStats"
      class="flex justify-center py-16"
    >
      <UIcon name="i-lucide-loader-circle" class="size-10 animate-spin text-muted" />
    </div>

    <div
      v-else-if="store.statsError"
      class="flex flex-col items-center py-16 text-match-loss gap-3"
    >
      <i class="fa fa-triangle-exclamation text-3xl" />
      <p>{{ store.statsError }}</p>
    </div>

    <template v-else-if="store.tournamentStats">
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <!-- Weekly MMR movers (ranked seasons only) -->
        <div
          v-if="hasWeeklyMmr"
          class="lg:col-span-2 bg-surface-container-low rounded-xl border border-outline-variant p-6"
        >
          <h2 class="text-base font-semibold text-white mb-4">
            <i class="fa fa-calendar-week mr-2 text-mode-championship" />
            {{ t('tournamentStatsTab.weeklyMmr.title') }}
          </h2>
          <WeeklyMmrLeaders
            :gainers="store.weeklyMmrLeaders!.gainers"
            :losers="store.weeklyMmrLeaders!.losers"
            :tournament-id="store.tournament?.id"
          />
          <div
            v-if="voteStats?.fairPlayOfTheWeek || voteStats?.mvpOfTheWeek"
            class="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6 mt-4 pt-4 border-t border-outline-variant"
          >
            <VoteOfTheWeek
              v-if="voteStats?.fairPlayOfTheWeek"
              kind="fairPlay"
              :players="voteStats.fairPlayOfTheWeek.players"
              :count="voteStats.fairPlayOfTheWeek.ups"
              :tournament-id="store.tournament?.id"
            />
            <VoteOfTheWeek
              v-if="voteStats?.mvpOfTheWeek"
              kind="mvp"
              :players="voteStats.mvpOfTheWeek.players"
              :count="voteStats.mvpOfTheWeek.titles"
              :tournament-id="store.tournament?.id"
            />
          </div>
        </div>

        <!-- Fair-play / MVP rankings -->
        <VoteStatsCards
          v-if="votesEnabled"
          :stats="voteStats"
          :hide-weekly="hasWeeklyMmr"
          :tournament-id="store.tournament?.id"
          :min-votes="resolveVoteConfig(store.tournament?.voteConfig).fairPlayMinVotes"
        />

        <!-- Match outcome breakdown -->
        <div
          v-if="hasOutcomeTypes"
          class="bg-surface-container-low rounded-xl border border-outline-variant p-6"
        >
          <h2 class="text-base font-semibold text-white mb-4">
            <i class="fa fa-chart-pie mr-2 text-primary" />
            {{ t('tournamentStatsTab.outcomeDistribution.title') }}
          </h2>
          <div v-if="isMounted" class="flex flex-col sm:flex-row items-center gap-6">
            <MatchOutcomeDistribution
              class="w-full"
              :items="
                store.tournamentStats.outcomeDistribution.map((o) => ({
                  label: o.outcomeTypeName ?? 'Standard',
                  count: o.count,
                }))
              "
            />
          </div>
          <p v-else class="text-muted text-sm">
            {{ t('tournamentStatsTab.outcomeDistribution.empty') }}
          </p>
        </div>

        <!-- Momentum -->
        <div class="bg-surface-container-low rounded-xl border border-outline-variant p-6">
          <h2 class="text-base font-semibold text-white mb-4">
            <i class="fa fa-chart-bar mr-2 text-mode-championship" />
            {{ t('tournamentStatsTab.activity.title') }}
          </h2>
          <div v-if="isMounted && momentumChartData" class="h-48">
            <AppChart type="line" :data="momentumChartData" :options="lineOptions" class="h-full" />
          </div>
          <p v-else class="text-muted text-sm">
            {{ t('tournamentStatsTab.activity.empty') }}
          </p>
        </div>

        <!-- Best team (flex only) -->
        <TopPlayersCard
          v-if="store.tournament!.teamMode === 'flex' && bestTeamsItems.length"
          :title="t('tournamentStatsTab.bestTeams.title')"
          icon="fa fa-trophy"
          icon-class="text-gold"
          :tooltip="weightedTooltip('bestTeams')"
          bar-class="bg-gold"
          :items="bestTeamsItems"
          :is-low-sample="store.tournamentStats.bestTeams.isLowSample"
          :tournament-id="store.tournament?.id"
        />

        <!-- Win streaks -->
        <StreakLeadersCard
          v-if="store.tournamentStats.winStreaks.length"
          :title="t('tournamentStatsTab.winStreaks.title')"
          icon="fa fa-fire"
          variant="orange"
          :entries="store.tournamentStats.winStreaks"
          :unit-label="t('tournamentStatsTab.winStreaks.consecutiveWins')"
          :tooltip="t('tournamentStatsTab.winStreaks.tooltip')"
          :tournament-id="store.tournament?.id"
        />

        <!-- Current losing streaks -->
        <StreakLeadersCard
          v-if="store.tournamentStats.lossStreaks.length"
          :title="t('tournamentStatsTab.lossStreaks.title')"
          icon="fa fa-skull-crossbones"
          variant="red"
          :entries="store.tournamentStats.lossStreaks"
          :unit-label="t('tournamentStatsTab.lossStreaks.consecutiveLosses')"
          :tooltip="t('tournamentStatsTab.lossStreaks.tooltip')"
          :tournament-id="store.tournament?.id"
        />

        <!-- Best unbeaten streaks -->
        <StreakLeadersCard
          v-if="store.tournamentStats.invincibleStreaks.length"
          :title="t('tournamentStatsTab.invincibleStreaks.title')"
          icon="fa fa-shield"
          variant="blue"
          :entries="store.tournamentStats.invincibleStreaks"
          :unit-label="t('tournamentStatsTab.invincibleStreaks.unbeatenMatches')"
          :tooltip="t('tournamentStatsTab.invincibleStreaks.tooltip')"
          :tournament-id="store.tournament?.id"
        />

        <!-- Best solo player (asymmetric only) -->
        <TopPlayersCard
          v-if="bestAsymmetricSoloItems.length"
          :title="t('tournamentStatsTab.bestAsymmetricSolo.title')"
          icon="fa fa-user-shield"
          icon-class="text-primary"
          :tooltip="weightedTooltip('bestAsymmetricSolo')"
          bar-class="bg-primary-container"
          :items="bestAsymmetricSoloItems"
          :is-low-sample="store.tournamentStats.bestAsymmetricSoloPlayers.isLowSample"
          :tournament-id="store.tournament?.id"
        />

        <!-- Best 1v1 player; with fixed teams, the same board ranks the teams -->
        <TopPlayersCard
          v-if="bestSoloItems.length"
          :title="
            t(
              teamBoards
                ? 'tournamentStatsTab.bestTeams.title'
                : 'tournamentStatsTab.bestSolo.title',
            )
          "
          :icon="teamBoards ? 'fa fa-users' : 'fa fa-user'"
          icon-class="text-match-win"
          :tooltip="weightedTooltip(teamBoards ? 'bestTeams' : 'bestSolo')"
          bar-class="bg-match-win"
          :items="bestSoloItems"
          :is-low-sample="store.tournamentStats.bestSoloPlayers.isLowSample"
          :tournament-id="store.tournament?.id"
        />

        <!-- Best 2v2 player (flex only) -->
        <TopPlayersCard
          v-if="store.tournament!.teamMode === 'flex' && bestDuoItems.length"
          :title="t('tournamentStatsTab.bestDuo.title')"
          icon="fa fa-user-group"
          icon-class="text-primary"
          :tooltip="weightedTooltip('bestDuo')"
          bar-class="bg-primary-container"
          :items="bestDuoItems"
          :is-low-sample="store.tournamentStats.bestDuoPlayers.isLowSample"
          :tournament-id="store.tournament?.id"
        />

        <!-- Fun stats by outcome type -->
        <div
          v-if="store.tournamentStats.outcomeTypeFunStats.length"
          class="lg:col-span-2 bg-surface-container-low rounded-xl border border-outline-variant p-3 sm:p-6"
        >
          <h2 class="text-base font-semibold text-white mb-4">
            <i class="fa fa-star mr-2 text-gold" />
            {{ t('tournamentStatsTab.outcomeTypeFunStats.title') }}
          </h2>
          <OutcomeTypeFunStats
            :stats="store.tournamentStats.outcomeTypeFunStats"
            :tournament-id="store.tournament?.id"
          />
        </div>

        <!-- Empty state -->
        <div
          v-if="!store.tournamentStats.totalFinalized"
          class="lg:col-span-2 bg-surface-container-low rounded-xl border border-outline-variant p-12 text-center"
        >
          <i class="fa fa-chart-bar text-4xl text-gray-700 mb-4 block" />
          <p class="text-muted">
            {{ t('tournamentStatsTab.emptyStats') }}
          </p>
        </div>
      </div>
      <!-- end grid -->
    </template>
  </div>
</template>

<script setup lang="ts">
import { CHART_AREA, CHART_LINE } from '@/utils/chart-colors'
import { computed, onMounted, onBeforeUnmount, provide, ref, nextTick, watch } from 'vue'
import { STAT_ROWS_ARE_PLAYERS } from '@/utils/player-link'
import VoteOfTheWeek from '@/components/votes/VoteOfTheWeek.vue'
import AppChart from '@/components/charts/AppChart.vue'
import VoteStatsCards from '@/components/votes/VoteStatsCards.vue'
import { useI18n } from 'vue-i18n'
import { useTournamentDetailStore } from '@/stores/tournamentDetail.store'
import { formatDate } from 'date-fns'
import {
  MIN_WEIGHTED_RATE_MATCHES,
  type BestDuoEntry,
  resolveVoteConfig,
  type TournamentVoteStats,
  type VoteStatsUpdatedPayload,
} from '@skol-arena/shared/types/index'
import { votesApi } from '@/composables/votes/votes.api'
import { getCurrentWeekStart } from '@/composables/ranked/ranked.service'
import { onWsEvent } from '@/composables/notification/notification.socket'
import TopPlayersCard, { type TopPlayerItem } from '@/components/tournament/TopPlayersCard.vue'
import MatchOutcomeDistribution from '@/components/stats/MatchOutcomeDistribution.vue'
import OutcomeTypeFunStats from '@/components/stats/OutcomeTypeFunStats.vue'
import StreakLeadersCard from '@/components/stats/StreakLeadersCard.vue'
import WeeklyMmrLeaders from '@/components/ranked/WeeklyMmrLeaders.vue'

const store = useTournamentDetailStore()

// Fixed teams: every board ranks teams, whose ids lead to no player page.
const teamBoards = computed(() => store.tournamentStats?.subject === 'team')
provide(
  STAT_ROWS_ARE_PLAYERS,
  computed(() => !teamBoards.value),
)

const votesEnabled = computed(
  () =>
    !!store.tournament?.voteConfig?.fairPlayEnabled || !!store.tournament?.voteConfig?.mvpEnabled,
)
const { t } = useI18n()

// Shared by the "This week" card (players of the week) and the vote rankings.
const voteStats = ref<TournamentVoteStats | null>(null)
const voteStatsTournamentId = computed(() =>
  votesEnabled.value ? store.tournament?.id : undefined,
)
let voteStatsRequest = 0

async function loadVoteStats() {
  const id = voteStatsTournamentId.value
  const request = ++voteStatsRequest
  try {
    // Same local Monday as the weekly MMR movers: one boundary for the whole card.
    const stats = id ? await votesApi.publicStats(id, getCurrentWeekStart().toISOString()) : null
    // Live refreshes can overlap: only the latest answer lands.
    if (request === voteStatsRequest) voteStats.value = stats
  } catch {
    // Optional cards: they drop out rather than take the tab down.
    if (request === voteStatsRequest) voteStats.value = null
  }
}

// A refetched tournament stats object means a match was validated: its votes count now.
watch([voteStatsTournamentId, () => store.tournamentStats], loadVoteStats, { immediate: true })

const offVoteStatsWs = onWsEvent<VoteStatsUpdatedPayload>('vote_stats_updated', (data) => {
  if (data.tournamentId === voteStatsTournamentId.value) void loadVoteStats()
})

const isMounted = ref(false)

onMounted(async () => {
  await Promise.all([store.ensureStats(), store.ensureWeeklyMmrLeaders()])
  await nextTick()
  isMounted.value = true
})

onBeforeUnmount(() => {
  isMounted.value = false
  offVoteStatsWs()
})

const momentumChartData = computed(() => {
  const stats = store.tournamentStats
  if (!stats || !stats.momentum.length) return null
  return {
    labels: stats.momentum.map((d) => formatDate(d.date, 'dd/MM')),
    datasets: [
      {
        label: t('tournamentStatsTab.chartLabel'),
        data: stats.momentum.map((d) => d.matchCount),
        borderColor: CHART_LINE,
        backgroundColor: CHART_AREA,
        fill: true,
      },
    ],
  }
})

const lineOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { display: false },
  },
  scales: {
    y: {
      beginAtZero: true,
      ticks: { stepSize: 1 },
    },
  },
  elements: {
    line: { tension: 0.4 },
    point: { radius: 3 },
  },
}

const hasWeeklyMmr = computed(() => {
  const weekly = store.weeklyMmrLeaders
  return !!weekly && (weekly.gainers.length > 0 || weekly.losers.length > 0)
})

const hasOutcomeTypes = computed(() =>
  (store.tournamentStats?.outcomeDistribution ?? []).some((o) => o.outcomeTypeName),
)

/**
 * The cards rank on the weighted rate but show the raw one, so the tooltip is the only
 * place the reader can learn why a lower percentage sits higher.
 */
function weightedTooltip(card: string): string {
  return t(`tournamentStatsTab.${card}.tooltip`, { count: MIN_WEIGHTED_RATE_MATCHES })
}

/** "12 matchs · 9V 3D" — the sample size the ranking weights, then the record itself. */
function sampleLabel(matchesPlayed: number, wins: number, losses: number): string {
  return `${t('tournamentStatsTab.outcomeTypeFunStats.matchCount', { count: matchesPlayed }, matchesPlayed)} · ${t('tournamentStatsTab.record', { wins, losses })}`
}

const bestTeamsItems = computed<TopPlayerItem[]>(() =>
  (store.tournamentStats?.bestTeams.entries ?? []).map((team) => ({
    id: team.entryId,
    players: team.players.map((p) => ({
      id: p.playerId,
      displayName: p.displayName,
      shortName: p.shortName,
    })),
    winRate: team.winRate,
    score: team.score,
    subLabel: sampleLabel(team.matchesPlayed, team.wins, team.losses),
    rank: team.rank,
    tiedCount: team.tiedCount,
  })),
)

/** The player cards differ only by which list they read: same row shape for all three. */
function toPlayerItems(players: BestDuoEntry[] | undefined): TopPlayerItem[] {
  return (players ?? []).map((p) => ({
    id: p.playerId,
    players: [{ id: p.playerId, displayName: p.displayName, shortName: p.shortName }],
    winRate: p.winRate,
    score: p.score,
    subLabel: sampleLabel(p.matchesPlayed, p.wins, p.losses),
    rank: p.rank,
    tiedCount: p.tiedCount,
  }))
}

const bestDuoItems = computed(() => toPlayerItems(store.tournamentStats?.bestDuoPlayers.entries))

const bestSoloItems = computed(() => toPlayerItems(store.tournamentStats?.bestSoloPlayers.entries))

const bestAsymmetricSoloItems = computed(() =>
  toPlayerItems(store.tournamentStats?.bestAsymmetricSoloPlayers.entries),
)
</script>
