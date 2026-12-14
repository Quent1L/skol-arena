<template>
  <!-- Loading (first load only) -->
  <div v-if="loading && entries.length === 0" class="flex justify-center items-center h-40">
    <UIcon
      name="i-lucide-loader-circle"
      class="size-10 animate-spin text-muted"
      data-testid="standings-spinner"
    />
  </div>

  <UAlert v-else-if="error" color="error" variant="subtle" :title="error" />

  <div v-else-if="entries.length === 0" class="text-center py-12 text-muted">
    <i class="fa fa-trophy text-3xl mb-4 block"></i>
    {{ t('standingsTable.noStandings') }}
  </div>

  <!-- Same card as a ranked tier band, so both kinds of leaderboard read alike. -->
  <div
    v-else
    class="rounded-2xl overflow-hidden bg-surface-container-low border border-outline-variant"
    :class="allowDraw ? '@container/standings-draws' : '@container/standings'"
  >
    <div class="flex items-center gap-2.5 bg-surface-container px-4 py-3">
      <i class="fa fa-trophy w-4 shrink-0 text-center text-sm text-muted" aria-hidden="true" />
      <span class="font-headline text-base font-bold text-highlighted">{{ title }}</span>
      <button
        type="button"
        class="-my-2 -mr-2 ml-auto flex size-11 shrink-0 items-center justify-center rounded-full text-muted transition-colors duration-[120ms] hover:text-highlighted"
        :aria-label="t('standingsTable.howRankingTooltip')"
        data-testid="standings-info"
        @click="emit('show-info')"
      >
        <i class="fa fa-circle-question text-sm" />
      </button>
    </div>

    <!-- Every criterion gets a column as soon as the card is wide enough for all of
         them; until then they are listed under the name. -->
    <div
      class="hidden items-center gap-2 border-t border-outline-variant py-2 pr-4 pl-3 text-xs font-semibold text-muted pointer-coarse:pr-9 standings-cols:flex"
      data-testid="standings-columns"
    >
      <div class="w-6 text-center">#</div>
      <div class="flex-1">
        {{ t(teamMode === 'flex' ? 'standingsTable.columnPlayer' : 'standingsTable.columnTeam') }}
      </div>
      <div class="flex gap-1 text-right">
        <div class="w-8">{{ t('standingsTable.columnPlayed') }}</div>
        <div class="w-8">{{ t('standingsTable.columnWins') }}</div>
        <div v-if="allowDraw" class="w-8">{{ t('standingsTable.columnDraws') }}</div>
        <div class="w-8">{{ t('standingsTable.columnLosses') }}</div>
        <div v-if="scoreEnabled" class="w-11">{{ t('standingsTable.columnScoreDiff') }}</div>
      </div>
      <div v-if="allowDraw" class="w-12 text-right">
        {{ t('standingsTable.columnWinLossRatio') }}
      </div>
      <UTooltip :text="t('standingsTable.tooltipBuchholz')">
        <div class="w-14 text-right cursor-help">{{ t('standingsTable.columnBuchholz') }}</div>
      </UTooltip>
      <UTooltip :text="t('standingsTable.tooltipVictoryQuality')">
        <div class="w-12 text-right cursor-help">
          {{ t('standingsTable.columnVictoryQuality') }}
        </div>
      </UTooltip>
      <div class="w-12 text-right">{{ t('standingsTable.columnWinRate') }}</div>
      <div class="w-10 text-right">{{ t('standingsTable.ptsUnit') }}</div>
    </div>

    <template v-for="(entry, index) in entries" :key="entry.id">
      <!-- Players who left keep their results but no position: the server lists them last. -->
      <motion.div
        v-if="index === firstInactiveIndex"
        layout="position"
        :transition="REORDER"
        class="flex items-center gap-2 px-4 pt-4 pb-2 border-t border-outline-variant bg-surface-dim text-xs font-semibold text-muted"
        data-testid="standings-inactive-header"
      >
        <i class="fa fa-user-slash" />
        <span>{{ t('standingsTable.inactiveSection') }}</span>
        <InfoTooltip :text="t('standingsTable.inactiveSectionHint')" />
      </motion.div>
      <!-- Glides to its new rank when a live refresh reorders the table. -->
      <motion.div
        layout="position"
        :transition="REORDER"
        class="flex items-center border-t border-outline-variant transition-colors duration-[120ms]"
        :class="[
          entry.id === currentUserId ? 'bg-mode-ranked-container' : 'hover:bg-surface-container',
          { 'bg-surface-dim opacity-60': entry.inactive },
        ]"
        :data-testid="entry.inactive ? 'standings-inactive-row' : 'standings-row'"
      >
        <component
          :is="teamMode === 'flex' ? RouterLink : 'div'"
          v-bind="teamMode === 'flex' ? { to: playerLink(entry.id, tournamentId) } : {}"
          class="flex flex-1 min-w-0 items-center gap-2 pl-3 py-2.5 standings-cols:pointer-fine:pr-4"
        >
          <div
            v-if="entry.inactive"
            class="font-mono w-6 text-center text-sm font-semibold shrink-0 text-muted"
          >
            —
          </div>
          <div
            v-else
            class="font-mono w-6 text-center text-sm font-semibold shrink-0"
            :class="rankClass(index)"
          >
            {{ index + 1 }}
          </div>

          <PlayerAvatar
            :name="entry.name"
            :color-key="entry.shortName"
            :player-id="teamMode === 'flex' ? entry.id : undefined"
            shape="square"
            size="sm"
            class="shrink-0"
          />

          <div class="flex-1 min-w-0">
            <div class="flex items-center gap-1.5 min-w-0">
              <span class="font-semibold text-sm truncate text-highlighted">{{ entry.name }}</span>
              <span
                v-if="entry.id === currentUserId"
                class="shrink-0 rounded-full bg-primary-container px-1.5 py-px text-[11px] font-semibold text-on-primary-container"
                >{{ t('rankedLeaderboard.you') }}</span
              >
              <span
                v-if="entry.inactive"
                class="shrink-0 rounded-full bg-surface-container-highest px-1.5 py-px text-[11px] font-semibold text-muted"
                >{{ t('standingsTable.inactive') }}</span
              >
            </div>
            <div
              class="text-[13px] leading-5 text-muted tabular-nums [word-spacing:1px] standings-cols:hidden"
            >
              {{ playedLabel(entry) }}
              <template v-if="entry.matchesPlayed > 0">
                ·
                <span class="text-match-win"
                  >{{ entry.wins }}{{ t('standingsTable.columnWins') }}</span
                >
                {{ ' ' }}
                <span v-if="allowDraw"
                  >{{ entry.draws }}{{ t('standingsTable.columnDraws') }}{{ ' ' }}</span
                >
                <span class="text-match-loss"
                  >{{ entry.losses }}{{ t('standingsTable.columnLosses') }}</span
                >
                <template v-if="scoreEnabled">
                  ·
                  <span :class="diffClass(entry.scoreDiff)">{{
                    formatSigned(entry.scoreDiff)
                  }}</span>
                </template>
              </template>
            </div>
            <!-- What separates two rows on equal points, in the order it is applied.
                 Wraps between criteria, never inside one. -->
            <div
              v-if="entry.matchesPlayed > 0 && !entry.inactive"
              class="text-xs leading-[18px] text-muted tabular-nums [word-spacing:1px] standings-cols:hidden"
              data-testid="standings-tiebreakers"
            >
              <template v-for="(criterion, i) in tiebreakers(entry)" :key="criterion">
                <span class="whitespace-nowrap"
                  >{{ criterion }}{{ i < tiebreakers(entry).length - 1 ? ' ·' : '' }}</span
                >
                {{ ' ' }}
              </template>
            </div>
          </div>

          <div
            class="hidden gap-1 text-right font-mono text-[13px] text-muted tabular-nums standings-cols:flex"
          >
            <div class="w-8">{{ entry.matchesPlayed }}</div>
            <div class="w-8 text-match-win">{{ entry.wins }}</div>
            <div v-if="allowDraw" class="w-8">{{ entry.draws }}</div>
            <div class="w-8 text-match-loss">{{ entry.losses }}</div>
            <div v-if="scoreEnabled" class="w-11" :class="diffClass(entry.scoreDiff)">
              {{ formatSigned(entry.scoreDiff) }}
            </div>
          </div>

          <div class="hidden standings-cols:contents font-mono text-[13px] text-muted tabular-nums">
            <div v-if="allowDraw" class="w-12 text-right shrink-0">
              {{ formatRatio(entry.winLossRatio) }}
            </div>
            <div class="w-14 text-right shrink-0">{{ entry.buchholzScore }}</div>
            <UPopover mode="hover" :open-delay="100">
              <div class="w-12 text-right shrink-0 cursor-help">
                {{ formatSigned(entry.victoryQuality) }}
              </div>
              <template #content>
                <QualityBreakdown :entry="entry" />
              </template>
            </UPopover>
            <div class="w-12 text-right shrink-0">{{ formatPercent(entry.winRate) }}</div>
          </div>

          <div class="w-10 text-right shrink-0">
            <div class="font-mono text-base font-semibold tabular-nums text-highlighted">
              {{ entry.points }}
            </div>
            <div class="text-[11px] text-muted standings-cols:hidden">
              {{ t('standingsTable.ptsUnit') }}
            </div>
          </div>
        </component>

        <!-- Outside the link: opening the quality detail must not open the profile. With a
             mouse and the columns shown, hovering the value opens it instead. -->
        <UPopover>
          <UButton
            icon="i-fa7-solid:ellipsis-vertical"
            color="neutral"
            variant="ghost"
            size="sm"
            class="mx-1 shrink-0 rounded-full text-dimmed standings-cols:pointer-fine:hidden"
            :aria-label="t('standingsTable.qualityDetails', { name: entry.name })"
          />
          <template #content>
            <QualityBreakdown :entry="entry" />
          </template>
        </UPopover>
      </motion.div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { motion } from 'motion-v'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import type { StandingsEntry } from '@skol-arena/shared'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import InfoTooltip from '@/components/InfoTooltip.vue'
import QualityBreakdown from '@/components/tournament/standings/QualityBreakdown.vue'
import {
  formatPercent,
  formatRatio,
  formatSigned,
} from '@/components/tournament/standings/standings-format'
import { playerLink } from '@/utils/player-link'
import { REORDER } from '@/components/ui/motion-presets'

const props = defineProps<{
  entries: StandingsEntry[]
  title: string
  tournamentId: string
  teamMode: 'static' | 'flex'
  allowDraw: boolean
  scoreEnabled: boolean
  currentUserId?: string
  loading?: boolean
  error?: string | null
}>()

const emit = defineEmits<{ 'show-info': [] }>()

const { t } = useI18n()

/** Inactive rows come last from the server, so the active ranks stay 1..N. */
const firstInactiveIndex = computed(() => props.entries.findIndex((entry) => entry.inactive))

const PODIUM_CLASSES = ['text-gold', 'text-highlighted', 'text-tertiary']

function rankClass(index: number): string {
  return PODIUM_CLASSES[index] ?? 'text-muted'
}

function diffClass(diff: number): string {
  if (diff > 0) return 'text-match-win'
  if (diff < 0) return 'text-match-loss'
  return ''
}

function tiebreakers(entry: StandingsEntry): string[] {
  return [
    ...(props.allowDraw
      ? [`${t('standingsTable.columnWinLossRatio')} ${formatRatio(entry.winLossRatio)}`]
      : []),
    `${t('standingsTable.columnBuchholz')} ${entry.buchholzScore}`,
    `${t('standingsTable.columnVictoryQuality')} ${formatSigned(entry.victoryQuality)}`,
    formatPercent(entry.winRate),
  ]
}

function playedLabel(entry: StandingsEntry): string {
  const count = entry.matchesPlayed
  if (count === 0) return t('standingsTable.noMatchesPlayed')
  return t(count === 1 ? 'rankedLeaderboard.matchSingular' : 'rankedLeaderboard.matchPlural', {
    number: count,
  })
}
</script>
