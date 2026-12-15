<template>
  <div class="space-y-4">
    <div v-if="store.canManageTournament && data" class="flex flex-wrap items-center gap-2">
      <UButton
        v-if="data.canGenerate"
        :label="generateLabel"
        icon="i-fa7-solid:shuffle"
        :loading="loading"
        data-test="rounds-generate"
        @click="onGenerate"
      />
      <UButton
        v-if="data.canReset"
        :label="t('championshipRounds.reset')"
        icon="i-fa7-solid:rotate-left"
        color="neutral"
        variant="soft"
        :loading="loading"
        data-test="rounds-reset"
        @click="onReset"
      />
      <span class="text-sm text-muted">
        {{
          t('championshipRounds.progress', {
            drawn: data.rounds.length,
            planned: data.plannedRounds,
          })
        }}
      </span>
    </div>

    <TournamentTabSkeleton v-if="!data && loading" tab="matches" variant="desktop" />

    <UCard v-else-if="data && data.rounds.length === 0" variant="soft" class="py-10 text-center">
      <p class="text-muted">{{ t('championshipRounds.empty') }}</p>
    </UCard>

    <section
      v-for="round in data?.rounds ?? []"
      :key="round.id"
      class="overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low"
      :data-test="`round-${round.roundNumber}`"
    >
      <header class="flex items-center justify-between gap-2 bg-surface-container px-4 py-2.5">
        <h3 class="font-headline font-semibold text-highlighted">
          {{ t('championshipRounds.round', { n: round.roundNumber }) }}
        </h3>
        <span v-if="round.byeEntry" class="truncate text-sm text-muted">
          {{ t('championshipRounds.bye', { name: entryName(round.byeEntry) }) }}
        </span>
      </header>
      <div class="grid grid-cols-1 gap-2 p-3 sm:grid-cols-2 lg:grid-cols-3">
        <BracketMatchCard
          v-for="match in round.matches"
          :key="match.id"
          :match="match"
          :round-name="t('championshipRounds.round', { n: round.roundNumber })"
          bracket-type="winners"
          :seeds="seedsOf(match)"
          @click="openMatch"
        />
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { useTournamentDetailStore } from '@/stores/tournamentDetail.store'
import { useChampionshipRoundService } from '@/composables/championship-round/championship-round.service'
import { useConfirmDialog } from '@/composables/useConfirmDialog'
import BracketMatchCard from '@/components/bracket/BracketMatchCard.vue'
import TournamentTabSkeleton from '@/components/tournament/TournamentTabSkeleton.vue'
import type { ClientMatchModel, TournamentEntryModel } from '@skol-arena/shared/types/index'

const { t } = useI18n()
const router = useRouter()
const store = useTournamentDetailStore()
const confirm = useConfirmDialog()
const { data, loading, load, generate, reset } = useChampionshipRoundService()

const isSwiss = computed(() => store.tournament?.championshipConfig?.pairingFormat === 'swiss')
const generateLabel = computed(() => {
  if (!isSwiss.value) return t('championshipRounds.generateSchedule')
  return data.value?.rounds.length
    ? t('championshipRounds.nextRound')
    : t('championshipRounds.firstRound')
})

function entryName(entry: TournamentEntryModel): string {
  return entry.team?.name ?? entry.players.map((p) => p.player.displayName).join(' & ')
}

function seedsOf(match: ClientMatchModel) {
  return (match.sides ?? []).map((side) => ({ entryId: side.entryId, entry: side.entry }))
}

function openMatch(matchId: string) {
  router.push({ name: 'match-detail', params: { id: matchId } })
}

async function onGenerate() {
  await generate(store.tournamentId).catch(() => undefined)
  store.matchesRefreshKey += 1
}

async function onReset() {
  const ok = await confirm({
    title: t('championshipRounds.resetConfirm.title'),
    message: t('championshipRounds.resetConfirm.message'),
    confirmLabel: t('championshipRounds.reset'),
    color: 'error',
  })
  if (!ok) return
  await reset(store.tournamentId).catch(() => undefined)
  store.matchesRefreshKey += 1
}

onMounted(() => load(store.tournamentId).catch(() => undefined))
// A result just landed (or a round was drawn automatically): the rounds moved with it.
watch(
  () => store.matchesRefreshKey,
  () => load(store.tournamentId).catch(() => undefined),
)
</script>
