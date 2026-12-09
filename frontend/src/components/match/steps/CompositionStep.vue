<template>
  <div class="flex flex-col gap-6 pt-4">
    <h2 class="text-base font-semibold">{{ t('compositionStep.title') }}</h2>

    <div class="flex flex-col gap-3">
      <div v-if="canCompose" class="flex gap-2">
        <UButton
          :label="randomLabel"
          color="neutral"
          variant="outline"
          size="lg"
          class="flex-1 justify-center min-h-11 sm:flex-none sm:min-h-0"
          :class="{ [ARMED_CLASS]: armedKind === 'random' }"
          data-testid="compose-random"
          @click="applyComposition('random')"
        >
          <template #leading>
            <i class="fa fa-dice" :style="{ transform: `rotate(${diceAngle}deg)` }" />
          </template>
        </UButton>
        <UButton
          v-if="canBalance"
          :label="t('compositionStep.balanced')"
          icon="i-fa7-solid:scale-balanced"
          color="neutral"
          variant="outline"
          size="lg"
          class="flex-1 justify-center min-h-11 sm:flex-none sm:min-h-0"
          :class="{ [ARMED_CLASS]: armedKind === 'balanced' }"
          data-testid="compose-balanced"
          @click="applyComposition('balanced')"
        />
      </div>

      <output
        v-if="armedKind"
        class="flex items-center gap-2 text-sm text-primary"
        data-testid="compose-duel-hint"
      >
        <i class="fa fa-wand-magic-sparkles" />
        {{ t('compositionStep.duelHint') }}
      </output>
      <output
        v-else-if="balanceSettled"
        class="flex items-center gap-2 text-sm text-slate-500"
        data-testid="compose-balance-settled"
      >
        <i class="fa fa-circle-check text-green-600" />
        {{ t('compositionStep.balancedOnly') }}
      </output>
      <p v-else class="text-sm text-slate-500">{{ t('compositionStep.instruction') }}</p>
    </div>

    <div class="grid gap-4" :class="columnsGridClass">
      <div
        v-for="(column, index) in columns"
        :key="index"
        class="flex flex-col gap-2"
        data-testid="compose-side"
      >
        <!-- One player per side: the player is the side, a "Team N" header is noise. -->
        <div v-if="props.maxTeamSize !== 1" class="flex items-center justify-between gap-2">
          <span class="text-sm font-semibold">{{
            t('compositionStep.team', { number: index + 1 })
          }}</span>
          <UButton
            v-if="canRemoveSide"
            icon="i-fa7-solid:xmark"
            color="neutral"
            variant="ghost"
            size="xs"
            :aria-label="t('compositionStep.removeSide', { number: index + 1 })"
            data-testid="compose-remove-side"
            @click="removeSide(index)"
          />
        </div>
        <div
          class="relative min-h-20 rounded-lg border-2 border-dashed border-slate-300 dark:border-slate-600 p-3"
        >
          <span
            v-if="column.length === 0"
            class="absolute inset-0 flex items-center justify-center text-xs text-slate-400 pointer-events-none"
            >{{ t('compositionStep.empty') }}</span
          >
          <VueDraggable
            v-model="columns[index]"
            tag="div"
            class="flex flex-col gap-2 min-h-14"
            :group="{ name: 'match-composition', pull: true, put: true }"
          >
            <div
              v-for="player in column"
              :key="player.id"
              class="flex items-center gap-2 rounded-md bg-slate-100 dark:bg-slate-800 px-3 py-2 cursor-grab select-none touch-none text-sm hover:bg-slate-200 dark:hover:bg-slate-700 hover:shadow-sm transition-colors duration-150"
              @contextmenu.prevent
            >
              <i class="fas fa-grip-vertical text-slate-400 text-xs" />
              <PlayerAvatar :name="player.displayName" :player-id="player.id" size="xs" />
              <span class="truncate">{{ player.displayName }}</span>
            </div>
          </VueDraggable>
        </div>
      </div>
    </div>

    <UButton
      v-if="canAddSide"
      :label="t('compositionStep.addSide')"
      icon="i-fa7-solid:plus"
      color="neutral"
      variant="outline"
      class="self-start"
      data-testid="compose-add-side"
      @click="addSide"
    />

    <MatchBalanceBar v-if="balance" :balance="balance" :allow-draw="allowDraw" />

    <div v-if="emptySide" class="text-sm">
      <UAlert color="error" variant="subtle" :title="t('compositionStep.emptySideError')" />
    </div>

    <div v-if="sideSizeErrors.length > 0" class="flex flex-col gap-2">
      <UAlert
        v-for="err in sideSizeErrors"
        :key="err"
        color="error"
        variant="subtle"
        :title="err"
        data-testid="side-size-error"
      />
    </div>

    <div v-if="errors.length > 0" class="flex flex-col gap-2">
      <UAlert v-for="err in errors" :key="err" color="error" variant="subtle" :title="err" />
    </div>

    <div v-if="!hideNavigation" class="flex justify-between pt-2">
      <UButton
        :label="t('compositionStep.previous')"
        color="neutral"
        variant="ghost"
        size="lg"
        icon="i-fa7-solid:arrow-left"
        @click="emit('previous')"
      />
      <UButton
        :label="props.nextLabel ?? t('compositionStep.next')"
        :icon="props.nextLabel ? 'i-fa7-solid:calendar-check' : undefined"
        :trailing-icon="props.nextLabel ? undefined : 'i-fa7-solid:arrow-right'"
        size="lg"
        :loading="validating"
        :disabled="emptySide || errors.length > 0 || sideSizeErrors.length > 0"
        @click="onNext"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import { VueDraggable } from 'vue-draggable-plus'
import MatchBalanceBar from '@/components/match/MatchBalanceBar.vue'
import { useMatchService } from '@/composables/match/match.service'
import { computeMatchBalance } from '@/composables/match/match-balance'
import {
  balanceTeams,
  isOnlyFairSplit,
  shuffleIntoSides,
  shuffleTeams,
  snakeDraftSides,
} from '@/composables/match/team-composition'
import type { TeamSplit } from '@/composables/match/team-composition'
import type { ComposeKind } from '@/composables/match/useComposeEasterEggs'
import { useComposeEasterEggs } from '@/composables/match/useComposeEasterEggs'
import { useDiceSpin } from '@/composables/match/dice-spin'
import type { PlayerStandings } from '@/composables/match/match-balance'
import type { MatchSideInput } from '@skol-arena/shared/types/index'

interface Player {
  id: string
  displayName: string
}

interface Props {
  tournamentId: string
  playerNames: Record<string, string>
  playedAt?: Date | null
  matchId?: string
  hideNavigation?: boolean
  nextLabel?: string
  /** MMR of each player at the match date. Ranked only; absent = no bar. */
  standings?: PlayerStandings | null
  /** Changes how the balance figure is worded — see `MatchBalanceBar`. */
  allowDraw?: boolean
  /** Offers the MMR-balanced line-up next to the random one. */
  isRanked?: boolean
  /** Most sides the competition allows in one match; above 2, sides can be added. */
  maxSides?: number
  /** Players per side allowed by the tournament; absent = no live check. */
  minTeamSize?: number
  /** Largest team allowed: at 1, a roster starts as one side per player. */
  maxTeamSize?: number
}

interface Emits {
  (e: 'previous'): void
  (e: 'next'): void
}

const props = withDefaults(defineProps<Props>(), {
  maxSides: 2,
  minTeamSize: undefined,
  maxTeamSize: undefined,
})
const emit = defineEmits<Emits>()
const { t } = useI18n()

const { validateMatchSides } = useMatchService()
const validating = ref(false)
const errors = ref<string[]>([])

const sidesModel = defineModel<MatchSideInput[]>('sides', { required: true })
const allPlayerIdsModel = defineModel<string[]>('allPlayerIds', { required: true })

/** One column per side, in position order. */
const columns = ref<Player[][]>([[], []])

function toPlayer(id: string): Player {
  return { id, displayName: props.playerNames[id] ?? id }
}

/** Sides a fresh roster starts with: one per player in a solo format, else two. */
function initialSideCount(playerCount: number): number {
  if (props.maxTeamSize !== 1) return 2
  return Math.max(2, Math.min(playerCount, props.maxSides))
}

function buildAndInit() {
  const existing = sidesModel.value.filter((s) => s.playerIds && s.playerIds.length > 0)

  if (existing.length >= 2) {
    columns.value = existing.map((side) => side.playerIds!.map(toPlayer))
    return
  }

  const ids = allPlayerIdsModel.value
  const sideCount = initialSideCount(ids.length)
  if (sideCount === 2) {
    const half = Math.ceil(ids.length / 2)
    columns.value = [ids.slice(0, half).map(toPlayer), ids.slice(half).map(toPlayer)]
    return
  }
  columns.value = Array.from({ length: sideCount }, (_, i) =>
    ids.filter((_, index) => index % sideCount === i).map(toPlayer),
  )
}

function syncSidesToModel() {
  sidesModel.value = columns.value.map((column, index) => ({
    position: index + 1,
    playerIds: column.map((p) => p.id),
  }))
}

const emptySide = computed(() => columns.value.some((column) => column.length === 0))

/** A side outside the tournament's per-side limits, flagged while dragging. */
const sideSizeErrors = computed(() => {
  const { minTeamSize: min, maxTeamSize: max } = props
  if (!min || !max || emptySide.value) return []
  return columns.value
    .map((column, index) => ({
      side: t('compositionStep.team', { number: index + 1 }),
      count: column.length,
    }))
    .filter(({ count }) => count < min || count > max)
    .map(({ side, count }) => t('compositionStep.sideSizeError', { side, count, min, max }))
})

const columnsGridClass = computed(() =>
  columns.value.length === 2 ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-2',
)

// --- Sides -----------------------------------------------------------------
// Never more sides than players: an empty side could not be submitted anyway.
const canAddSide = computed(
  () =>
    columns.value.length < props.maxSides && columns.value.length < allPlayerIdsModel.value.length,
)
const canRemoveSide = computed(() => columns.value.length > 2)

function addSide() {
  columns.value = [...columns.value, []]
}

/** The players of a removed side join the smallest remaining one. */
function removeSide(index: number) {
  const removed = columns.value[index]
  const remaining = columns.value.filter((_, i) => i !== index)
  const smallest = remaining.reduce(
    (min, column, i) => (column.length < remaining[min].length ? i : min),
    0,
  )
  remaining[smallest] = [...remaining[smallest], ...removed]
  columns.value = remaining
}

// `sidesModel` is kept in sync by the watchEffect below, so the balance follows
// every drag & drop without a watcher or a request of its own.
const balance = computed(() => computeMatchBalance(sidesModel.value, props.standings))

// --- Auto-composition ------------------------------------------------------
// With two players there is only one line-up, so the buttons would do nothing.
const canCompose = computed(() => allPlayerIdsModel.value.length >= 3)
// Ranked only, and only once every player has a rating at the match date —
// the same condition as the balance bar, so the button never shows without it.
const canBalance = computed(() => {
  const standings = props.standings
  return !!props.isRanked && !!standings && allPlayerIdsModel.value.every((id) => standings[id])
})

const { onCompose, armedKind } = useComposeEasterEggs()
/** Marks the button whose next tap plays the overlay. */
const ARMED_CLASS = 'ring-2 ring-primary animate-pulse'

const { angle: diceAngle, kick: spinDice } = useDiceSpin()

const randomLabel = computed(() =>
  canBalance.value ? t('compositionStep.random') : t('compositionStep.randomOnly'),
)

const isDuel = computed(() => columns.value.length === 2)

const currentSplit = computed<TeamSplit>(() => [
  (columns.value[0] ?? []).map((p) => p.id),
  (columns.value[1] ?? []).map((p) => p.id),
])

// The line-up already is the single fairest one: another tap leaves it as is.
// The button stays enabled on purpose — disabling it would break the
// random ↔ balanced duel whenever a shuffle happens to land on that line-up.
const balanceSettled = computed(() => {
  const standings = props.standings
  if (!canBalance.value || !standings || !isDuel.value) return false
  return isOnlyFairSplit(allPlayerIdsModel.value, standings, currentSplit.value)
})

function computeSplit(kind: ComposeKind): string[][] | null {
  const ids = allPlayerIdsModel.value
  const sideCount = columns.value.length
  if (kind === 'random') return isDuel.value ? shuffleTeams(ids) : shuffleIntoSides(ids, sideCount)
  if (!props.standings) return null
  if (!isDuel.value) return snakeDraftSides(ids, props.standings, sideCount)
  return balanceTeams(ids, props.standings, currentSplit.value)
}

function applyComposition(kind: ComposeKind) {
  onCompose(kind)
  if (kind === 'random') spinDice()
  const split = computeSplit(kind)
  if (!split) return
  columns.value = split.map((ids) => ids.map(toPlayer))
}

defineExpose({ triggerNext: () => onNext() })

async function onNext() {
  syncSidesToModel()
  errors.value = []
  validating.value = true
  try {
    const result = await validateMatchSides(
      props.tournamentId,
      sidesModel.value,
      props.playedAt ?? undefined,
      props.matchId,
    )
    if (!result.valid) {
      errors.value = result.errors
      return
    }
    emit('next')
  } finally {
    validating.value = false
  }
}

watchEffect(syncSidesToModel)

watch(
  columns,
  () => {
    errors.value = []
  },
  { deep: true },
)

/** Drops players removed from the roster and seats new ones on the smallest side. */
watch(allPlayerIdsModel, () => {
  const idsSet = new Set(allPlayerIdsModel.value)
  const next = columns.value.map((column) => column.filter((p) => idsSet.has(p.id)))
  const assignedIds = new Set(next.flat().map((p) => p.id))
  for (const id of allPlayerIdsModel.value) {
    if (assignedIds.has(id)) continue
    const smallest = next.reduce(
      (min, column, i) => (column.length < next[min].length ? i : min),
      0,
    )
    next[smallest] = [...next[smallest], toPlayer(id)]
    assignedIds.add(id)
  }
  columns.value = next
})

watch(
  () => props.playerNames,
  (names) => {
    columns.value = columns.value.map((column) =>
      column.map((p) => ({ ...p, displayName: names[p.id] ?? p.id })),
    )
  },
)

onMounted(buildAndInit)
</script>
