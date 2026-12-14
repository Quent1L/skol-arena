<template>
  <div class="bg-surface-container-low rounded-xl border border-outline-variant p-4 sm:p-6">
    <!-- Header -->
    <div class="flex items-center gap-3 mb-4">
      <div
        class="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-mode-ranked-container flex items-center justify-center shrink-0"
      >
        <i class="fa fa-chart-line text-primary text-sm sm:text-base" />
      </div>
      <div>
        <div class="font-semibold text-white text-sm sm:text-base">
          {{ t('mmrExplainerCard.title') }}
        </div>
        <div class="text-xs sm:text-sm text-muted">
          {{ t('mmrExplainerCard.subtitle') }}
        </div>
      </div>
    </div>

    <!-- Skeleton -->
    <div v-if="loading" class="space-y-2">
      <USkeleton class="h-[2.5rem] w-full rounded-lg" />
      <USkeleton class="h-[2.5rem] w-full rounded-lg" />
      <USkeleton class="h-[2.5rem] w-full rounded-lg" />
    </div>

    <!-- Content -->
    <div v-else class="space-y-2">
      <!-- Starting MMR -->
      <div class="flex items-center gap-3 p-3 bg-surface-container-high rounded-lg">
        <i class="fa fa-star text-primary w-4 shrink-0 text-sm text-center" />
        <div>
          <span class="font-medium text-default text-sm">{{
            t('mmrExplainerCard.startingMmr')
          }}</span>
          <p class="text-xs text-muted mt-0.5">
            {{ t('mmrExplainerCard.startingMmrPre') }}
            <span class="font-semibold text-default"
              >{{ rankedConfig?.baseMmr ?? '—' }} {{ t('mmrExplainerCard.points') }}</span
            >.
          </p>
        </div>
      </div>

      <!-- Matchs de placement -->
      <div
        v-if="(rankedConfig?.placementMatches ?? 0) > 0"
        class="flex items-center gap-3 p-3 bg-surface-container-high rounded-lg"
      >
        <i class="fa fa-flag-checkered text-primary w-4 shrink-0 text-sm text-center" />
        <div>
          <span class="font-medium text-default text-sm">{{
            t('mmrExplainerCard.placementMatches')
          }}</span>
          <p class="text-xs text-muted mt-0.5">
            {{ t('mmrExplainerCard.placementMatchesPre') }}
            <span class="font-semibold text-default"
              >{{ rankedConfig?.placementMatches ?? '—' }}
              {{ t('mmrExplainerCard.placementMatchesMid') }}</span
            >
            {{ t('mmrExplainerCard.placementMatchesPost') }}
          </p>
        </div>
      </div>

      <!-- Gain / Perte -->
      <div class="flex items-center gap-3 p-3 bg-surface-container-high rounded-lg">
        <i class="fa fa-arrows-up-down text-primary w-4 shrink-0 text-sm text-center" />
        <div>
          <span class="font-medium text-default text-sm">{{ t('mmrExplainerCard.gainLoss') }}</span>
          <p class="text-xs text-muted mt-0.5">
            {{ t('mmrExplainerCard.gainLossDesc') }}
          </p>
        </div>
      </div>

      <!-- Facteur adversaire -->
      <div class="flex items-center gap-3 p-3 bg-surface-container-high rounded-lg">
        <i class="fa fa-scale-balanced text-primary w-4 shrink-0 text-sm text-center" />
        <div>
          <span class="font-medium text-default text-sm">{{
            t('mmrExplainerCard.opponentFactor')
          }}</span>
          <p class="text-xs text-muted mt-0.5">
            {{ t('mmrExplainerCard.opponentFactorDesc') }}
          </p>
        </div>
      </div>

      <!-- Matches of three sides or more -->
      <div
        v-if="isNway"
        class="flex items-center gap-3 p-3 bg-surface-container-high rounded-lg"
        data-test="mmr-nway"
      >
        <i class="fa fa-ranking-star text-primary w-4 shrink-0 text-sm text-center" />
        <div>
          <span class="font-medium text-default text-sm">{{ t('mmrExplainerCard.nway') }}</span>
          <p class="text-xs text-muted mt-0.5">
            {{ t('mmrExplainerCard.nwayDesc') }}
          </p>
        </div>
      </div>

      <!-- Team split -->
      <div
        v-if="hasTeamMode"
        class="flex items-center gap-3 p-3 bg-surface-container-high rounded-lg"
      >
        <i class="fa fa-users text-primary w-4 shrink-0 text-sm text-center" />
        <div>
          <span class="font-medium text-default text-sm">
            {{ t('mmrExplainerCard.teamDistribution') }}
            <span class="text-primary">{{ teamModeLabel }}</span>
          </span>
          <p class="text-xs text-muted mt-0.5">{{ teamModeDescription }}</p>
        </div>
      </div>

      <!-- Formulas accordion -->
      <details class="group mt-2 rounded-lg border border-outline-variant overflow-hidden">
        <summary
          class="flex items-center justify-between px-4 py-3 cursor-pointer bg-surface-container-high select-none hover:bg-surface-container text-sm font-medium text-default list-none"
        >
          <span>{{ t('mmrExplainerCard.seeCalculationDetail') }}</span>
          <i
            class="fa fa-chevron-down text-muted text-xs transition-transform group-open:rotate-180"
          />
        </summary>

        <div class="px-4 py-4 space-y-3 text-sm text-muted">
          <div class="bg-surface-container-high rounded-lg p-3">
            <p class="font-medium text-default mb-1">
              {{ t('mmrExplainerCard.expectedScore') }}
            </p>
            <p class="text-xs leading-relaxed">
              {{ t('mmrExplainerCard.expectedScoreDesc') }}
            </p>
          </div>

          <div class="bg-surface-container-high rounded-lg p-3">
            <p class="font-medium text-default mb-1">
              {{ t('mmrExplainerCard.baseGainLoss') }}
            </p>
            <p class="text-xs leading-relaxed">
              {{ t('mmrExplainerCard.baseGainLossDescPre') }}
              <span class="font-semibold text-default">({{ rankedConfig?.kFactor ?? '?' }})</span>
              {{ t('mmrExplainerCard.baseGainLossDescPost') }}
            </p>
          </div>

          <div v-if="isNway" class="bg-surface-container-high rounded-lg p-3">
            <p class="font-medium text-default mb-1">
              {{ t('mmrExplainerCard.nway') }}
            </p>
            <p class="text-xs leading-relaxed">{{ t('mmrExplainerCard.nwayDetail') }}</p>
            <p class="text-xs leading-relaxed mt-2">{{ t('mmrExplainerCard.nwayRecord') }}</p>
          </div>

          <div
            v-if="(rankedConfig?.placementMatches ?? 0) > 0"
            class="bg-surface-container-high rounded-lg p-3"
          >
            <p class="font-medium text-default mb-1">
              {{ t('mmrExplainerCard.placementMatches') }}
            </p>
            <p class="text-xs leading-relaxed">
              {{ t('mmrExplainerCard.placementDetailPre') }}
              <span class="font-semibold text-default"
                >{{ rankedConfig?.placementMatches ?? '?' }}
                {{ t('mmrExplainerCard.placementDetailMid') }}</span
              >{{ t('mmrExplainerCard.placementDetailPost') }}
            </p>
          </div>

          <div v-if="hasTeamMode" class="bg-surface-container-high rounded-lg p-3">
            <p class="font-medium text-default mb-1">
              {{ t('mmrExplainerCard.individualTeamAdjustment') }}
            </p>
            <p class="text-xs leading-relaxed">{{ teamModeDetailDescription }}</p>
          </div>

          <div class="bg-surface-container-high rounded-lg p-3">
            <p class="font-medium text-default mb-1">
              {{ t('mmrExplainerCard.conservation') }}
            </p>
            <p class="text-xs leading-relaxed">{{ t('mmrExplainerCard.conservationDesc') }}</p>
          </div>
        </div>
      </details>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { rankedApi } from '@/composables/ranked/ranked.api'
import type { RankedSeason } from '@/composables/ranked/ranked.api'

const { t } = useI18n()

type SeasonWithFullDiscipline = RankedSeason & {
  discipline?: { id: string; name: string; teamInteractionMode?: string | null } | null
}

const props = defineProps<{
  tournamentId: string
  /** More than 2 lets a match oppose several sides, priced as duels averaged. */
  maxSidesPerMatch?: number
}>()

const isNway = computed(() => (props.maxSidesPerMatch ?? 2) > 2)

const loading = ref(true)
const rankedConfig = ref<{ baseMmr: number; kFactor: number; placementMatches: number } | null>(
  null,
)
const teamInteractionMode = ref<string | null>(null)

onMounted(async () => {
  try {
    const season = (await rankedApi.getSeasonById(props.tournamentId)) as SeasonWithFullDiscipline
    rankedConfig.value = season.rankedConfig ?? null
    teamInteractionMode.value = season.discipline?.teamInteractionMode ?? null
  } finally {
    loading.value = false
  }
})

const hasTeamMode = computed(() => !!teamInteractionMode.value)

const teamModeLabel = computed(() => {
  switch (teamInteractionMode.value) {
    case 'INDIVIDUAL':
      return t('mmrExplainerCard.teamMode.individual')
    case 'SHARED_RESOURCE':
      return t('mmrExplainerCard.teamMode.sharedResource')
    case 'COLLABORATIVE':
      return t('mmrExplainerCard.teamMode.collaborative')
    default:
      return ''
  }
})

const teamModeDescription = computed(() => {
  switch (teamInteractionMode.value) {
    case 'INDIVIDUAL':
      return t('mmrExplainerCard.teamModeDesc.individual')
    case 'SHARED_RESOURCE':
      return t('mmrExplainerCard.teamModeDesc.sharedResource')
    case 'COLLABORATIVE':
      return t('mmrExplainerCard.teamModeDesc.collaborative')
    default:
      return ''
  }
})

const teamModeDetailDescription = computed(() => {
  switch (teamInteractionMode.value) {
    case 'INDIVIDUAL':
      return t('mmrExplainerCard.teamModeDetail.individual')
    case 'SHARED_RESOURCE':
      return t('mmrExplainerCard.teamModeDetail.sharedResource')
    case 'COLLABORATIVE':
      return t('mmrExplainerCard.teamModeDetail.collaborative')
    default:
      return ''
  }
})
</script>
