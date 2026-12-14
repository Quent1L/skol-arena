<template>
  <div class="flex flex-col h-[calc(100dvh-var(--app-header-h)-1px)] bg-background">
    <!-- Exactly the room left under the app header (and its border): the page itself never
         scrolls, only the step content does, so the step track stays in view. -->
    <div
      class="bg-surface-container-low border-b border-outline-variant px-4 py-3 flex items-center"
    >
      <h1 class="text-lg font-bold">
        {{
          props.resultOnly
            ? t('matchFormStepperMobile.titleCorrect')
            : isEditMode
              ? t('matchFormStepperMobile.titleEdit')
              : t('matchFormStepperMobile.titleNew')
        }}
      </h1>
    </div>

    <!-- Step progress indicator -->
    <div class="px-4 pt-3 pb-2 bg-surface-container-low border-b border-outline-variant">
      <div class="flex items-center">
        <template v-for="(step, idx) in visibleSteps" :key="step.value">
          <span
            :class="[
              'rounded-full border-2 w-9 h-9 inline-flex items-center justify-center flex-none transition-colors',
              activeStep === step.value
                ? 'bg-primary text-on-primary-container'
                : idx < activeStepIndex
                  ? 'bg-primary/10 text-primary'
                  : 'border-outline-variant text-muted',
            ]"
          >
            <i :class="[step.icon, 'text-sm']" />
          </span>
          <div
            v-if="idx < visibleSteps.length - 1"
            :class="[
              'flex-1 h-0.5 transition-colors',
              idx < activeStepIndex ? 'bg-primary' : 'bg-surface-container-highest',
            ]"
          />
        </template>
      </div>
      <p class="mt-2 text-sm text-muted" aria-live="polite">
        {{
          t('matchFormStepperMobile.stepProgress', {
            current: activeStepIndex + 1,
            total: visibleSteps.length,
          })
        }}
      </p>
    </div>

    <!-- Scrollable step content -->
    <div class="flex-1 overflow-y-auto px-4 pb-28">
      <div v-if="activeStep === 'when'" class="mt-4">
        <WhenStep
          ref="whenStepRef"
          v-model:played-at="formState.playedAt"
          :min-date="tournamentMinDate"
          :max-date="tournamentMaxDate"
          :missed-challenge="missedChallenge"
          hide-navigation
          @next="goToStep('when', nextStepAfterWhen)"
        />
      </div>

      <div v-else-if="activeStep === 'participants'" class="mt-4">
        <ParticipantsStep
          ref="participantsStepRef"
          v-model:all-player-ids="formState.allPlayerIds"
          :tournament-id="tournamentId"
          :played-at="formState.playedAt"
          :match-id="matchId"
          :players="participants"
          :min-team-size="tournament?.minTeamSize"
          :max-team-size="tournament?.maxTeamSize"
          :max-sides="tournament?.maxSidesPerMatch ?? 2"
          hide-navigation
          @previous="activeStep = 'when'"
          @next="goToStepFromParticipants"
        />
      </div>

      <div v-else-if="activeStep === 'teams'" class="mt-4">
        <TeamsStep
          ref="teamsStepRef"
          v-model:sides="formState.sides"
          :tournament-id="tournamentId"
          :teams="teams"
          :max-sides="tournament?.maxSidesPerMatch ?? 2"
          :played-at="formState.playedAt"
          :match-id="matchId"
          hide-navigation
          @previous="activeStep = 'when'"
          @next="goToStepAfterTeams"
        />
      </div>

      <div v-else-if="activeStep === 'composition'" class="mt-4">
        <CompositionStep
          ref="compositionStepRef"
          v-model:sides="formState.sides"
          v-model:all-player-ids="formState.allPlayerIds"
          :tournament-id="tournamentId"
          :player-names="playersMap"
          :played-at="formState.playedAt"
          :match-id="matchId"
          hide-navigation
          :standings="standings"
          :allow-draw="tournament?.allowDraw ?? false"
          :is-ranked="tournament?.mode === 'ranked'"
          :max-sides="tournament?.maxSidesPerMatch ?? 2"
          :min-team-size="tournament?.minTeamSize"
          :max-team-size="tournament?.maxTeamSize"
          @previous="activeStep = 'participants'"
          @next="goToStepAfterComposition"
        />
      </div>

      <div v-else-if="activeStep === 'result'" class="mt-4">
        <ResultStep
          v-model:sides="formState.sides"
          v-model:winner="formState.winnerPosition"
          v-model:outcome-type-id="formState.outcomeTypeId"
          v-model:outcome-reason-id="formState.outcomeReasonId"
          v-model:score-per-side="formState.scorePerSide"
          v-model:rank-per-side="formState.rankPerSide"
          v-model:linked-challenge-id="formState.challengeId"
          :allow-challenge-link="!isEditMode"
          :played-at="formState.playedAt"
          :tournament-id="tournamentId"
          :player-names="playersMap"
          :teams="teams"
          :score-enabled="tournament?.scoreEnabled ?? true"
          :min-score="tournament?.minScore"
          :max-score="tournament?.maxScore"
          :loading="matchLoading"
          :initial-outcome-types="outcomeTypes"
          :initial-outcome-reasons="outcomeReasons"
          :initial-score-instructions="scoreInstructions"
          hide-navigation
          :allow-draw="tournament?.allowDraw ?? false"
          :standings="standings"
          :is-ranked="tournament?.mode === 'ranked'"
          @previous="goBackFromResult"
          @create="submitMatch"
        />
      </div>
    </div>

    <!-- Fixed full-width bottom action bar -->
    <div
      class="fixed bottom-0 left-0 right-0 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] bg-surface-container-low border-t border-outline-variant"
    >
      <!-- Steps before result -->
      <template v-if="activeStep !== 'result'">
        <div class="flex gap-3">
          <UButton
            v-if="activeStep !== 'when'"
            color="neutral"
            variant="ghost"
            size="xl"
            icon="i-fa7-solid:arrow-left"
            class="flex-none"
            :aria-label="t('matchFormStepperMobile.back')"
            @click="currentStepBack"
          />
          <UButton
            v-if="isFutureDate && canSchedule && isLastStepBeforeResult"
            :label="t('matchFormStepperMobile.scheduleMatch')"
            icon="i-fa7-solid:calendar-check"
            size="xl"
            :disabled="!canProceedStep"
            :loading="matchLoading"
            class="flex-1 justify-center"
            @click="submitMatch"
          />
          <UButton
            v-else
            :label="t('matchFormStepperMobile.next')"
            trailing-icon="i-fa7-solid:arrow-right"
            size="xl"
            :disabled="!canProceedStep"
            class="flex-1 justify-center"
            @click="currentStepNext"
          />
        </div>
      </template>

      <!-- Result step -->
      <template v-else>
        <div class="flex gap-3">
          <UButton
            :label="t('matchFormStepperMobile.back')"
            color="neutral"
            variant="ghost"
            size="xl"
            icon="i-fa7-solid:arrow-left"
            class="flex-1 justify-center"
            @click="goBackFromResult"
          />
          <UButton
            :label="isEditMode ? t('common.update') : t('common.save')"
            icon="i-fa7-solid:check"
            size="xl"
            :disabled="!canSubmit"
            :loading="matchLoading"
            class="flex-1 justify-center"
            @click="submitMatch"
          />
        </div>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, inject } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { MATCH_FORM_KEY } from '@/composables/match/match-form.context'
import { useMatchService } from '@/composables/match/match.service'
import { dateRangeIssue, useMatchDateBounds } from '@/composables/match/useMatchDateBounds'
import { useHeaderBackOverride } from '@/composables/ui/useHeaderBack'
import { oneSidePerPlayer } from '@/composables/match/team-composition'
import WhenStep from '@/components/match/steps/WhenStep.vue'
import ParticipantsStep from '@/components/match/steps/ParticipantsStep.vue'
import TeamsStep from '@/components/match/steps/TeamsStep.vue'
import CompositionStep from '@/components/match/steps/CompositionStep.vue'
import ResultStep from '@/components/match/steps/ResultStep.vue'
import {
  buildCreateMatchRequest,
  buildUpdateMatchRequest,
  isResultReady,
} from '@/composables/match/match-payload'

interface Props {
  tournamentId: string
  matchId?: string
  /** Players and sides are set (bracket, challenge): only the date and the result are asked. */
  lineupLocked?: boolean
  /** Correction of a finalized match: only the result step is shown. */
  resultOnly?: boolean
}

const props = defineProps<Props>()
const router = useRouter()
const { t } = useI18n()

const {
  loading: matchLoading,
  createMatchWithNavigation,
  updateMatchWithNavigation,
} = useMatchService()

const isEditMode = computed(() => !!props.matchId)

const ctx = inject(MATCH_FORM_KEY)!
const formState = ctx.formState
const activeStep = ctx.activeStep
const tournament = ctx.tournament
const playersMap = ctx.playersMap
const teams = ctx.teams
const participants = ctx.participants
const outcomeTypes = ctx.outcomeTypes
const outcomeReasons = ctx.outcomeReasons
const scoreInstructions = ctx.scoreInstructions
const standings = ctx.standings
const missedChallenge = ctx.missedChallenge

const isFlexMode = computed(() => tournament.value?.teamMode !== 'static')
const isStaticMode = computed(() => tournament.value?.teamMode === 'static')
const isFutureDate = computed(
  () => !!formState.value.playedAt && formState.value.playedAt > new Date(),
)
// Sides of one player leave nothing to compose: each player is a side.
const needsComposition = computed(
  () => formState.value.allPlayerIds.length > 2 && tournament.value?.maxTeamSize !== 1,
)

const visibleSteps = computed(() => {
  if (props.resultOnly) return [{ value: 'result', icon: 'fas fa-trophy' }]
  const steps: { value: string; icon: string }[] = [{ value: 'when', icon: 'fas fa-calendar-alt' }]
  if (!props.lineupLocked && isFlexMode.value)
    steps.push({ value: 'participants', icon: 'fas fa-users' })
  if (!props.lineupLocked && isStaticMode.value)
    steps.push({ value: 'teams', icon: 'fas fa-layer-group' })
  if (!props.lineupLocked && isFlexMode.value && needsComposition.value)
    steps.push({ value: 'composition', icon: 'fas fa-shuffle' })
  if (!isFutureDate.value) steps.push({ value: 'result', icon: 'fas fa-trophy' })
  return steps
})

const activeStepIndex = computed(() =>
  visibleSteps.value.findIndex((s) => s.value === activeStep.value),
)

/** False once the players changed after the sides were built: Next must rebuild them. */
const sidesHoldRoster = computed(() => {
  const seated = formState.value.sides.flatMap((s) => s.playerIds ?? [])
  const roster = formState.value.allPlayerIds
  return seated.length === roster.length && roster.every((id) => seated.includes(id))
})

const canSchedule = computed(() => {
  if (isFlexMode.value) {
    return (
      formState.value.allPlayerIds.length >= 2 &&
      formState.value.sides.every((s) => (s.playerIds?.length ?? 0) > 0) &&
      sidesHoldRoster.value
    )
  }
  return formState.value.sides.every((s) => !!s.teamId)
})

const { minDate: tournamentMinDate, maxDate: tournamentMaxDate } = useMatchDateBounds(tournament)

const nextStepAfterWhen = computed(() => {
  if (props.lineupLocked) return 'result'
  if (isStaticMode.value) return 'teams'
  return 'participants'
})

const isLastStepBeforeResult = computed(() => {
  if (props.lineupLocked) return activeStep.value === 'when'
  if (isStaticMode.value) return activeStep.value === 'teams'
  if (needsComposition.value) return activeStep.value === 'composition'
  return activeStep.value === 'participants'
})

const canProceedStep = computed(() => {
  switch (activeStep.value) {
    case 'when':
      return (
        !!formState.value.playedAt &&
        !dateRangeIssue(formState.value.playedAt, tournamentMinDate.value, tournamentMaxDate.value)
      )
    case 'participants': {
      const count = formState.value.allPlayerIds.length
      return (
        count >= 2 &&
        count <=
          (tournament.value?.maxTeamSize ?? Infinity) * (tournament.value?.maxSidesPerMatch ?? 2)
      )
    }
    case 'teams':
      return formState.value.sides.every((s) => !!s.teamId)
    case 'composition':
      return formState.value.sides.every((s) => (s.playerIds?.length ?? 0) > 0)
    default:
      return true
  }
})

const canSubmit = computed(() => isResultReady(formState.value, tournament.value ?? {}))

// Step component refs for programmatic triggerNext
const whenStepRef = ref<InstanceType<typeof WhenStep>>()
const participantsStepRef = ref<InstanceType<typeof ParticipantsStep>>()
const teamsStepRef = ref<InstanceType<typeof TeamsStep>>()
const compositionStepRef = ref<InstanceType<typeof CompositionStep>>()

function goToStep(_from: string, to: string) {
  if (!formState.value.playedAt) return
  activeStep.value = to
}

function goToStepFromParticipants() {
  if (needsComposition.value) {
    activeStep.value = 'composition'
  } else {
    formState.value.sides = oneSidePerPlayer(formState.value.allPlayerIds)
    if (!isFutureDate.value) activeStep.value = 'result'
    // future date: stay at participants — canSchedule is now true, "Programmer le match" appears
  }
}

function goToStepAfterTeams() {
  if (!isFutureDate.value) activeStep.value = 'result'
  // future date: stay at teams — "Programmer le match" appears
}

function goToStepAfterComposition() {
  if (!isFutureDate.value) activeStep.value = 'result'
  // future date: stay at composition — "Programmer le match" appears
}

function goBackFromResult() {
  if (props.resultOnly) {
    router.back()
  } else if (props.lineupLocked) {
    activeStep.value = 'when'
  } else if (isStaticMode.value) {
    activeStep.value = 'teams'
  } else if (needsComposition.value) {
    activeStep.value = 'composition'
  } else {
    activeStep.value = 'participants'
  }
}

function currentStepBack() {
  switch (activeStep.value) {
    case 'participants':
      activeStep.value = 'when'
      break
    case 'teams':
      activeStep.value = 'when'
      break
    case 'composition':
      activeStep.value = 'participants'
      break
    case 'result':
      goBackFromResult()
      break
  }
}

async function currentStepNext() {
  switch (activeStep.value) {
    case 'when':
      await whenStepRef.value?.triggerNext()
      break
    case 'participants':
      await participantsStepRef.value?.triggerNext()
      break
    case 'teams':
      await teamsStepRef.value?.triggerNext()
      break
    case 'composition':
      await compositionStepRef.value?.triggerNext()
      break
  }
}

// The header's back button steps back through the form before leaving it.
useHeaderBackOverride(() => {
  if (activeStep.value === 'when' || props.resultOnly) return false
  currentStepBack()
  return true
})

async function submitMatch() {
  const options = {
    tournamentId: props.tournamentId,
    isScheduled: isFutureDate.value,
    scoreEnabled: tournament.value?.scoreEnabled ?? true,
  }

  if (isEditMode.value && props.matchId) {
    await updateMatchWithNavigation(
      props.matchId,
      buildUpdateMatchRequest(formState.value, { ...options, includeLineup: !props.resultOnly }),
      props.tournamentId,
      tournament.value?.mode,
    )
  } else {
    await createMatchWithNavigation(
      buildCreateMatchRequest(formState.value, options),
      props.tournamentId,
      tournament.value?.mode,
    )
  }
}
</script>
